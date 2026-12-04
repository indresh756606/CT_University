import { Router } from 'express';
import { CreateSessionSchema, PERMISSIONS } from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import {
  getScopeFilter,
  paramStr,
  requireAuth,
  requirePermission,
} from '../middleware/auth.middleware.js';
import { recordAudit } from '../services/audit.service.js';
import { analyzeSessionConflicts } from '../services/timetable.service.js';

export const academicRouter = Router();
academicRouter.use(requireAuth);

// --- Academic Hierarchy ---

academicRouter.get(
  '/academic/schools',
  requirePermission(PERMISSIONS.ACADEMIC_READ),
  async (_req, res) => {
    const schools = await prisma.academicSchool.findMany({
      include: {
        departments: true,
        programmes: true,
        _count: { select: { students: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ schools });
  }
);

academicRouter.post(
  '/academic/schools',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  async (req, res) => {
    const { code, name } = req.body as { code?: string; name?: string };
    if (!code?.trim() || !name?.trim()) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'School code and name are required' },
      });
      return;
    }
    const school = await prisma.academicSchool.create({
      data: { code: code.trim().toUpperCase(), name: name.trim() },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'SCHOOL_CREATED',
      entityType: 'AcademicSchool',
      entityId: school.id,
      requestId: req.requestId,
      details: { code: school.code, name: school.name },
    });
    res.status(201).json({ school });
  }
);

academicRouter.get(
  '/academic/programmes',
  requirePermission(PERMISSIONS.ACADEMIC_READ),
  async (_req, res) => {
    const programmes = await prisma.programme.findMany({
      include: { school: true, department: true, batches: true },
      orderBy: { name: 'asc' },
    });
    res.json({ programmes });
  }
);

academicRouter.post(
  '/academic/programmes',
  requirePermission(PERMISSIONS.ACADEMIC_MANAGE),
  async (req, res) => {
    const { schoolId, departmentId, code, name, level } = req.body as {
      schoolId?: string;
      departmentId?: string;
      code?: string;
      name?: string;
      level?: string;
    };
    if (!schoolId || !code?.trim() || !name?.trim()) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'schoolId, code, and name are required',
        },
      });
      return;
    }
    const programme = await prisma.programme.create({
      data: {
        schoolId,
        departmentId: departmentId || null,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        level: level || 'UG',
      },
    });
    res.status(201).json({ programme });
  }
);

// --- Examination Categories ---

academicRouter.get(
  '/examination/categories',
  requirePermission(PERMISSIONS.SESSION_READ),
  async (_req, res) => {
    const categories = await prisma.examinationCategory.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({ categories });
  }
);

academicRouter.post(
  '/examination/categories',
  requirePermission(PERMISSIONS.SESSION_CREATE),
  async (req, res) => {
    const { code, name, description } = req.body as {
      code?: string;
      name?: string;
      description?: string;
    };
    if (!code?.trim() || !name?.trim()) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Code and name are required' },
      });
      return;
    }
    const category = await prisma.examinationCategory.create({
      data: {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description?.trim() || null,
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'EXAM_CATEGORY_CREATED',
      entityType: 'ExaminationCategory',
      entityId: category.id,
      requestId: req.requestId,
      details: { code: category.code, name: category.name },
    });
    res.status(201).json({ category });
  }
);

// --- Examination Sessions ---

academicRouter.get(
  '/examination/sessions',
  requirePermission(PERMISSIONS.SESSION_READ),
  async (req, res) => {
    const scope = getScopeFilter(req.user!);
    const sessions = await prisma.examinationSession.findMany({
      include: {
        category: true,
        template: true,
        _count: {
          select: {
            registrations: true,
            admitCards: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // For scoped coordinators, also compute scoped registration counts
    if (scope.schoolId) {
      const enriched = await Promise.all(
        sessions.map(async (s) => {
          const scopedRegs = await prisma.studentExamRegistration.count({
            where: { sessionId: s.id, student: { schoolId: scope.schoolId } },
          });
          const scopedCards = await prisma.admitCard.count({
            where: {
              sessionId: s.id,
              status: { not: 'SUPERSEDED' },
              student: { schoolId: scope.schoolId },
            },
          });
          return {
            ...s,
            scopedRegistrationCount: scopedRegs,
            scopedCardCount: scopedCards,
          };
        })
      );
      res.json({ sessions: enriched });
      return;
    }

    res.json({ sessions });
  }
);

academicRouter.post(
  '/examination/sessions',
  requirePermission(PERMISSIONS.SESSION_CREATE),
  async (req, res) => {
    const parsed = CreateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; '),
        },
      });
      return;
    }

    const session = await prisma.examinationSession.create({
      data: {
        code: parsed.data.code.toUpperCase(),
        name: parsed.data.name,
        academicYear: parsed.data.academicYear,
        categoryId: parsed.data.categoryId,
        semesterLabel: parsed.data.semesterLabel ?? null,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        circularNumber: parsed.data.circularNumber ?? null,
        templateId: parsed.data.templateId ?? null,
        photoRequired: parsed.data.photoRequired,
        allowStudentPhotoUpload: parsed.data.allowStudentPhotoUpload,
        notes: parsed.data.notes ?? null,
        status: 'DRAFT',
      },
      include: { category: true, template: true },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'SESSION_CREATED',
      entityType: 'ExaminationSession',
      entityId: session.id,
      requestId: req.requestId,
      details: { code: session.code, name: session.name },
    });

    res.status(201).json({ session });
  }
);

academicRouter.get(
  '/examination/sessions/:id',
  requirePermission(PERMISSIONS.SESSION_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const session = await prisma.examinationSession.findUnique({
      where: { id },
      include: { category: true, template: true, signatory: true },
    });
    if (!session) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found' } });
      return;
    }
    res.json({ session });
  }
);

academicRouter.post(
  '/examination/sessions/:id/transition',
  requirePermission(PERMISSIONS.SESSION_APPROVE),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const { status, reason } = req.body as { status?: string; reason?: string };
    const allowed = [
      'UNDER_REVIEW',
      'APPROVED_FOR_GENERATION',
      'APPROVED_FOR_PUBLICATION',
      'PUBLISHED',
      'SUSPENDED',
      'ARCHIVED',
    ];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({
        error: { code: 'INVALID_STATUS', message: 'Unsupported session transition' },
      });
      return;
    }

    if (status === 'PUBLISHED' && !req.user) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Unauthorized' } });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.examinationSession.update({
        where: { id },
        data: {
          status,
          publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
          version: { increment: 1 },
        },
        include: { category: true },
      });

      await tx.publicationEvent.create({
        data: {
          sessionId: s.id,
          eventType: status,
          reason: reason ?? null,
          actorId: req.user!.id,
          actorName: req.user!.fullName,
        },
      });

      return s;
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: `SESSION_${status}`,
      entityType: 'ExaminationSession',
      entityId: updated.id,
      requestId: req.requestId,
      details: { code: updated.code, reason },
    });

    res.json({ session: updated });
  }
);

// --- Timetable & Conflict Analysis ---

academicRouter.get(
  '/examination/sessions/:id/timetable',
  requirePermission(PERMISSIONS.TIMETABLE_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const scope = getScopeFilter(req.user!);
    const registrations = await prisma.studentExamRegistration.findMany({
      where: {
        sessionId: id,
        ...(scope.schoolId ? { student: { schoolId: scope.schoolId } } : {}),
      },
      include: {
        student: { include: { school: true, programme: true } },
        papers: { orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }] },
      },
      orderBy: { student: { enrollmentNumber: 'asc' } },
      take: 200,
    });

    const conflicts = await analyzeSessionConflicts(id, scope.schoolId);
    res.json({ registrations, conflicts });
  }
);

academicRouter.post(
  '/examination/sessions/:id/timetable/approve',
  requirePermission(PERMISSIONS.TIMETABLE_APPROVE),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const conflicts = await analyzeSessionConflicts(id);
    const session = await prisma.examinationSession.update({
      where: { id },
      data: {
        timetableApprovedAt: new Date(),
        timetableApprovedBy: req.user!.id,
        timetableVersion: { increment: 1 },
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'TIMETABLE_APPROVED',
      entityType: 'ExaminationSession',
      entityId: session.id,
      requestId: req.requestId,
      details: {
        timetableVersion: session.timetableVersion,
        unresolvedErrors: conflicts.errorCount,
        unresolvedWarnings: conflicts.warningCount,
      },
    });

    res.json({ session, conflicts });
  }
);

academicRouter.post(
  '/examination/registrations/:registrationId/papers',
  requirePermission(PERMISSIONS.TIMETABLE_WRITE),
  async (req, res) => {
    const registrationId = paramStr(req.params.registrationId);
    const { paperCode, paperTitle, examDate, startTime, endTime, paperType, venueRoom } =
      req.body as {
        paperCode?: string;
        paperTitle?: string;
        examDate?: string;
        startTime?: string;
        endTime?: string;
        paperType?: string;
        venueRoom?: string;
      };

    if (!paperCode?.trim() || !paperTitle?.trim() || !examDate?.trim()) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'paperCode, paperTitle, and examDate are required',
        },
      });
      return;
    }

    const reg = await prisma.studentExamRegistration.findUnique({
      where: { id: registrationId },
      include: { student: true },
    });
    if (!reg) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Registration not found' } });
      return;
    }

    if (
      req.user!.roleCode === 'SCHOOL_COORDINATOR' &&
      req.user!.schoolId &&
      reg.student.schoolId !== req.user!.schoolId
    ) {
      res.status(403).json({ error: { code: 'SCOPE_FORBIDDEN', message: 'Out of scope' } });
      return;
    }

    const paper = await prisma.$transaction(async (tx) => {
      const created = await tx.studentPaperRegistration.create({
        data: {
          registrationId: reg.id,
          paperCode: paperCode.trim().toUpperCase(),
          paperTitle: paperTitle.trim(),
          examDate: examDate.trim(),
          startTime: startTime?.trim() || '10:00',
          endTime: endTime?.trim() || '13:00',
          paperType: paperType === 'PRACTICAL' ? 'PRACTICAL' : 'THEORY',
          venueRoom: venueRoom?.trim() || null,
        },
      });
      await tx.examinationSession.update({
        where: { id: reg.sessionId },
        data: { timetableVersion: { increment: 1 } },
      });
      return created;
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'PAPER_ADDED',
      entityType: 'StudentPaperRegistration',
      entityId: paper.id,
      requestId: req.requestId,
      details: { paperCode: paper.paperCode, sessionId: reg.sessionId },
    });

    res.status(201).json({ paper });
  }
);
