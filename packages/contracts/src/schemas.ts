import { z } from 'zod';

export const SESSION_STATUSES = [
  'DRAFT',
  'DATA_IMPORTED',
  'VALIDATION_REQUIRED',
  'UNDER_REVIEW',
  'APPROVED_FOR_GENERATION',
  'GENERATED',
  'APPROVED_FOR_PUBLICATION',
  'PUBLISHED',
  'SUSPENDED',
  'ARCHIVED',
] as const;

export const ELIGIBILITY_STATUSES = [
  'ELIGIBLE',
  'INELIGIBLE',
  'PENDING',
  'OVERRIDDEN',
] as const;

export const PHOTO_STATUSES = [
  'MISSING',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
] as const;

export const ADMIT_CARD_STATUSES = [
  'DRAFT',
  'UNDER_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'SUSPENDED',
  'REVOKED',
  'SUPERSEDED',
] as const;

export const GENERATION_JOB_STATUSES = [
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'FAILED',
  'CANCELLED',
] as const;

export const TEMPLATE_KEYS = [
  'CTU_CLASSIC_UNIVERSITY',
  'CTU_MODERN_PROFESSIONAL',
  'CTU_PREMIUM_ACADEMIC',
  'CTU_MINIMAL_PRINT',
  'CTU_DETAILED_EXAM_SCHEDULE',
] as const;

export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

export const CANONICAL_STUDENT_FIELDS = [
  'enrollmentNumber',
  'rollNumber',
  'studentName',
  'fatherName',
  'motherName',
  'dob',
  'gender',
  'school',
  'department',
  'programme',
  'batch',
  'semester',
  'studentStatus',
  'eligibilityStatus',
  'eligibilityReasonCode',
  'verificationContact',
  'photoReference',
] as const;

export type CanonicalStudentField = (typeof CANONICAL_STUDENT_FIELDS)[number];

export const IMPORT_MODES = [
  'DRY_RUN',
  'CREATE_NEW',
  'UPDATE_EXISTING',
  'UPSERT_WITH_REVIEW',
] as const;

export type ImportMode = (typeof IMPORT_MODES)[number];

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
});

export const CreateSessionSchema = z.object({
  code: z.string().trim().min(3).max(40),
  name: z.string().trim().min(3).max(160),
  academicYear: z.string().trim().min(4).max(32),
  categoryId: z.string().uuid(),
  semesterLabel: z.string().trim().max(40).optional(),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  circularNumber: z.string().trim().max(80).optional(),
  templateId: z.string().uuid().optional(),
  photoRequired: z.boolean().default(true),
  allowStudentPhotoUpload: z.boolean().default(true),
  notes: z.string().max(1000).optional(),
});

export const EligibilityOverrideSchema = z.object({
  registrationId: z.string().uuid(),
  status: z.enum(['ELIGIBLE', 'INELIGIBLE', 'OVERRIDDEN']),
  reasonCode: z.string().trim().min(2).max(60),
  reason: z.string().trim().min(5).max(500),
});

export const PublicLookupSchema = z.object({
  sessionId: z.string().uuid(),
  identifier: z.string().trim().min(3).max(64),
});

export const PublicVerifySchema = z.object({
  sessionId: z.string().uuid(),
  identifier: z.string().trim().min(3).max(64),
  verificationValue: z.string().trim().min(2).max(64),
});

export const CreateGenerationJobSchema = z.object({
  sessionId: z.string().uuid(),
  templateId: z.string().uuid().optional(),
  schoolId: z.string().uuid().optional(),
  programmeId: z.string().uuid().optional(),
  onlyMissing: z.boolean().default(false),
  studentIds: z.array(z.string().uuid()).optional(),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
});

export const RevokeAdmitCardSchema = z.object({
  reason: z.string().trim().min(5).max(500),
  action: z.enum(['SUSPEND', 'REVOKE', 'SUPERSEDE']).default('REVOKE'),
});

export const CreateUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(2).max(120),
  designation: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
  roleCode: z.enum(['SUPER_ADMIN', 'COE_ADMIN', 'SCHOOL_COORDINATOR']),
  schoolId: z.string().uuid().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
});
