import path from 'node:path';
import sharp from 'sharp';
import AdmZip from 'adm-zip';
import { prisma } from '../db/prisma.js';
import { privateStorage } from './storage.service.js';
import { normalizeIdentifier } from '@ctu/contracts';

const ALLOWED_IMAGE_FORMATS = new Set(['jpeg', 'png', 'webp']);

export interface ProcessedPhotoResult {
  buffer: Buffer;
  mimeType: string;
  width: number;
  height: number;
}

/**
 * Validates actual image content using Sharp, strips EXIF/metadata,
 * and normalizes to a print-safe 300x360 passport-ratio JPEG.
 */
export async function validateAndProcessPhoto(
  inputBuffer: Buffer
): Promise<ProcessedPhotoResult> {
  if (inputBuffer.length < 100) {
    throw new Error('Image file is empty or corrupt');
  }

  const image = sharp(inputBuffer, { failOn: 'error', limitInputPixels: 25_000_000 });
  const metadata = await image.metadata();

  if (!metadata.format || !ALLOWED_IMAGE_FORMATS.has(metadata.format)) {
    throw new Error('Unsupported image format. Only JPEG, PNG, and WebP are permitted.');
  }

  if ((metadata.width ?? 0) < 100 || (metadata.height ?? 0) < 100) {
    throw new Error('Photo resolution is too low (minimum 100x100 px required).');
  }

  const output = await image
    .rotate() // Apply EXIF orientation before stripping metadata
    .resize(300, 360, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: output.data,
    mimeType: 'image/jpeg',
    width: output.info.width,
    height: output.info.height,
  };
}

export async function saveStudentPhoto(params: {
  studentId: string;
  buffer: Buffer;
  uploadedBy: string;
  autoApprove: boolean;
  approvedById?: string;
}) {
  const processed = await validateAndProcessPhoto(params.buffer);
  const stored = await privateStorage.putObject(
    'photos',
    `${params.studentId}.jpg`,
    processed.buffer
  );

  return prisma.$transaction(async (tx) => {
    await tx.studentPhoto.updateMany({
      where: { studentId: params.studentId, isCurrent: true },
      data: { isCurrent: false },
    });

    return tx.studentPhoto.create({
      data: {
        studentId: params.studentId,
        storageKey: stored.storageKey,
        mimeType: processed.mimeType,
        width: processed.width,
        height: processed.height,
        sizeBytes: stored.sizeBytes,
        sha256: stored.sha256,
        status: params.autoApprove ? 'APPROVED' : 'PENDING_REVIEW',
        uploadedBy: params.uploadedBy,
        approvedById: params.autoApprove ? (params.approvedById ?? params.uploadedBy) : null,
        approvedAt: params.autoApprove ? new Date() : null,
        isCurrent: true,
      },
    });
  });
}

export interface BulkZipPhotoEntry {
  entryName: string;
  identifierKey: string;
  status: 'MATCHED' | 'UNMATCHED' | 'DUPLICATE' | 'INVALID';
  studentId?: string;
  studentName?: string;
  reason?: string;
}

export async function processBulkPhotoZip(params: {
  zipBuffer: Buffer;
  dryRun: boolean;
  uploadedBy: string;
  autoApprove: boolean;
  schoolScopeId?: string | null;
}) {
  const zip = new AdmZip(params.zipBuffer);
  const entries = zip.getEntries().filter((e) => !e.isDirectory);

  if (entries.length > 2000) {
    throw new Error('ZIP archive exceeds maximum 2,000 image entries per batch.');
  }

  const seenKeys = new Map<string, number>();
  const results: BulkZipPhotoEntry[] = [];
  let matchedCount = 0;
  let unmatchedCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;

  for (const entry of entries) {
    const baseName = path.basename(entry.entryName);
    if (baseName.startsWith('.') || baseName.startsWith('__MACOSX')) continue;

    const ext = path.extname(baseName).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
      invalidCount++;
      results.push({
        entryName: entry.entryName,
        identifierKey: baseName,
        status: 'INVALID',
        reason: `Unsupported file extension (${ext || 'none'})`,
      });
      continue;
    }

    const rawStem = path.basename(baseName, ext);
    const identifierKey = normalizeIdentifier(rawStem);

    const prevCount = seenKeys.get(identifierKey) ?? 0;
    seenKeys.set(identifierKey, prevCount + 1);
    if (prevCount > 0) {
      duplicateCount++;
      results.push({
        entryName: entry.entryName,
        identifierKey,
        status: 'DUPLICATE',
        reason: `Duplicate photo filename for identifier "${identifierKey}"`,
      });
      continue;
    }

    const student = await prisma.student.findFirst({
      where: {
        OR: [
          { enrollmentNumber: identifierKey },
          { rollNumber: identifierKey },
        ],
        ...(params.schoolScopeId ? { schoolId: params.schoolScopeId } : {}),
      },
      select: { id: true, fullName: true, enrollmentNumber: true },
    });

    if (!student) {
      unmatchedCount++;
      results.push({
        entryName: entry.entryName,
        identifierKey,
        status: 'UNMATCHED',
        reason: 'No matching student enrollment or roll number found in scope',
      });
      continue;
    }

    const data = entry.getData();
    try {
      await validateAndProcessPhoto(data);
    } catch (err) {
      invalidCount++;
      results.push({
        entryName: entry.entryName,
        identifierKey,
        status: 'INVALID',
        studentId: student.id,
        studentName: student.fullName,
        reason: err instanceof Error ? err.message : 'Invalid image file',
      });
      continue;
    }

    if (!params.dryRun) {
      await saveStudentPhoto({
        studentId: student.id,
        buffer: data,
        uploadedBy: params.uploadedBy,
        autoApprove: params.autoApprove,
        approvedById: params.autoApprove ? params.uploadedBy : undefined,
      });
    }

    matchedCount++;
    results.push({
      entryName: entry.entryName,
      identifierKey,
      status: 'MATCHED',
      studentId: student.id,
      studentName: student.fullName,
    });
  }

  return {
    dryRun: params.dryRun,
    totalScanned: results.length,
    matchedCount,
    unmatchedCount,
    duplicateCount,
    invalidCount,
    entries: results,
  };
}
