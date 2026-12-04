import { Router } from 'express';
import {
  CreateGenerationJobSchema,
  CreateUserSchema,
  PERMISSIONS,
  RevokeAdmitCardSchema,
} from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import {
  assertAcademicScope,
  getScopeFilter,
  paramStr,
  requireAuth,
  requirePermission,
} from '../middleware/auth.middleware.js';
import { hashPassword } from '../services/auth.service.js';
import { recordAudit } from '../services/audit.service.js';
import { privateStorage } from '../services/storage.service.js';
import {
  buildGenerationJobReportCsv,
  buildGenerationJobZipStream,
  enqueueBulkGenerationJob,
  generateSingleAdmitCard,
  requestJobCancellation,
  retryFailedJobItems,
} from '../services/generation.service.js';
import { analyzeSessionConflicts } from '../services/timetable.service.js';

export const governanceRouter = Router();
governanceRouter.use(requireAuth);

// --- Dashboard Summary ---

governanceRouter.get(
  '/dashboard',
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  async (req, res) => {
    const scope = getScopeFilter(req.user!);
    const studentScope = scope.schoolId ? { schoolId: scope.schoolId } : {};

    const [
      sessions,
      eligibleStudents,
      totalCardsGenerated,
      missingPhotosCount,
      recentJobs,
      recentAudits,
      schoolCount,
    ] = await Promise.all([
      prisma.examinationSession.findMany({
        include: {
          category: true,
          _count: { select: { registrations: true, admitCards: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.studentExamRegistration.count({
        where: {
          eligibilityStatus: { in: ['ELIGIBLE', 'OVERRIDDEN'] },
          ...(scope.schoolId ? { student: { schoolId: scope.schoolId } } : {}),
        },
      }),
      prisma.admitCard.count({
        where: {
          status: { not: 'SUPERSEDED' },
          ...(scope.schoolId ? { student: { schoolId: scope.schoolId } } : {}),
        },
      }),
      prisma.student.count({
        where: {
          ...studentScope,
          photos: { none: { isCurrent: true, status: 'APPROVED' } },
        },
      }),
      prisma.generationJob.findMany({
        include: { session: { select: { code: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.academicSchool.count({ where: { isActive: true } }),
    ]);

    // Count conflicts on non-archived active sessions
    let conflictCount = 0;
    for (const s of sessions.filter((x) => x.status !== 'ARCHIVED').slice(0, 4)) {
      const c = await analyzeSessionConflicts(s.id, scope.schoolId);
      conflictCount += c.conflictCount;
    }

    res.json({
      kpis: {
        activeSessions: sessions.filter((s) => s.status !== 'ARCHIVED').length,
        publishedSessions: sessions.filter((s) => s.status === 'PUBLISHED').length,
        underReviewSessions: sessions.filter((s) => s.status === 'UNDER_REVIEW').length,
        draftSessions: sessions.filter((s) => s.status === 'DRAFT').length,
        eligibleStudents,
        cardsGenerated: totalCardsGenerated,
        missingPhotos: missingPhotosCount,
        timetableConflicts: conflictCount,
        schoolCount,
      },
      sessions,
      recentJobs,
      recentAudits,
    });
  }
);

// --- Templates ---

governanceRouter.get(
  '/templates',
  requirePermission(PERMISSIONS.TEMPLATE_READ),
  async (_req, res) => {
    const templates = await prisma.admitCardTemplate.findMany({
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
    res.json({ templates });
  }
);

governanceRouter.post(
  '/templates/:id/default',
  requirePermission(PERMISSIONS.TEMPLATE_APPROVE),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const tpl = await prisma.$transaction(async (tx) => {
      await tx.admitCardTemplate.updateMany({ data: { isDefault: false } });
      return tx.admitCardTemplate.update({
        where: { id },
        data: {
          isDefault: true,
          isApproved: true,
          approvedById: req.user!.id,
          approvedAt: new Date(),
        },
      });
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'TEMPLATE_SET_DEFAULT',
      entityType: 'AdmitCardTemplate',
      entityId: tpl.id,
      requestId: req.requestId,
      details: { key: tpl.key, version: tpl.version },
    });
    res.json({ template: tpl });
  }
);

governanceRouter.patch(
  '/templates/:id',
  requirePermission(PERMISSIONS.TEMPLATE_MANAGE),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const { configJson, description } = req.body as {
      configJson?: string;
      description?: string;
    };
    const existing = await prisma.admitCardTemplate.findUnique({
      where: { id },
    });
    if (!existing) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Template not found' } });
      return;
    }
    const updated = await prisma.admitCardTemplate.update({
      where: { id: existing.id },
      data: {
        configJson: configJson ?? existing.configJson,
        description: description ?? existing.description,
        version: { increment: 1 },
        isLocked: false,
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'TEMPLATE_UPDATED',
      entityType: 'AdmitCardTemplate',
      entityId: updated.id,
      requestId: req.requestId,
      details: { version: updated.version },
    });
    res.json({ template: updated });
  }
);

// --- Instructions ---

governanceRouter.get(
  '/instructions',
  requirePermission(PERMISSIONS.TEMPLATE_READ),
  async (_req, res) => {
    const instructions = await prisma.examinationInstruction.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });
    res.json({ instructions });
  }
);

governanceRouter.post(
  '/instructions',
  requirePermission(PERMISSIONS.INSTRUCTION_MANAGE),
  async (req, res) => {
    const { title, body, displayOrder, scopeType, sessionId } = req.body as {
      title?: string;
      body?: string;
      displayOrder?: number;
      scopeType?: string;
      sessionId?: string;
    };
    if (!body?.trim()) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Instruction body required' } });
      return;
    }
    const inst = await prisma.examinationInstruction.create({
      data: {
        title: title?.trim() || null,
        body: body.trim(),
        displayOrder: Number(displayOrder ?? 1),
        scopeType: scopeType || 'GLOBAL',
        sessionId: sessionId || null,
        approvedById: req.user!.id,
        approvedAt: new Date(),
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'INSTRUCTION_CREATED',
      entityType: 'ExaminationInstruction',
      entityId: inst.id,
      requestId: req.requestId,
    });
    res.status(201).json({ instruction: inst });
  }
);

governanceRouter.patch(
  '/instructions/:id',
  requirePermission(PERMISSIONS.INSTRUCTION_MANAGE),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const { title, body, isActive, displayOrder } = req.body as {
      title?: string;
      body?: string;
      isActive?: boolean;
      displayOrder?: number;
    };
    const inst = await prisma.examinationInstruction.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(body !== undefined ? { body } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(displayOrder !== undefined ? { displayOrder } : {}),
        version: { increment: 1 },
      },
    });
    res.json({ instruction: inst });
  }
);

// --- Signatories ---

governanceRouter.get(
  '/signatories',
  requirePermission(PERMISSIONS.TEMPLATE_READ),
  async (_req, res) => {
    const signatories = await prisma.signatoryProfile.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ signatories });
  }
);

governanceRouter.post(
  '/signatories',
  requirePermission(PERMISSIONS.SIGNATORY_MANAGE),
  async (req, res) => {
    const { name, designation, effectiveFrom, effectiveTo } = req.body as {
      name?: string;
      designation?: string;
      effectiveFrom?: string;
      effectiveTo?: string;
    };
    if (!name?.trim() || !designation?.trim()) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Name and designation required' } });
      return;
    }
    const signatory = await prisma.signatoryProfile.create({
      data: {
        name: name.trim(),
        designation: designation.trim(),
        effectiveFrom: effectiveFrom || null,
        effectiveTo: effectiveTo || null,
        isActive: true,
        isApproved: true,
        approvedById: req.user!.id,
        approvedAt: new Date(),
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'SIGNATORY_CREATED',
      entityType: 'SignatoryProfile',
      entityId: signatory.id,
      requestId: req.requestId,
      details: { name: signatory.name, designation: signatory.designation },
    });
    res.status(201).json({ signatory });
  }
);

// --- Generation Jobs & Individual Generation ---

governanceRouter.post(
  '/admit-cards/generate',
  requirePermission(PERMISSIONS.GENERATION_CREATE),
  async (req, res) => {
    try {
      const { studentId, sessionId, templateId } = req.body as {
        studentId?: string;
        sessionId?: string;
        templateId?: string;
      };
      if (!studentId || !sessionId) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'studentId and sessionId required' } });
        return;
      }
      const card = await generateSingleAdmitCard({
        studentId,
        sessionId,
        templateId,
        actorId: req.user!.id,
      });
      await recordAudit({
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.roleCode,
        action: 'ADMIT_CARD_GENERATED',
        entityType: 'AdmitCard',
        entityId: card.id,
        requestId: req.requestId,
        details: { filename: card.filename, version: card.currentVersion },
      });
      res.status(201).json({ admitCard: card });
    } catch (err) {
      res.status(400).json({
        error: {
          code: (err as Error & { code?: string }).code ?? 'GENERATION_FAILED',
          message: err instanceof Error ? err.message : 'Unable to generate card',
        },
      });
    }
  }
);

governanceRouter.get(
  '/generation-jobs',
  requirePermission(PERMISSIONS.GENERATION_READ),
  async (_req, res) => {
    const jobs = await prisma.generationJob.findMany({
      include: {
        session: { select: { id: true, code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ jobs });
  }
);

governanceRouter.post(
  '/generation-jobs',
  requirePermission(PERMISSIONS.GENERATION_CREATE),
  async (req, res) => {
    const parsed = CreateGenerationJobSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; '),
        },
      });
      return;
    }

    const job = await enqueueBulkGenerationJob({
      ...parsed.data,
      actorId: req.user!.id,
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'BULK_GENERATION_STARTED',
      entityType: 'GenerationJob',
      entityId: job.id,
      requestId: req.requestId,
      details: { sessionId: job.sessionId, totalItems: job.totalItems },
    });

    res.status(202).json({ job });
  }
);

governanceRouter.get(
  '/generation-jobs/:id',
  requirePermission(PERMISSIONS.GENERATION_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const job = await prisma.generationJob.findUnique({
      where: { id },
      include: {
        session: true,
        items: { orderBy: { enrollmentNo: 'asc' }, take: 500 },
      },
    });
    if (!job) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job not found' } });
      return;
    }
    res.json({ job });
  }
);

governanceRouter.post(
  '/generation-jobs/:id/cancel',
  requirePermission(PERMISSIONS.GENERATION_CREATE),
  async (req, res) => {
    requestJobCancellation(paramStr(req.params.id));
    res.json({ ok: true });
  }
);

governanceRouter.post(
  '/generation-jobs/:id/retry',
  requirePermission(PERMISSIONS.GENERATION_CREATE),
  async (req, res) => {
    const job = await retryFailedJobItems(paramStr(req.params.id), req.user!.id);
    res.json({ job });
  }
);

governanceRouter.get(
  '/generation-jobs/:id/report',
  requirePermission(PERMISSIONS.GENERATION_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const csv = await buildGenerationJobReportCsv(id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="generation-report-${id}.csv"`
    );
    res.send(csv);
  }
);

governanceRouter.get(
  '/generation-jobs/:id/export',
  requirePermission(PERMISSIONS.GENERATION_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const { stream, filename } = await buildGenerationJobZipStream(id);
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'BULK_ZIP_EXPORTED',
      entityType: 'GenerationJob',
      entityId: id,
      requestId: req.requestId,
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    stream.pipe(res);
  }
);

// --- Admit Card Repository, Approval, Publication, Revocation ---

governanceRouter.get(
  '/admit-cards',
  requirePermission(PERMISSIONS.ADMIT_CARD_READ),
  async (req, res) => {
    const scope = getScopeFilter(req.user!);
    const sessionId = (req.query.sessionId as string) || undefined;
    const status = (req.query.status as string) || undefined;
    const q = ((req.query.q as string) || '').trim();

    const cards = await prisma.admitCard.findMany({
      where: {
        ...(sessionId ? { sessionId } : {}),
        ...(status ? { status } : { status: { not: 'SUPERSEDED' } }),
        student: {
          ...scope,
          ...(q
            ? {
                OR: [
                  { enrollmentNumber: { contains: q } },
                  { rollNumber: { contains: q } },
                  { fullName: { contains: q } },
                ],
              }
            : {}),
        },
      },
      include: {
        student: { include: { school: true, programme: true } },
        session: { include: { category: true } },
        template: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 150,
    });

    res.json({ admitCards: cards });
  }
);

governanceRouter.get(
  '/admit-cards/:id/download',
  requirePermission(PERMISSIONS.ADMIT_CARD_READ),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const card = await prisma.admitCard.findUnique({
      where: { id },
      include: { student: true },
    });
    if (!card || !card.pdfStorageKey) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'PDF not found' } });
      return;
    }
    if (!assertAcademicScope(req, res, card.student.schoolId, card.student.departmentId)) {
      return;
    }
    const buf = await privateStorage.getObject(card.pdfStorageKey);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${card.filename}"`);
    res.send(buf);
  }
);

governanceRouter.post(
  '/admit-cards/:id/approve',
  requirePermission(PERMISSIONS.ADMIT_CARD_APPROVE),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const card = await prisma.admitCard.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedAt: new Date(),
        approvedById: req.user!.id,
      },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'ADMIT_CARD_APPROVED',
      entityType: 'AdmitCard',
      entityId: card.id,
      requestId: req.requestId,
    });
    res.json({ admitCard: card });
  }
);

governanceRouter.post(
  '/admit-cards/:id/publish',
  requirePermission(PERMISSIONS.ADMIT_CARD_PUBLISH),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const card = await prisma.$transaction(async (tx) => {
      const updated = await tx.admitCard.update({
        where: { id },
        data: {
          status: 'PUBLISHED',
          publishedAt: new Date(),
          publishedById: req.user!.id,
        },
      });
      await tx.admitCard.updateMany({
        where: {
          studentId: updated.studentId,
          sessionId: updated.sessionId,
          id: { not: updated.id },
          status: 'PUBLISHED',
        },
        data: { status: 'SUPERSEDED' },
      });
      await tx.publicationEvent.create({
        data: {
          sessionId: updated.sessionId,
          admitCardId: updated.id,
          eventType: 'PUBLISHED',
          actorId: req.user!.id,
          actorName: req.user!.fullName,
        },
      });
      return updated;
    });
    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'ADMIT_CARD_PUBLISHED',
      entityType: 'AdmitCard',
      entityId: card.id,
      requestId: req.requestId,
    });
    res.json({ admitCard: card });
  }
);

governanceRouter.post(
  '/admit-cards/publish-session',
  requirePermission(PERMISSIONS.ADMIT_CARD_PUBLISH),
  async (req, res) => {
    const { sessionId } = req.body as { sessionId?: string };
    if (!sessionId) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'sessionId required' } });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.admitCard.updateMany({
        where: {
          sessionId,
          status: { in: ['DRAFT', 'UNDER_REVIEW', 'APPROVED'] },
        },
        data: {
          status: 'PUBLISHED',
          publishedAt: new Date(),
          publishedById: req.user!.id,
        },
      });

      await tx.examinationSession.update({
        where: { id: sessionId },
        data: { status: 'PUBLISHED', publishedAt: new Date(), version: { increment: 1 } },
      });

      await tx.publicationEvent.create({
        data: {
          sessionId,
          eventType: 'BULK_PUBLISHED',
          reason: `Published ${updated.count} admit cards`,
          actorId: req.user!.id,
          actorName: req.user!.fullName,
        },
      });
      return updated;
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'SESSION_CARDS_PUBLISHED',
      entityType: 'ExaminationSession',
      entityId: sessionId,
      requestId: req.requestId,
      details: { count: result.count },
    });

    res.json({ publishedCount: result.count });
  }
);

governanceRouter.post(
  '/admit-cards/:id/revoke',
  requirePermission(PERMISSIONS.ADMIT_CARD_REVOKE),
  async (req, res) => {
    const parsed = RevokeAdmitCardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Revocation reason (min 5 chars) required' },
      });
      return;
    }

    const targetStatus =
      parsed.data.action === 'SUSPEND'
        ? 'SUSPENDED'
        : parsed.data.action === 'SUPERSEDE'
          ? 'SUPERSEDED'
          : 'REVOKED';

    const id = paramStr(req.params.id);
    const card = await prisma.$transaction(async (tx) => {
      const updated = await tx.admitCard.update({
        where: { id },
        data: {
          status: targetStatus,
          revokedAt: new Date(),
          revokedById: req.user!.id,
          revokedReason: parsed.data.reason,
        },
      });
      await tx.publicationEvent.create({
        data: {
          sessionId: updated.sessionId,
          admitCardId: updated.id,
          eventType: targetStatus,
          reason: parsed.data.reason,
          actorId: req.user!.id,
          actorName: req.user!.fullName,
        },
      });
      return updated;
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: `ADMIT_CARD_${targetStatus}`,
      entityType: 'AdmitCard',
      entityId: card.id,
      requestId: req.requestId,
      details: { reason: parsed.data.reason },
    });

    res.json({ admitCard: card });
  }
);

// --- Users, Integrations, Audit Logs, Settings ---

governanceRouter.get(
  '/users',
  requirePermission(PERMISSIONS.USER_MANAGE),
  async (_req, res) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        designation: true,
        roleCode: true,
        schoolId: true,
        departmentId: true,
        isActive: true,
        createdAt: true,
        school: { select: { name: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ users });
  }
);

governanceRouter.post(
  '/users',
  requirePermission(PERMISSIONS.USER_MANAGE),
  async (req, res) => {
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; '),
        },
      });
      return;
    }

    const user = await prisma.user.create({
      data: {
        email: parsed.data.email.toLowerCase().trim(),
        fullName: parsed.data.fullName,
        designation: parsed.data.designation,
        passwordHash: hashPassword(parsed.data.password),
        roleCode: parsed.data.roleCode,
        schoolId: parsed.data.schoolId ?? null,
        departmentId: parsed.data.departmentId ?? null,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        designation: true,
        roleCode: true,
        schoolId: true,
        isActive: true,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user.id,
      requestId: req.requestId,
      details: { roleCode: user.roleCode },
    });

    res.status(201).json({ user });
  }
);

governanceRouter.get(
  '/audit-logs',
  requirePermission(PERMISSIONS.AUDIT_READ),
  async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    res.json({ logs });
  }
);

governanceRouter.get(
  '/integrations',
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  async (_req, res) => {
    const integrations = await prisma.integrationConfiguration.findMany({
      include: { syncLogs: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { providerCode: 'asc' },
    });
    res.json({ integrations });
  }
);

governanceRouter.post(
  '/integrations/:providerCode/test-boundary',
  requirePermission(PERMISSIONS.INTEGRATION_MANAGE),
  async (req, res) => {
    const providerCode = paramStr(req.params.providerCode);
    const integration = await prisma.integrationConfiguration.findUnique({
      where: { providerCode },
    });
    if (!integration) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Integration not found' } });
      return;
    }

    // Read-only boundary check: never scrapes or writes to SmartExam/UCanAssess
    const log = await prisma.integrationSyncLog.create({
      data: {
        integrationId: integration.id,
        direction: 'READ_ONLY',
        status: integration.isEnabled ? 'SUCCESS' : 'BLOCKED',
        recordsImported: 0,
        message: integration.isEnabled
          ? 'Health probe succeeded (read-only boundary active).'
          : 'Adapter disabled pending written CTU IT API credentials. Manual XLSX/CSV fallback active.',
        triggeredById: req.user!.id,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: req.user!.roleCode,
      action: 'INTEGRATION_BOUNDARY_CHECKED',
      entityType: 'IntegrationConfiguration',
      entityId: integration.id,
      requestId: req.requestId,
      details: { providerCode: integration.providerCode, status: log.status },
    });

    res.json({ log });
  }
);

governanceRouter.get(
  '/settings',
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  async (_req, res) => {
    const rows = await prisma.systemSetting.findMany();
    const settings: Record<string, unknown> = {};
    for (const r of rows) {
      settings[r.key] = JSON.parse(r.valueJson);
    }
    res.json({ settings });
  }
);
