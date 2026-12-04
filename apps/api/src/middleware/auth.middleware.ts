import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { hasPermission, ROLES, type Permission } from '@ctu/contracts';
import {
  resolveUserBySessionToken,
  SESSION_COOKIE_NAME,
} from '../services/auth.service.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  designation: string;
  roleCode: string;
  schoolId: string | null;
  departmentId: string | null;
  schoolName?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user?: AuthenticatedUser;
    }
  }
}

export function paramStr(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const rid =
    (req.headers['x-request-id'] as string | undefined) ?? crypto.randomUUID();
  req.requestId = rid;
  res.setHeader('x-request-id', rid);
  next();
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!rawToken) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
    return;
  }

  const user = await resolveUserBySessionToken(rawToken);
  if (!user) {
    res.status(401).json({
      error: { code: 'SESSION_EXPIRED', message: 'Invalid or expired session' },
    });
    return;
  }

  req.user = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    designation: user.designation,
    roleCode: user.roleCode,
    schoolId: user.schoolId,
    departmentId: user.departmentId,
    schoolName: user.school?.name ?? null,
  };
  next();
}

export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
      return;
    }

    if (!hasPermission(req.user.roleCode, permission)) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions for this action',
        },
      });
      return;
    }

    next();
  };
}

/**
 * Enforces school/department scope for SCHOOL_COORDINATOR users.
 * Returns true if allowed; sends 403 and returns false if denied.
 */
export function assertAcademicScope(
  req: Request,
  res: Response,
  targetSchoolId?: string | null,
  targetDepartmentId?: string | null
): boolean {
  const user = req.user;
  if (!user) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
    return false;
  }

  if (user.roleCode !== ROLES.SCHOOL_COORDINATOR) {
    return true;
  }

  if (user.schoolId && targetSchoolId && user.schoolId !== targetSchoolId) {
    res.status(403).json({
      error: {
        code: 'SCOPE_FORBIDDEN',
        message: 'Access restricted to your assigned CTU school',
      },
    });
    return false;
  }

  if (
    user.departmentId &&
    targetDepartmentId &&
    user.departmentId !== targetDepartmentId
  ) {
    res.status(403).json({
      error: {
        code: 'SCOPE_FORBIDDEN',
        message: 'Access restricted to your assigned CTU department',
      },
    });
    return false;
  }

  return true;
}

/**
 * Builds a Prisma where clause filter for student queries based on coordinator scope.
 */
export function getScopeFilter(user: AuthenticatedUser): {
  schoolId?: string;
  departmentId?: string;
} {
  if (user.roleCode !== ROLES.SCHOOL_COORDINATOR) return {};
  const filter: { schoolId?: string; departmentId?: string } = {};
  if (user.schoolId) filter.schoolId = user.schoolId;
  if (user.departmentId) filter.departmentId = user.departmentId;
  return filter;
}
