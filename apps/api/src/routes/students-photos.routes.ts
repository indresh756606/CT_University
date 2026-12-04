import { Router } from 'express';
import multer from 'multer';
import { EligibilityOverrideSchema, PERMISSIONS } from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import {
  assertAcademicScope,
  getScopeFilter,
  paramStr,
  requireAuth,
  requirePermission,
} from '../middleware/auth.middleware.js';
import { privateStorage } from '../services/storage.service.js';
import { processBulkPhotoZip, saveStudentPhoto } from '../services/photo.service.js';
import { recordAudit } from '../services/audit.service.js';

export const studentsPhotosRouter = Router();
studentsPhotosRouter.use(requireAuth);

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxPhotoBytes },
});

const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxZipBytes },
});

studentsPhotosRouter.get(
  '/students',
  requirePermission(PERMISSIONS.STUDENT_READ),
  async (req, res) => {
    const scope = getScopeFilter(req.user!);
    const q = ((req.query.q as string) || '').trim();
    const schoolId = (req.query.schoolId as string) || undefined;
    const programmeId = (req.query.programmeId as string) || undefined;
    const photoStatus = (req.query.photoStatus as string) || undefined;
    const page = Math.max(1, Number(req.query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 25)));

    const where = {
      ...scope,
      ...(schoolId && !scope.schoolId ? { schoolId } : {}),
      ...(programmeId ? { programmeId } : {}),
      ...(q
        ? {
            OR: [
              { enrollmentNumber: { contains: q } },
              { rollNumber: { contains: q } },
              { fullName: { contains: q } },
            ],
          }
        : {}),
      ...(photoStatus === 'MISSING'
        ? { photos: { none: { isCurrent: true } } }
        : photoStatus
          ? { photos: { some: { isCurrent: true, status: photoStatus } } }
          : {}),
    };

    const [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        include: {
          school: true,
          department: true,
          programme: true,
          photos: { where: { isCurrent: true }, take: 1 },
          registrations: {
            include: { session: { select: { id: true, code: true, name: true } } },
          },
        },
        orderBy: { enrollmentNumber: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({ total, page, pageSize, students });
  }
);

studentsPhotosRouter.get(
  '/students/:id',
  requirePermission(PERMISSIONS.STUDENT_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        school: true,
        department: true,
        programme: true,
        photos: { orderBy: { createdAt: 'desc' } },
        registrations: {
          include: {
            session: { include: { category: true } },
            papers: true,
            overrides: { orderBy: { createdAt: 'desc' } },
          },
        },
        admitCards: {
          orderBy: { currentVersion: 'desc' },
          include: { template: true, session: true },
        },
      },
    });
    if (!student) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Student not found' } });
      return;
    }
    if (!assertAcademicScope(req, res, student.schoolId, student.departmentId)) {
      return;
    }
    res.json({ student });
  }
);

studentsPhotosRouter.post(
  '/eligibility/override',
  requirePermission(PERMISSIONS.ELIGIBILITY_OVERRIDE),
  async (req, res) => {
    const parsed = EligibilityOverrideSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; '),
        },
      });
      return;
    }

    const reg = await prisma.studentExamRegistration.findUnique({
      where: { id: parsed.data.registrationId },
      include: { student: true },
    });
    if (!reg) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Registration not found' } });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.eligibilityOverride.create({
        data: {
          registrationId: reg.id,
          previousStatus: reg.eligibilityStatus,
          newStatus: parsed.data.status,
          reasonCode: parsed.data.reasonCode,
          reason: parsed.data.reason,
          approverId: req.user!.id,
          approverName: req.user!.fullName,
        },
      });

      return tx.studentExamRegistration.update({
        where: { id: reg.id },
        data: {
          eligibilityStatus: parsed.data.status,
          eligibilitySource: 'ADMIN_OVERRIDE',
          eligibilityReasonCode: parsed.data.reasonCode,
          version: { increment: 1 },
        },
      });
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'ELIGIBILITY_OVERRIDDEN',
      entityType: 'StudentExamRegistration',
      entityId: reg.id,
      requestId: req.requestId,
      details: {
        previousStatus: reg.eligibilityStatus,
        newStatus: parsed.data.status,
        reasonCode: parsed.data.reasonCode,
      },
    });

    res.json({ registration: updated });
  }
);

studentsPhotosRouter.post(
  '/students/:id/photos',
  requirePermission(PERMISSIONS.PHOTO_UPLOAD),
  photoUpload.single('photo'),
  async (req, res) => {
    try {
      const id = paramStr(req.params.id);
      const student = await prisma.student.findUnique({ where: { id } });
      if (!student) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Student not found' } });
        return;
      }
      if (!assertAcademicScope(req, res, student.schoolId, student.departmentId)) {
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: { code: 'FILE_REQUIRED', message: 'Photo file required' } });
        return;
      }

      const canApprove = req.user!.roleCode !== 'SCHOOL_COORDINATOR';
      const photo = await saveStudentPhoto({
        studentId: student.id,
        buffer: req.file.buffer,
        uploadedBy: req.user!.id,
        autoApprove: canApprove,
        approvedById: canApprove ? req.user!.id : undefined,
      });

      await recordAudit({
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.roleCode,
        action: 'STUDENT_PHOTO_UPLOADED',
        entityType: 'StudentPhoto',
        entityId: photo.id,
        requestId: req.requestId,
        details: { studentId: student.id, status: photo.status },
      });

      res.status(201).json({ photo });
    } catch (err) {
      res.status(400).json({
        error: {
          code: 'INVALID_PHOTO',
          message: err instanceof Error ? err.message : 'Invalid photo upload.',
        },
      });
    }
  }
);

studentsPhotosRouter.post(
  '/photos/:photoId/approve',
  requirePermission(PERMISSIONS.PHOTO_APPROVE),
  async (req, res) => {
    const { status, note } = req.body as { status?: 'APPROVED' | 'REJECTED'; note?: string };
    if (status !== 'APPROVED' && status !== 'REJECTED') {
      res.status(400).json({ error: { code: 'INVALID_STATUS', message: 'APPROVED or REJECTED required' } });
      return;
    }

    const photoId = paramStr(req.params.photoId);
    const photo = await prisma.studentPhoto.update({
      where: { id: photoId },
      data: {
        status,
        approvedById: req.user!.id,
        approvedAt: new Date(),
        rejectedNote: status === 'REJECTED' ? note ?? 'Rejected by admin' : null,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: `PHOTO_${status}`,
      entityType: 'StudentPhoto',
      entityId: photo.id,
      requestId: req.requestId,
    });

    res.json({ photo });
  }
);

studentsPhotosRouter.get(
  '/students/:id/photo-image',
  requirePermission(PERMISSIONS.PHOTO_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const student = await prisma.student.findUnique({
      where: { id },
      include: { photos: { where: { isCurrent: true }, take: 1 } },
    });
    if (!student) {
      res.status(404).end();
      return;
    }
    if (!assertAcademicScope(req, res, student.schoolId, student.departmentId)) {
      return;
    }
    const photo = student.photos[0];
    if (!photo) {
      res.status(404).end();
      return;
    }
    const buf = await privateStorage.getObject(photo.storageKey);
    res.setHeader('Content-Type', photo.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.send(buf);
  }
);

studentsPhotosRouter.post(
  '/photos/bulk-zip',
  requirePermission(PERMISSIONS.PHOTO_UPLOAD),
  zipUpload.single('zipFile'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: { code: 'FILE_REQUIRED', message: 'ZIP file required' } });
        return;
      }
      const dryRun = (req.body as { dryRun?: string }).dryRun !== 'false';
      const schoolScopeId =
        req.user!.roleCode === 'SCHOOL_COORDINATOR' ? req.user!.schoolId : null;
      const canAutoApprove = req.user!.roleCode !== 'SCHOOL_COORDINATOR';

      const result = await processBulkPhotoZip({
        zipBuffer: req.file.buffer,
        dryRun,
        uploadedBy: req.user!.id,
        autoApprove: canAutoApprove,
        schoolScopeId,
      });

      if (!dryRun) {
        await recordAudit({
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: req.user!.roleCode,
          action: 'BULK_PHOTO_ZIP_COMMITTED',
          entityType: 'StudentPhoto',
          requestId: req.requestId,
          details: {
            matched: result.matchedCount,
            unmatched: result.unmatchedCount,
            duplicate: result.duplicateCount,
            invalid: result.invalidCount,
          },
        });
      }

      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: {
          code: 'BULK_ZIP_FAILED',
          message: err instanceof Error ? err.message : 'Unable to process ZIP file.',
        },
      });
    }
  }
);
