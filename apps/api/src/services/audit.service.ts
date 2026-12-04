import { prisma } from '../db/prisma.js';

export interface AuditInput {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  requestId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}

/**
 * Records an immutable administrative or security audit event.
 * Never logs raw passwords, full OTPs, tokens, photos, or signatures.
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName: input.actorName,
        actorRole: input.actorRole,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        requestId: input.requestId ?? null,
        ipAddress: input.ipAddress ?? null,
        detailsJson: input.details ? JSON.stringify(input.details) : null,
      },
    });
  } catch (err) {
    // Do not crash primary flow if audit write fails, but emit structured error without secrets
    console.error('[AUDIT_WRITE_ERROR]', {
      action: input.action,
      entityType: input.entityType,
      error: err instanceof Error ? err.message : 'unknown',
    });
  }
}
