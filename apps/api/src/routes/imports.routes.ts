import { Router } from 'express';
import multer from 'multer';
import { PERMISSIONS, type ImportMode } from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { paramStr, requireAuth, requirePermission } from '../middleware/auth.middleware.js';
import { privateStorage } from '../services/storage.service.js';
import {
  buildImportErrorReportCsv,
  commitImportBatch,
  inspectSpreadsheet,
  runImportDryRun,
  suggestFieldMapping,
  validateUploadSignature,
} from '../services/importer.service.js';
import { recordAudit } from '../services/audit.service.js';

export const importsRouter = Router();
importsRouter.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxImportFileBytes },
});

importsRouter.get(
  '/',
  requirePermission(PERMISSIONS.IMPORT_UPLOAD),
  async (_req, res) => {
    const batches = await prisma.importBatch.findMany({
      include: {
        session: { select: { id: true, code: true, name: true } },
        _count: { select: { issues: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ batches });
  }
);

importsRouter.post(
  '/upload',
  requirePermission(PERMISSIONS.IMPORT_UPLOAD),
  upload.single('file'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({
          error: { code: 'FILE_REQUIRED', message: 'Please select an XLSX or CSV file.' },
        });
        return;
      }

      const format = validateUploadSignature(req.file.originalname, req.file.buffer);
      const inspected = await inspectSpreadsheet(format, req.file.buffer);
      const suggestedMapping = suggestFieldMapping(inspected.headers);
      const stored = await privateStorage.putObject(
        'imports',
        req.file.originalname,
        req.file.buffer
      );

      const sessionId = (req.body as { sessionId?: string }).sessionId || null;

      const batch = await prisma.importBatch.create({
        data: {
          sessionId,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          sizeBytes: stored.sizeBytes,
          storageKey: stored.storageKey,
          fileFormat: format,
          sheetsJson: JSON.stringify(inspected.sheets),
          selectedSheet: inspected.selectedSheet,
          headersJson: JSON.stringify(inspected.headers),
          fieldMappingJson: JSON.stringify(suggestedMapping),
          status: 'UPLOADED',
          uploadedById: req.user!.id,
        },
      });

      await recordAudit({
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.roleCode,
        action: 'IMPORT_FILE_UPLOADED',
        entityType: 'ImportBatch',
        entityId: batch.id,
        requestId: req.requestId,
        details: {
          fileName: batch.originalName,
          format,
          sheetsCount: inspected.sheets.length,
        },
      });

      res.status(201).json({
        batch,
        sheets: inspected.sheets,
        selectedSheet: inspected.selectedSheet,
        headers: inspected.headers,
        suggestedMapping,
        sampleRows: inspected.rows.slice(0, 5),
      });
    } catch (err) {
      res.status(400).json({
        error: {
          code: 'IMPORT_PARSE_FAILED',
          message: err instanceof Error ? err.message : 'Unable to parse spreadsheet.',
        },
      });
    }
  }
);

importsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.IMPORT_UPLOAD),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const batch = await prisma.importBatch.findUnique({
      where: { id },
      include: {
        session: true,
        issues: { orderBy: { rowNumber: 'asc' }, take: 200 },
      },
    });
    if (!batch) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Import batch not found' } });
      return;
    }
    res.json({ batch });
  }
);

importsRouter.post(
  '/:id/inspect-sheet',
  requirePermission(PERMISSIONS.IMPORT_UPLOAD),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const { sheetName } = req.body as { sheetName?: string };
    const batch = await prisma.importBatch.findUnique({ where: { id } });
    if (!batch) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Import batch not found' } });
      return;
    }
    const buf = await privateStorage.getObject(batch.storageKey);
    const inspected = await inspectSpreadsheet(
      batch.fileFormat as 'XLSX' | 'CSV',
      buf,
      sheetName
    );
    const suggestedMapping = suggestFieldMapping(inspected.headers);
    res.json({
      selectedSheet: inspected.selectedSheet,
      headers: inspected.headers,
      suggestedMapping,
      sampleRows: inspected.rows.slice(0, 5),
    });
  }
);

importsRouter.post(
  '/:id/preview',
  requirePermission(PERMISSIONS.IMPORT_UPLOAD),
  async (req, res) => {
    try {
      const id = paramStr(req.params.id);
      const { selectedSheet, fieldMapping, mode, sessionId } = req.body as {
        selectedSheet: string;
        fieldMapping: Record<string, string>;
        mode: ImportMode;
        sessionId?: string | null;
      };

      const result = await runImportDryRun({
        batchId: id,
        selectedSheet,
        fieldMapping,
        mode: mode || 'UPSERT_WITH_REVIEW',
        sessionId,
      });

      res.json({
        summary: result.summary,
        issues: result.issues,
        sampleRows: result.sampleRows,
      });
    } catch (err) {
      res.status(400).json({
        error: {
          code: 'PREVIEW_FAILED',
          message: err instanceof Error ? err.message : 'Preview validation failed.',
        },
      });
    }
  }
);

importsRouter.post(
  '/:id/commit',
  requirePermission(PERMISSIONS.IMPORT_COMMIT),
  async (req, res) => {
    try {
      const id = paramStr(req.params.id);
      const { sessionId } = req.body as { sessionId?: string | null };
      const result = await commitImportBatch({
        batchId: id,
        sessionId,
        actorId: req.user!.id,
      });

      await recordAudit({
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.user!.roleCode,
        action: 'IMPORT_BATCH_COMMITTED',
        entityType: 'ImportBatch',
        entityId: id,
        requestId: req.requestId,
        details: {
          created: result.created,
          updated: result.updated,
          papersWritten: result.papersWritten,
        },
      });

      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: {
          code: 'COMMIT_FAILED',
          message: err instanceof Error ? err.message : 'Commit failed.',
        },
      });
    }
  }
);

importsRouter.get(
  '/:id/report',
  requirePermission(PERMISSIONS.IMPORT_UPLOAD),
  async (req, res) => {
    const id = paramStr(req.params.id);
    const csv = await buildImportErrorReportCsv(id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="import-validation-report-${id}.csv"`
    );
    res.send(csv);
  }
);
