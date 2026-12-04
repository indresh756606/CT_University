import { prisma } from '../db/prisma.js';

export interface TimetableConflict {
  type:
    | 'OVERLAPPING_SLOT'
    | 'DUPLICATE_PAPER_CODE'
    | 'MISSING_DATETIME'
    | 'MISSING_TITLE'
    | 'ZERO_PAPERS';
  severity: 'ERROR' | 'WARNING';
  studentId: string;
  enrollmentNumber: string;
  studentName: string;
  paperCode?: string;
  message: string;
}

function parseMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/**
 * Pure conflict analyzer for a set of student paper registrations (unit-testable).
 */
export function detectRegistrationConflicts(
  registrations: Array<{
    studentId: string;
    enrollmentNumber: string;
    studentName: string;
    papers: Array<{
      paperCode: string;
      paperTitle: string;
      examDate: string;
      startTime: string;
      endTime: string;
    }>;
  }>
): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];

  for (const reg of registrations) {
    if (reg.papers.length === 0) {
      conflicts.push({
        type: 'ZERO_PAPERS',
        severity: 'WARNING',
        studentId: reg.studentId,
        enrollmentNumber: reg.enrollmentNumber,
        studentName: reg.studentName,
        message: 'Student is registered for session but has 0 paper entries.',
      });
      continue;
    }

    const seenCodes = new Set<string>();
    const datedSlots: Array<{
      paperCode: string;
      examDate: string;
      startMin: number;
      endMin: number;
    }> = [];

    for (const paper of reg.papers) {
      const code = paper.paperCode.trim().toUpperCase();
      if (!paper.paperTitle.trim()) {
        conflicts.push({
          type: 'MISSING_TITLE',
          severity: 'ERROR',
          studentId: reg.studentId,
          enrollmentNumber: reg.enrollmentNumber,
          studentName: reg.studentName,
          paperCode: code,
          message: `Paper ${code} is missing subject/paper title.`,
        });
      }

      if (seenCodes.has(code)) {
        conflicts.push({
          type: 'DUPLICATE_PAPER_CODE',
          severity: 'ERROR',
          studentId: reg.studentId,
          enrollmentNumber: reg.enrollmentNumber,
          studentName: reg.studentName,
          paperCode: code,
          message: `Duplicate paper code ${code} for student in same session.`,
        });
      }
      seenCodes.add(code);

      const startMin = parseMinutes(paper.startTime);
      const endMin = parseMinutes(paper.endTime);
      if (!paper.examDate.trim() || startMin === null || endMin === null || endMin <= startMin) {
        conflicts.push({
          type: 'MISSING_DATETIME',
          severity: 'ERROR',
          studentId: reg.studentId,
          enrollmentNumber: reg.enrollmentNumber,
          studentName: reg.studentName,
          paperCode: code,
          message: `Paper ${code} has invalid or missing exam date/time (${paper.examDate} ${paper.startTime}-${paper.endTime}).`,
        });
        continue;
      }

      for (const prev of datedSlots) {
        if (
          prev.examDate === paper.examDate &&
          Math.max(prev.startMin, startMin) < Math.min(prev.endMin, endMin)
        ) {
          conflicts.push({
            type: 'OVERLAPPING_SLOT',
            severity: 'ERROR',
            studentId: reg.studentId,
            enrollmentNumber: reg.enrollmentNumber,
            studentName: reg.studentName,
            paperCode: code,
            message: `Overlapping exam slot on ${paper.examDate} between ${prev.paperCode} and ${code}.`,
          });
        }
      }

      datedSlots.push({
        paperCode: code,
        examDate: paper.examDate,
        startMin,
        endMin,
      });
    }
  }

  return conflicts;
}

export async function analyzeSessionConflicts(
  sessionId: string,
  schoolId?: string | null
) {
  const regs = await prisma.studentExamRegistration.findMany({
    where: {
      sessionId,
      ...(schoolId ? { student: { schoolId } } : {}),
    },
    include: {
      student: true,
      papers: true,
    },
  });

  const conflicts = detectRegistrationConflicts(
    regs.map((r) => ({
      studentId: r.studentId,
      enrollmentNumber: r.student.enrollmentNumber,
      studentName: r.student.fullName,
      papers: r.papers,
    }))
  );

  return {
    sessionId,
    totalRegistrations: regs.length,
    conflictCount: conflicts.length,
    errorCount: conflicts.filter((c) => c.severity === 'ERROR').length,
    warningCount: conflicts.filter((c) => c.severity === 'WARNING').length,
    conflicts,
  };
}
