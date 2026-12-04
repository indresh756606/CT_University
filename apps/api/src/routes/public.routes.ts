import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import {
  maskIdentifier,
  normalizeIdentifier,
  PublicLookupSchema,
  PublicVerifySchema,
} from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { paramStr } from '../middleware/auth.middleware.js';
import { privateStorage } from '../services/storage.service.js';
import { saveStudentPhoto } from '../services/photo.service.js';
import { generateSingleAdmitCard } from '../services/generation.service.js';
import { recordAudit } from '../services/audit.service.js';

export const publicRouter = Router();

const publicLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many verification requests. Please wait a few minutes.',
    },
  },
});

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxPhotoBytes },
});

interface PublicAccessTokenPayload {
  studentId: string;
  sessionId: string;
  exp: number;
}

function signStudentAccessToken(payload: PublicAccessTokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.sessionSecret)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyStudentAccessToken(token: string): PublicAccessTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac('sha256', env.sessionSecret)
    .update(data)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as PublicAccessTokenPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

publicRouter.get('/sessions', async (_req, res) => {
  const sessions = await prisma.examinationSession.findMany({
    where: { status: 'PUBLISHED' },
    select: {
      id: true,
      code: true,
      name: true,
      academicYear: true,
      semesterLabel: true,
      startDate: true,
      endDate: true,
      allowStudentPhotoUpload: true,
      photoRequired: true,
      category: { select: { name: true } },
    },
    orderBy: { startDate: 'desc' },
  });

  const brandingRow = await prisma.systemSetting.findUnique({
    where: { key: 'institution_branding' },
  });

  res.json({
    sessions,
    branding: brandingRow ? JSON.parse(brandingRow.valueJson) : null,
    verificationMode: env.studentVerificationMode,
  });
});

/**
 * Step 1: Non-enumerating public lookup. Does not reveal sensitive student
 * records or eligibility blocks before identity verification succeeds.
 */
publicRouter.post('/admit-card/lookup', publicLimiter, async (req, res) => {
  const parsed = PublicLookupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Please select a published session and enter your Enrollment or Roll Number.',
      },
    });
    return;
  }

  const session = await prisma.examinationSession.findFirst({
    where: { id: parsed.data.sessionId, status: 'PUBLISHED' },
  });
  if (!session) {
    res.status(404).json({
      error: {
        code: 'SESSION_UNAVAILABLE',
        message: 'Admit cards are not currently available for this examination.',
      },
    });
    return;
  }

  // Always return a generic verification challenge prompt to avoid identifier enumeration
  res.json({
    verificationRequired: true,
    verificationMode: env.studentVerificationMode,
    prompt:
      env.studentVerificationMode === 'dob'
        ? 'Enter your Date of Birth (YYYY-MM-DD) to verify your identity.'
        : 'Enter your registered verification code to continue.',
  });
});

/**
 * Step 2: Identity verification & admit card status check.
 * Only returns published cards or policy-permitted photo upload prompts.
 */
publicRouter.post('/admit-card/verify', publicLimiter, async (req, res) => {
  const parsed = PublicVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'VERIFICATION_FAILED',
        message: 'Verification could not be completed. Verify details or contact the Examination Department.',
      },
    });
    return;
  }

  const session = await prisma.examinationSession.findFirst({
    where: { id: parsed.data.sessionId, status: 'PUBLISHED' },
    include: { category: true },
  });
  if (!session) {
    res.status(404).json({
      error: {
        code: 'SESSION_UNAVAILABLE',
        message: 'Admit cards are not currently available for this examination.',
      },
    });
    return;
  }

  const identifier = normalizeIdentifier(parsed.data.identifier);
  const student = await prisma.student.findFirst({
    where: {
      OR: [{ enrollmentNumber: identifier }, { rollNumber: identifier }],
    },
    include: {
      school: true,
      programme: true,
      photos: { where: { isCurrent: true }, take: 1 },
    },
  });

  if (!student) {
    res.status(401).json({
      error: {
        code: 'VERIFICATION_FAILED',
        message: 'Verification could not be completed. Verify the details or contact the Examination Department.',
      },
    });
    return;
  }

  const expectedSecret =
    env.studentVerificationMode === 'dob'
      ? student.dob
      : student.verificationCode ?? student.dob;

  if (!expectedSecret || parsed.data.verificationValue.trim() !== expectedSecret) {
    res.status(401).json({
      error: {
        code: 'VERIFICATION_FAILED',
        message: 'Verification could not be completed. Verify the details or contact the Examination Department.',
      },
    });
    return;
  }

  const registration = await prisma.studentExamRegistration.findUnique({
    where: {
      studentId_sessionId: { studentId: student.id, sessionId: session.id },
    },
    include: {
      papers: { orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }] },
    },
  });

  if (!registration) {
    res.status(404).json({
      error: {
        code: 'NOT_REGISTERED',
        message: 'No matching examination registration found for this session.',
      },
    });
    return;
  }

  if (
    registration.eligibilityStatus !== 'ELIGIBLE' &&
    registration.eligibilityStatus !== 'OVERRIDDEN'
  ) {
    // Privacy-by-design: avoid exposing sensitive financial/disciplinary reasons publicly
    res.status(403).json({
      error: {
        code: 'CLEARANCE_PENDING',
        message:
          'Your admit card is currently held pending Examination Department clearance. Please contact the CTU Examination Helpdesk.',
      },
    });
    return;
  }

  const publishedCard = await prisma.admitCard.findFirst({
    where: {
      studentId: student.id,
      sessionId: session.id,
      status: 'PUBLISHED',
    },
    orderBy: { currentVersion: 'desc' },
  });

  const currentPhoto = student.photos[0] ?? null;
  const needsPhoto =
    session.photoRequired && (!currentPhoto || currentPhoto.status !== 'APPROVED');

  const accessToken = signStudentAccessToken({
    studentId: student.id,
    sessionId: session.id,
    exp: Date.now() + 20 * 60 * 1000, // 20-minute short-lived token
  });

  if (!publishedCard && !needsPhoto) {
    res.status(404).json({
      error: {
        code: 'NOT_PUBLISHED_YET',
        message: 'Admit card is not yet published for your registration. Please check back later.',
      },
    });
    return;
  }

  res.json({
    accessToken,
    needsPhoto,
    allowPhotoUpload: session.allowStudentPhotoUpload,
    cardAvailable: Boolean(publishedCard),
    student: {
      enrollmentNumber: student.enrollmentNumber,
      rollNumber: registration.rollNumber ?? student.rollNumber,
      fullName: student.fullName,
      fatherName: student.fatherName,
      schoolName: student.school.name,
      programmeName: student.programme.name,
      semesterLabel: registration.semesterLabel,
      hasPhoto: Boolean(currentPhoto),
      photoStatus: currentPhoto?.status ?? 'MISSING',
    },
    session: {
      id: session.id,
      code: session.code,
      name: session.name,
      categoryName: session.category.name,
      academicYear: session.academicYear,
    },
    papers: registration.papers,
    snapshot: publishedCard ? JSON.parse(publishedCard.snapshotJson) : null,
  });
});

publicRouter.post(
  '/admit-card/:token/photo',
  publicLimiter,
  photoUpload.single('photo'),
  async (req, res) => {
    const payload = verifyStudentAccessToken(paramStr(req.params.token));
    if (!payload) {
      res.status(401).json({ error: { code: 'TOKEN_EXPIRED', message: 'Verification session expired.' } });
      return;
    }

    const session = await prisma.examinationSession.findUnique({
      where: { id: payload.sessionId },
    });
    if (!session || session.status !== 'PUBLISHED' || !session.allowStudentPhotoUpload) {
      res.status(403).json({ error: { code: 'UPLOAD_DISABLED', message: 'Student photo upload is not enabled for this session.' } });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: { code: 'FILE_REQUIRED', message: 'Please select a passport-size JPEG/PNG photo.' } });
      return;
    }

    try {
      const photo = await saveStudentPhoto({
        studentId: payload.studentId,
        buffer: req.file.buffer,
        uploadedBy: `STUDENT:${payload.studentId}`,
        autoApprove: true,
      });

      // Automatically regenerate published card if session allows self-service upload
      const existingCard = await prisma.admitCard.findFirst({
        where: {
          studentId: payload.studentId,
          sessionId: payload.sessionId,
          status: 'PUBLISHED',
        },
      });
      if (!existingCard || existingCard) {
        const card = await generateSingleAdmitCard({
          studentId: payload.studentId,
          sessionId: payload.sessionId,
          actorId: `STUDENT:${payload.studentId}`,
          autoApprove: true,
        });
        await prisma.admitCard.update({
          where: { id: card.id },
          data: { status: 'PUBLISHED', publishedAt: new Date() },
        });
      }

      res.json({ ok: true, photoStatus: photo.status });
    } catch (err) {
      res.status(400).json({
        error: {
          code: 'INVALID_PHOTO',
          message: err instanceof Error ? err.message : 'Invalid photo upload',
        },
      });
    }
  }
);

publicRouter.get('/admit-card/:token/photo', async (req, res) => {
  const payload = verifyStudentAccessToken(paramStr(req.params.token));
  if (!payload) {
    res.status(401).end();
    return;
  }
  const photo = await prisma.studentPhoto.findFirst({
    where: { studentId: payload.studentId, isCurrent: true },
  });
  if (!photo) {
    res.status(404).end();
    return;
  }
  const buf = await privateStorage.getObject(photo.storageKey);
  res.setHeader('Content-Type', photo.mimeType);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(buf);
});

publicRouter.get('/admit-card/:token/download', async (req, res) => {
  const payload = verifyStudentAccessToken(paramStr(req.params.token));
  if (!payload) {
    res.status(401).json({ error: { code: 'TOKEN_EXPIRED', message: 'Verification session expired. Please verify again.' } });
    return;
  }

  const card = await prisma.admitCard.findFirst({
    where: {
      studentId: payload.studentId,
      sessionId: payload.sessionId,
      status: 'PUBLISHED',
    },
    orderBy: { currentVersion: 'desc' },
  });

  if (!card || !card.pdfStorageKey) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Published admit card PDF is not available.' },
    });
    return;
  }

  await prisma.admitCard.update({
    where: { id: card.id },
    data: { downloadCount: { increment: 1 } },
  });

  await recordAudit({
    actorName: `Student:${payload.studentId.slice(0, 8)}`,
    actorRole: 'STUDENT',
    action: 'STUDENT_CARD_DOWNLOADED',
    entityType: 'AdmitCard',
    entityId: card.id,
    requestId: req.requestId,
  });

  const buf = await privateStorage.getObject(card.pdfStorageKey);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${card.filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(buf);
});

/**
 * Public QR Verification Endpoint — returns ONLY CTU-approved minimal fields.
 * Never exposes photo, phone, DOB, address, or paper grades.
 */
publicRouter.get('/verify-qr/:qrToken', publicLimiter, async (req, res) => {
  if (!env.enableQrVerification) {
    res.status(404).json({ error: { code: 'QR_DISABLED', message: 'QR verification is not enabled.' } });
    return;
  }

  const qrToken = paramStr(req.params.qrToken);
  const card = await prisma.admitCard.findUnique({
    where: { qrToken },
    include: {
      student: { include: { programme: true } },
      session: { include: { category: true } },
    },
  });

  if (!card) {
    res.status(404).json({
      valid: false,
      status: 'INVALID',
      message: 'No matching CT University admit card record found for this verification token.',
    });
    return;
  }

  const isValid =
    card.status === 'PUBLISHED' && card.session.status === 'PUBLISHED';

  res.json({
    valid: isValid,
    status: card.status,
    university: 'CT University, Ludhiana',
    sessionName: card.session.name,
    sessionCode: card.session.code,
    category: card.session.category.name,
    studentName: card.student.fullName,
    maskedEnrollmentNumber: maskIdentifier(card.student.enrollmentNumber),
    programmeName: card.student.programme.name,
    issueVersion: `v${card.currentVersion} (Template v${card.templateVersion})`,
    issuedAt: card.generatedAt,
    revokedReason:
      card.status === 'REVOKED' || card.status === 'SUSPENDED'
        ? 'This admit card is no longer valid. Contact the Examination Department.'
        : null,
  });
});
