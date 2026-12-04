import { describe, expect, it } from 'vitest';
import {
  buildAdmitCardFilename,
  hasPermission,
  maskIdentifier,
  normalizeIdentifier,
  PERMISSIONS,
  ROLES,
  sanitizeCsvCell,
} from './index.js';

describe('contracts helpers & RBAC matrix', () => {
  it('preserves leading zeros and alphanumeric formatting in identifiers', () => {
    expect(normalizeIdentifier('00260412')).toBe('00260412');
    expect(normalizeIdentifier('  CTU202600123  ')).toBe('CTU202600123');
    expect(normalizeIdentifier('26-CSE/009')).toBe('26-CSE/009');
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('+1234')).toBe("'+1234");
    expect(sanitizeCsvCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
    expect(sanitizeCsvCell('@HYPERLINK')).toBe("'@HYPERLINK");
    expect(sanitizeCsvCell('Normal Text')).toBe('Normal Text');
  });

  it('builds safe deterministic filenames without path traversal', () => {
    expect(buildAdmitCardFilename('00260412')).toBe('00260412.pdf');
    expect(buildAdmitCardFilename('../evil/001', 'R-99', true)).toBe('___evil_001_R-99.pdf');
  });

  it('masks public QR verification identifiers', () => {
    expect(maskIdentifier('CTU202600123')).toBe('CTU*****0123');
  });

  it('enforces RBAC permissions matrix accurately', () => {
    expect(hasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.USER_MANAGE)).toBe(true);
    expect(hasPermission(ROLES.COE_ADMIN, PERMISSIONS.ADMIT_CARD_PUBLISH)).toBe(true);
    expect(hasPermission(ROLES.COE_ADMIN, PERMISSIONS.USER_MANAGE)).toBe(false);
    expect(hasPermission(ROLES.SCHOOL_COORDINATOR, PERMISSIONS.ADMIT_CARD_PUBLISH)).toBe(false);
    expect(hasPermission(ROLES.SCHOOL_COORDINATOR, PERMISSIONS.ELIGIBILITY_OVERRIDE)).toBe(false);
    expect(hasPermission(ROLES.SCHOOL_COORDINATOR, PERMISSIONS.STUDENT_READ)).toBe(true);
  });
});
