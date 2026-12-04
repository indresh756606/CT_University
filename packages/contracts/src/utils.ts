/**
 * Normalizes university enrollment and roll identifiers while strictly preserving
 * leading zeros, hyphens, slashes, and alphanumeric case/characters.
 */
export function normalizeIdentifier(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  // Remove invisible zero-width chars, keep exact leading zeros and punctuation
  return str.replace(/[\u200B-\u200D\uFEFF]/g, '');
}

/**
 * Neutralizes CSV formula injection (CWE-1236) when exporting administrative
 * reconciliation and generation reports.
 */
export function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Masks an identifier for public QR verification responses (privacy minimization).
 */
export function maskIdentifier(identifier: string): string {
  const clean = identifier.trim();
  if (clean.length <= 4) return '****';
  const visibleEnd = clean.slice(-4);
  const prefix = clean.slice(0, Math.min(3, clean.length - 4));
  const maskedCount = Math.max(2, clean.length - prefix.length - 4);
  return `${prefix}${'*'.repeat(maskedCount)}${visibleEnd}`;
}

/**
 * Produces a deterministic, path-traversal-safe PDF filename for a student.
 */
export function buildAdmitCardFilename(
  enrollmentNumber: string,
  rollNumber?: string | null,
  collisionAlternate = false
): string {
  const sanitizePart = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, '_');
  const enr = sanitizePart(enrollmentNumber);
  if (!enr) {
    throw new Error('Cannot generate deterministic filename without enrollment number');
  }
  if (collisionAlternate && rollNumber) {
    return `${enr}_${sanitizePart(rollNumber)}.pdf`;
  }
  return `${enr}.pdf`;
}
