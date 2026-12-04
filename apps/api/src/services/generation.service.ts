import crypto from 'node:crypto';
import { PassThrough } from 'node:stream';
import archiver from 'archiver';
import {
  buildAdmitCardFilename,
  sanitizeCsvCell,
  type TemplateKey,
} from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { privateStorage } from './storage.service.js';
import { renderAdmitCardPdf, type AdmitCardSnapshot } from './pdf.service.js';

const ACTIVE_JOB_CANCELLATIONS = new Set<string>();

export function requestJobCancellation(jobId: string): void {
  ACTIVE_JOB_CANCELLATIONS.add(jobId);
}

/**
 * Generates or regenerates a single admit card from a validated server-side snapshot.
 */
export async function generateSingleAdmitCard(params: {
  studentId: string;
  sessionId: string;
  templateId?: string;
  actorId: string;
  autoApprove?: boolean;
}) {
  const session = await prisma.examinationSession.findUnique({
    where: { id: params.sessionId },
    include: { category: true, template: true, signatory: true },
  });
  if (!session) {
    throw new Error('Examination session not found.');
  }

  const registration = await prisma.studentExamRegistration.findUnique({
    where: {
      studentId_sessionId: {
        studentId: params.studentId,
        sessionId: params.sessionId,
      },
    },
    include: {
      student: {
        include: {
          school: true,
          department: true,
          programme: true,
          photos: {
            where: { isCurrent: true },
            take: 1,
          },
        },
      },
      papers: {
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
      },
    },
  });

  if (!registration) {
    throw new Error('Student is not registered for the selected examination session.');
  }

  if (
    registration.eligibilityStatus !== 'ELIGIBLE' &&
    registration.eligibilityStatus !== 'OVERRIDDEN'
  ) {
    const err = new Error(
      `Student eligibility status is ${registration.eligibilityStatus}. Cannot generate card without approved eligibility or override.`
    );
    (err as Error & { code?: string }).code = 'ELIGIBILITY_BLOCKED';
    throw err;
  }

  const currentPhoto = registration.student.photos[0] ?? null;
  if (session.photoRequired && (!currentPhoto || currentPhoto.status !== 'APPROVED')) {
    const err = new Error(
      'Approved student photograph is required for this examination session.'
    );
    (err as Error & { code?: string }).code = 'MISSING_APPROVED_PHOTO';
    throw err;
  }

  const template =
    (params.templateId
      ? await prisma.admitCardTemplate.findUnique({ where: { id: params.templateId } })
      : session.template) ??
    (await prisma.admitCardTemplate.findFirst({ where: { isDefault: true } })) ??
    (await prisma.admitCardTemplate.findFirst());

  if (!template) {
    throw new Error('No admit card template configured.');
  }

  const signatory =
    session.signatory ??
    (await prisma.signatoryProfile.findFirst({
      where: { isActive: true, isApproved: true },
      orderBy: { version: 'desc' },
    })) ??
    (await prisma.signatoryProfile.findFirst({ where: { isActive: true } }));

  const instructions = await prisma.examinationInstruction.findMany({
    where: {
      isActive: true,
      OR: [
        { scopeType: 'GLOBAL' },
        { scopeType: 'SESSION', sessionId: session.id },
        { scopeType: 'CATEGORY', categoryId: session.categoryId },
        { scopeType: 'SCHOOL', schoolId: registration.student.schoolId },
      ],
    },
    orderBy: { displayOrder: 'asc' },
  });

  const existingCards = await prisma.admitCard.findMany({
    where: { studentId: params.studentId, sessionId: params.sessionId },
    orderBy: { currentVersion: 'desc' },
  });
  const latestCard = existingCards[0] ?? null;

  // Deterministic filename collision check within same session
  const baseFilename = buildAdmitCardFilename(
    registration.student.enrollmentNumber,
    registration.rollNumber ?? registration.student.rollNumber,
    false
  );
  const collidingOtherStudent = await prisma.admitCard.findFirst({
    where: {
      sessionId: session.id,
      filename: baseFilename,
      studentId: { not: registration.studentId },
      status: { not: 'SUPERSEDED' },
    },
  });
  const filename = collidingOtherStudent
    ? buildAdmitCardFilename(
        registration.student.enrollmentNumber,
        registration.rollNumber ?? registration.student.rollNumber,
        true
      )
    : baseFilename;

  const qrToken = crypto.randomBytes(24).toString('base64url');
  const generatedAt = new Date().toISOString();

  const snapshot: AdmitCardSnapshot = {
    universityName: 'CT UNIVERSITY',
    universityAddress:
      'NH-5, Ferozepur Road, Ludhiana, Punjab – 142024, India • www.ctuniversity.in',
    devDisclaimer:
      'Development/Configurable Template — Official CTU Sign-off Required for Production',
    sessionCode: session.code,
    sessionName: session.name,
    academicYear: session.academicYear,
    categoryName: session.category.name,
    circularNumber: session.circularNumber,
    student: {
      enrollmentNumber: registration.student.enrollmentNumber,
      rollNumber: registration.rollNumber ?? registration.student.rollNumber,
      fullName: registration.student.fullName,
      fatherName: registration.student.fatherName,
      motherName: registration.student.motherName,
      schoolName: registration.student.school.name,
      departmentName: registration.student.department?.name ?? null,
      programmeName: registration.student.programme.name,
      programmeCode: registration.student.programme.code,
      semesterLabel: registration.semesterLabel,
    },
    papers: registration.papers.map((p) => ({
      paperCode: p.paperCode,
      paperTitle: p.paperTitle,
      examDate: p.examDate,
      startTime: p.startTime,
      endTime: p.endTime,
      paperType: p.paperType,
      venueRoom: p.venueRoom,
    })),
    instructions: instructions.map((inst) => ({
      title: inst.title,
      body: inst.body,
    })),
    signatory: {
      name: signatory?.name ?? 'Controller of Examinations',
      designation: signatory?.designation ?? 'CT University, Ludhiana',
    },
    versions: {
      templateKey: template.key as TemplateKey,
      templateName: template.name,
      templateVersion: template.version,
      sessionVersion: session.version,
      studentVersion: registration.student.version,
      timetableVersion: session.timetableVersion,
      generatedAt,
    },
    qrVerifyUrl: env.enableQrVerification
      ? `${env.publicBaseUrl}/verify/${qrToken}`
      : undefined,
  };

  let photoBuffer: Buffer | null = null;
  if (currentPhoto) {
    try {
      photoBuffer = await privateStorage.getObject(currentPhoto.storageKey);
    } catch {
      photoBuffer = null;
    }
  }

  let signatureBuffer: Buffer | null = null;
  if (signatory?.signatureStorageKey) {
    try {
      signatureBuffer = await privateStorage.getObject(signatory.signatureStorageKey);
    } catch {
      signatureBuffer = null;
    }
  }

  const pdfBuffer = await renderAdmitCardPdf({
    snapshot,
    photoBuffer,
    signatorySignatureBuffer: signatureBuffer,
  });

  const storedPdf = await privateStorage.putObject('pdfs', filename, pdfBuffer);
  const nextVersion = latestCard ? latestCard.currentVersion + 1 : 1;

  const createdCard = await prisma.$transaction(async (tx) => {
    if (latestCard && latestCard.status !== 'PUBLISHED') {
      await tx.admitCard.update({
        where: { id: latestCard.id },
        data: { status: 'SUPERSEDED' },
      });
    }

    const card = await tx.admitCard.create({
      data: {
        studentId: registration.studentId,
        sessionId: session.id,
        templateId: template.id,
        templateVersion: template.version,
        sessionVersion: session.version,
        studentVersion: registration.student.version,
        timetableVersion: session.timetableVersion,
        currentVersion: nextVersion,
        status: params.autoApprove ? 'APPROVED' : 'DRAFT',
        filename,
        pdfStorageKey: storedPdf.storageKey,
        qrToken,
        snapshotJson: JSON.stringify(snapshot),
        generatedAt: new Date(generatedAt),
        approvedAt: params.autoApprove ? new Date() : null,
        approvedById: params.autoApprove ? params.actorId : null,
      },
    });

    await tx.admitCardVersion.create({
      data: {
        admitCardId: card.id,
        versionNumber: nextVersion,
        templateId: template.id,
        templateVersion: template.version,
        sessionVersion: session.version,
        studentVersion: registration.student.version,
        timetableVersion: session.timetableVersion,
        filename,
        pdfStorageKey: storedPdf.storageKey,
        snapshotJson: JSON.stringify(snapshot),
        generatedById: params.actorId,
      },
    });

    return card;
  });

  return createdCard;
}

export async function enqueueBulkGenerationJob(params: {
  sessionId: string;
  templateId?: string;
  schoolId?: string;
  programmeId?: string;
  onlyMissing: boolean;
  studentIds?: string[];
  idempotencyKey?: string;
  actorId: string;
}) {
  if (params.idempotencyKey) {
    const existing = await prisma.generationJob.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
      include: { items: true },
    });
    if (existing) return existing;
  }

  const session = await prisma.examinationSession.findUnique({
    where: { id: params.sessionId },
  });
  if (!session) throw new Error('Examination session not found.');

  const templateId =
    params.templateId ??
    session.templateId ??
    (await prisma.admitCardTemplate.findFirst({ where: { isDefault: true } }))?.id ??
    (await prisma.admitCardTemplate.findFirst())?.id;

  if (!templateId) throw new Error('No template selected or available.');

  const registrations = await prisma.studentExamRegistration.findMany({
    where: {
      sessionId: params.sessionId,
      ...(params.studentIds?.length ? { studentId: { in: params.studentIds } } : {}),
      student: {
        ...(params.schoolId ? { schoolId: params.schoolId } : {}),
        ...(params.programmeId ? { programmeId: params.programmeId } : {}),
      },
    },
    include: {
      student: {
        include: {
          admitCards: {
            where: { sessionId: params.sessionId, status: { not: 'SUPERSEDED' } },
            take: 1,
          },
        },
      },
    },
  });

  const targetRegistrations = params.onlyMissing
    ? registrations.filter((r) => r.student.admitCards.length === 0)
    : registrations;

  const job = await prisma.generationJob.create({
    data: {
      sessionId: params.sessionId,
      templateId,
      idempotencyKey: params.idempotencyKey ?? null,
      filterJson: JSON.stringify({
        schoolId: params.schoolId ?? null,
        programmeId: params.programmeId ?? null,
        onlyMissing: params.onlyMissing,
      }),
      status: 'QUEUED',
      totalItems: targetRegistrations.length,
      createdById: params.actorId,
      items: {
        create: targetRegistrations.map((reg) => ({
          studentId: reg.studentId,
          enrollmentNo: reg.student.enrollmentNumber,
          studentName: reg.student.fullName,
          status: 'QUEUED',
        })),
      },
    },
    include: { items: true },
  });

  // Schedule async processing without blocking HTTP response
  setImmediate(() => {
    void processGenerationJob(job.id, params.actorId);
  });

  return job;
}

export async function processGenerationJob(jobId: string, actorId: string): Promise<void> {
  const job = await prisma.generationJob.findUnique({
    where: { id: jobId },
    include: { items: { where: { status: 'QUEUED' } } },
  });
  if (!job) return;

  await prisma.generationJob.update({
    where: { id: jobId },
    data: { status: 'PROCESSING', startedAt: new Date() },
  });

  let processed = job.processedItems;
  let success = job.successCount;
  let failed = job.failedCount;
  let missingPhoto = job.missingPhotoCount;
  let blocked = job.blockedCount;

  for (const item of job.items) {
    if (ACTIVE_JOB_CANCELLATIONS.has(jobId)) {
      ACTIVE_JOB_CANCELLATIONS.delete(jobId);
      await prisma.generationJob.update({
        where: { id: jobId },
        data: {
          status: 'CANCELLED',
          processedItems: processed,
          successCount: success,
          failedCount: failed,
          missingPhotoCount: missingPhoto,
          blockedCount: blocked,
          completedAt: new Date(),
        },
      });
      return;
    }

    try {
      const card = await generateSingleAdmitCard({
        studentId: item.studentId,
        sessionId: job.sessionId,
        templateId: job.templateId,
        actorId,
      });

      success++;
      await prisma.generationJobItem.update({
        where: { id: item.id },
        data: {
          status: 'SUCCEEDED',
          admitCardId: card.id,
          filename: card.filename,
          attempts: { increment: 1 },
        },
      });
    } catch (err) {
      const code = (err as Error & { code?: string }).code ?? 'GENERATION_ERROR';
      const msg = err instanceof Error ? err.message : 'Unknown generation error';

      if (code === 'MISSING_APPROVED_PHOTO') missingPhoto++;
      if (code === 'ELIGIBILITY_BLOCKED' || code === 'MISSING_APPROVED_PHOTO') {
        blocked++;
        await prisma.generationJobItem.update({
          where: { id: item.id },
          data: {
            status: 'BLOCKED',
            errorCode: code,
            errorMessage: msg,
            attempts: { increment: 1 },
          },
        });
      } else {
        failed++;
        await prisma.generationJobItem.update({
          where: { id: item.id },
          data: {
            status: 'FAILED',
            errorCode: code,
            errorMessage: msg,
            attempts: { increment: 1 },
          },
        });
      }
    }

    processed++;
    await prisma.generationJob.update({
      where: { id: jobId },
      data: {
        processedItems: processed,
        successCount: success,
        failedCount: failed,
        missingPhotoCount: missingPhoto,
        blockedCount: blocked,
      },
    });
  }

  let finalStatus = 'COMPLETED';
  if (success === 0 && (failed > 0 || blocked > 0)) {
    finalStatus = 'FAILED';
  } else if (failed > 0 || blocked > 0) {
    finalStatus = 'PARTIALLY_COMPLETED';
  }

  await prisma.generationJob.update({
    where: { id: jobId },
    data: {
      status: finalStatus,
      completedAt: new Date(),
    },
  });
}

export async function retryFailedJobItems(jobId: string, actorId: string) {
  await prisma.generationJobItem.updateMany({
    where: { jobId, status: { in: ['FAILED', 'BLOCKED'] } },
    data: { status: 'QUEUED', errorCode: null, errorMessage: null },
  });

  const job = await prisma.generationJob.findUnique({ where: { id: jobId } });
  if (!job) throw new Error('Generation job not found');

  const counts = await prisma.generationJobItem.groupBy({
    by: ['status'],
    where: { jobId },
    _count: true,
  });

  const succeededCount =
    counts.find((c) => c.status === 'SUCCEEDED')?._count ?? 0;

  await prisma.generationJob.update({
    where: { id: jobId },
    data: {
      status: 'QUEUED',
      processedItems: succeededCount,
      successCount: succeededCount,
      failedCount: 0,
      missingPhotoCount: 0,
      blockedCount: 0,
      completedAt: null,
    },
  });

  setImmediate(() => {
    void processGenerationJob(jobId, actorId);
  });

  return prisma.generationJob.findUnique({
    where: { id: jobId },
    include: { items: true },
  });
}

export async function buildGenerationJobReportCsv(jobId: string): Promise<string> {
  const items = await prisma.generationJobItem.findMany({
    where: { jobId },
    orderBy: { enrollmentNo: 'asc' },
  });

  const header = [
    'Enrollment Number',
    'Student Name',
    'Status',
    'Filename',
    'Error Code',
    'Error Message',
    'Attempts',
  ].join(',');

  const lines = items.map((i) =>
    [
      sanitizeCsvCell(i.enrollmentNo),
      sanitizeCsvCell(i.studentName),
      sanitizeCsvCell(i.status),
      sanitizeCsvCell(i.filename ?? ''),
      sanitizeCsvCell(i.errorCode ?? ''),
      sanitizeCsvCell(i.errorMessage ?? ''),
      sanitizeCsvCell(i.attempts),
    ].join(',')
  );

  return [header, ...lines].join('\r\n');
}

export async function buildGenerationJobZipStream(jobId: string) {
  const job = await prisma.generationJob.findUnique({
    where: { id: jobId },
    include: {
      session: true,
      items: { where: { status: 'SUCCEEDED', admitCardId: { not: null } } },
    },
  });
  if (!job) throw new Error('Generation job not found');

  const cardIds = job.items
    .map((i) => i.admitCardId)
    .filter((id): id is string => Boolean(id));

  const cards = await prisma.admitCard.findMany({
    where: { id: { in: cardIds } },
  });

  const archive = archiver('zip', { zlib: { level: 6 } });
  const stream = new PassThrough();
  archive.pipe(stream);

  for (const card of cards) {
    if (!card.pdfStorageKey) continue;
    try {
      const pdfBuf = await privateStorage.getObject(card.pdfStorageKey);
      archive.append(pdfBuf, { name: card.filename });
    } catch {
      // Skip missing storage objects gracefully
    }
  }

  const reportCsv = await buildGenerationJobReportCsv(jobId);
  archive.append(reportCsv, { name: 'generation-report.csv' });

  void archive.finalize();
  return {
    stream,
    filename: `CTU-Admit-Cards-${job.session.code}.zip`,
  };
}
