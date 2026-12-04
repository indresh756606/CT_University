import ExcelJS from 'exceljs';
import { parse as parseCsv } from 'csv-parse/sync';
import {
  normalizeIdentifier,
  sanitizeCsvCell,
  type ImportMode,
} from '@ctu/contracts';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { privateStorage } from './storage.service.js';

export interface ParsedPaperEntry {
  paperCode: string;
  paperTitle: string;
  examDate: string;
  examDay?: string;
  startTime: string;
  endTime: string;
  paperType: 'THEORY' | 'PRACTICAL';
  venueRoom?: string;
}

export interface ParsedStudentRow {
  rowNumber: number;
  enrollmentNumber: string;
  rollNumber?: string;
  fullName: string;
  fatherName?: string;
  motherName?: string;
  dob?: string;
  schoolCodeOrName: string;
  departmentCodeOrName?: string;
  programmeCodeOrName: string;
  batchName?: string;
  semesterLabel: string;
  eligibilityStatus: string;
  eligibilityReasonCode?: string;
  verificationContact?: string;
  papers: ParsedPaperEntry[];
  raw: Record<string, string>;
}

/**
 * Safely extracts exact string representation from ExcelJS cells without
 * converting leading-zero enrollment/roll numbers to floating-point numbers.
 */
function extractCellString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((r) => r.text).join('').trim();
    }
    if ('result' in value && value.result !== undefined) {
      return extractCellString(value.result as ExcelJS.CellValue);
    }
  }
  return String(value).trim();
}

export function validateUploadSignature(
  filename: string,
  buffer: Buffer
): 'XLSX' | 'CSV' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    // ZIP PK header (0x50 0x4B)
    if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new Error('Corrupt or spoofed XLSX file: missing ZIP signature.');
    }
    return 'XLSX';
  }
  if (lower.endsWith('.csv')) {
    // Reject binary null bytes
    if (buffer.subarray(0, 1024).includes(0x00)) {
      throw new Error('Invalid CSV file: binary content detected.');
    }
    return 'CSV';
  }
  throw new Error('Unsupported file format. Only .xlsx and .csv files are accepted.');
}

export async function inspectSpreadsheet(
  format: 'XLSX' | 'CSV',
  buffer: Buffer,
  requestedSheet?: string
): Promise<{
  sheets: string[];
  selectedSheet: string;
  headers: string[];
  rows: Array<{ rowNumber: number; data: Record<string, string> }>;
}> {
  if (format === 'CSV') {
    const records = parseCsv(buffer.toString('utf8'), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as Array<Record<string, unknown>>;

    if (env.maxImportRows > 0 && records.length > env.maxImportRows) {
      throw new Error(`CSV exceeds maximum row limit of ${env.maxImportRows}.`);
    }

    const headers = records[0] ? Object.keys(records[0]) : [];
    const rows = records.map((rec, idx) => {
      const data: Record<string, string> = {};
      for (const h of headers) {
        data[h] = rec[h] === undefined || rec[h] === null ? '' : String(rec[h]).trim();
      }
      return { rowNumber: idx + 2, data };
    });

    return {
      sheets: ['CSV_DATA'],
      selectedSheet: 'CSV_DATA',
      headers,
      rows,
    };
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  if (workbook.worksheets.length === 0) {
    throw new Error('Workbook contains no worksheets.');
  }
  if (env.maxImportSheets > 0 && workbook.worksheets.length > env.maxImportSheets) {
    throw new Error(
      `Workbook exceeds maximum worksheet limit (${env.maxImportSheets}).`
    );
  }

  const sheets = workbook.worksheets.map((ws) => ws.name);
  const targetName =
    requestedSheet && sheets.includes(requestedSheet) ? requestedSheet : sheets[0]!;
  const sheet = workbook.getWorksheet(targetName);
  if (!sheet) {
    throw new Error(`Worksheet "${targetName}" not found.`);
  }

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const val = extractCellString(cell.value);
    if (val) headers[colNumber - 1] = val;
  });

  const cleanHeaders = headers.map((h, i) => h || `COLUMN_${i + 1}`);
  const rows: Array<{ rowNumber: number; data: Record<string, string> }> = [];

  // Iterate only populated rows so trailing formatted blank rows in Excel never cause false limits or slowdowns
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber <= 1) return;
    const data: Record<string, string> = {};
    let hasAnyValue = false;
    for (let c = 0; c < cleanHeaders.length; c++) {
      const cell = row.getCell(c + 1);
      const val = extractCellString(cell.value);
      if (val !== '') hasAnyValue = true;
      data[cleanHeaders[c]!] = val;
    }
    if (hasAnyValue) {
      if (env.maxImportRows > 0 && rows.length >= env.maxImportRows) {
        throw new Error(
          `Worksheet "${targetName}" exceeds maximum row limit (${env.maxImportRows}).`
        );
      }
      rows.push({ rowNumber, data });
    }
  });

  return {
    sheets,
    selectedSheet: targetName,
    headers: cleanHeaders,
    rows,
  };
}

export function suggestFieldMapping(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  const match = (candidates: string[]) =>
    headers.find((h) => candidates.includes(h.trim().toUpperCase())) ?? '';

  map.enrollmentNumber = match([
    'ENROLL_NO',
    'ENROLLMENT_NO',
    'ENROLLMENT_NUMBER',
    'ENROLMENT_NO',
    'REG_NO',
  ]);
  map.rollNumber = match(['UNI_ROLL', 'ROLL_NO', 'ROLL_NUMBER', 'UNIVERSITY_ROLL']);
  map.studentName = match(['STUDENT_NAME', 'NAME', 'FULL_NAME', 'CANDIDATE_NAME']);
  map.fatherName = match(['FATHER_NAME', 'FATHERS_NAME', 'GUARDIAN_NAME']);
  map.motherName = match(['MOTHER_NAME', 'MOTHERS_NAME']);
  map.dob = match(['DOB', 'DATE_OF_BIRTH', 'BIRTH_DATE']);
  map.school = match(['SCHOOL', 'SCHOOL_CODE', 'SCHOOL_NAME']);
  map.department = match(['DEPARTMENT', 'DEPT', 'DEPT_CODE']);
  map.programme = match(['PROG_CODE', 'PROGRAMME', 'PROGRAM_CODE', 'COURSE']);
  map.batch = match(['BATCH', 'ADMISSION_YEAR', 'COHORT']);
  map.semester = match(['SEMESTER', 'SEM', 'SEMESTER_YEAR']);
  map.eligibilityStatus = match(['ELIGIBILITY', 'ELIGIBILITY_STATUS', 'NO_DUES_STATUS']);
  map.verificationContact = match(['MOBILE', 'PHONE', 'EMAIL', 'CONTACT']);

  return map;
}

function parseRepeatingPapers(raw: Record<string, string>): ParsedPaperEntry[] {
  const papers: ParsedPaperEntry[] = [];
  for (let i = 1; i <= 12; i++) {
    const code =
      raw[`PAPER_${i}_CODE`] ??
      raw[`SUB_${i}_CODE`] ??
      raw[`PAPER_${i}`] ??
      '';
    const title =
      raw[`PAPER_${i}_TITLE`] ??
      raw[`SUB_${i}_TITLE`] ??
      raw[`PAPER_${i}_NAME`] ??
      '';
    const examDate = raw[`PAPER_${i}_DATE`] ?? raw[`SUB_${i}_DATE`] ?? '';
    const startTime =
      raw[`PAPER_${i}_START`] ?? raw[`PAPER_${i}_TIME_START`] ?? '10:00';
    const endTime =
      raw[`PAPER_${i}_END`] ?? raw[`PAPER_${i}_TIME_END`] ?? '13:00';
    const typeRaw = (raw[`PAPER_${i}_TYPE`] ?? 'THEORY').toUpperCase();
    const venueRoom = raw[`PAPER_${i}_ROOM`] ?? raw[`PAPER_${i}_VENUE`] ?? '';

    if (!code && !title && !examDate) continue;

    papers.push({
      paperCode: code.trim(),
      paperTitle: title.trim(),
      examDate: examDate.trim(),
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      paperType: typeRaw === 'PRACTICAL' ? 'PRACTICAL' : 'THEORY',
      venueRoom: venueRoom.trim() || undefined,
    });
  }
  return papers;
}

function isValidIsoDate(val: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
}

export async function runImportDryRun(params: {
  batchId: string;
  selectedSheet: string;
  fieldMapping: Record<string, string>;
  mode: ImportMode;
  sessionId?: string | null;
}) {
  const batch = await prisma.importBatch.findUnique({
    where: { id: params.batchId },
  });
  if (!batch) throw new Error('Import batch not found');

  const buffer = await privateStorage.getObject(batch.storageKey);
  const inspected = await inspectSpreadsheet(
    batch.fileFormat as 'XLSX' | 'CSV',
    buffer,
    params.selectedSheet
  );

  const schools = await prisma.academicSchool.findMany();
  const programmes = await prisma.programme.findMany();
  const departments = await prisma.department.findMany();
  const existingStudents = await prisma.student.findMany({
    select: {
      id: true,
      enrollmentNumber: true,
      rollNumber: true,
      fullName: true,
      programmeId: true,
      schoolId: true,
      semesterLabel: true,
    },
  });

  const existingByEnrollment = new Map(
    existingStudents.map((s) => [s.enrollmentNumber, s])
  );

  const issues: Array<{
    rowNumber: number;
    enrollmentNo: string | null;
    studentName: string | null;
    severity: 'QUARANTINED' | 'FLAGGED' | 'WARNING';
    ruleCode: string;
    message: string;
    rawRowJson: string;
  }> = [];

  const parsedRows: ParsedStudentRow[] = [];
  const seenEnrollments = new Map<string, number>();

  let newStudentsCount = 0;
  let existingUpdatesCount = 0;
  let quarantinedCount = 0;
  let flaggedCount = 0;
  let totalPapersCount = 0;

  const getField = (raw: Record<string, string>, canonical: string): string => {
    const col = params.fieldMapping[canonical];
    if (!col) return '';
    return (raw[col] ?? '').trim();
  };

  for (const row of inspected.rows) {
    const raw = row.data;
    const enrollmentNumber = normalizeIdentifier(getField(raw, 'enrollmentNumber'));
    const rollNumber = normalizeIdentifier(getField(raw, 'rollNumber')) || undefined;
    const fullName = getField(raw, 'studentName');
    const schoolRaw = getField(raw, 'school');
    const deptRaw = getField(raw, 'department');
    const progRaw = getField(raw, 'programme');
    const semesterLabel = getField(raw, 'semester') || 'Sem 1';
    const eligibilityRaw = (getField(raw, 'eligibilityStatus') || 'ELIGIBLE').toUpperCase();
    const papers = parseRepeatingPapers(raw);

    let isQuarantined = false;

    if (!enrollmentNumber) {
      isQuarantined = true;
      issues.push({
        rowNumber: row.rowNumber,
        enrollmentNo: null,
        studentName: fullName || null,
        severity: 'QUARANTINED',
        ruleCode: 'MISSING_ENROLLMENT',
        message: 'Missing Enrollment Number — row quarantined.',
        rawRowJson: JSON.stringify(raw),
      });
    } else {
      const prevRow = seenEnrollments.get(enrollmentNumber);
      if (prevRow !== undefined) {
        isQuarantined = true;
        issues.push({
          rowNumber: row.rowNumber,
          enrollmentNo: enrollmentNumber,
          studentName: fullName || null,
          severity: 'QUARANTINED',
          ruleCode: 'DUPLICATE_ENROLLMENT_IN_FILE',
          message: `Duplicate enrollment number in same worksheet (Row ${prevRow})`,
          rawRowJson: JSON.stringify(raw),
        });
      } else {
        seenEnrollments.set(enrollmentNumber, row.rowNumber);
      }
    }

    if (!fullName) {
      isQuarantined = true;
      issues.push({
        rowNumber: row.rowNumber,
        enrollmentNo: enrollmentNumber || null,
        studentName: null,
        severity: 'QUARANTINED',
        ruleCode: 'MISSING_STUDENT_NAME',
        message: 'Missing Student Name — row quarantined.',
        rawRowJson: JSON.stringify(raw),
      });
    }

    const matchedSchool = schools.find(
      (s) =>
        s.code.toLowerCase() === schoolRaw.toLowerCase() ||
        s.name.toLowerCase() === schoolRaw.toLowerCase()
    );
    const matchedProg = programmes.find(
      (p) =>
        p.code.toLowerCase() === progRaw.toLowerCase() ||
        p.name.toLowerCase() === progRaw.toLowerCase()
    );

    if (!matchedSchool && schoolRaw) {
      flaggedCount++;
      isQuarantined = true;
      issues.push({
        rowNumber: row.rowNumber,
        enrollmentNo: enrollmentNumber || null,
        studentName: fullName || null,
        severity: 'QUARANTINED',
        ruleCode: 'UNKNOWN_SCHOOL',
        message: `Unknown CTU School "${schoolRaw}" — auto-creation prohibited without authorization.`,
        rawRowJson: JSON.stringify(raw),
      });
    }

    if (!matchedProg) {
      flaggedCount++;
      isQuarantined = true;
      issues.push({
        rowNumber: row.rowNumber,
        enrollmentNo: enrollmentNumber || null,
        studentName: fullName || null,
        severity: 'FLAGGED',
        ruleCode: 'UNKNOWN_PROGRAMME',
        message: `Unknown programme code "${progRaw || 'EMPTY'}" — requires mapping`,
        rawRowJson: JSON.stringify(raw),
      });
    }

    if (papers.length === 0) {
      flaggedCount++;
      issues.push({
        rowNumber: row.rowNumber,
        enrollmentNo: enrollmentNumber || null,
        studentName: fullName || null,
        severity: 'FLAGGED',
        ruleCode: 'ZERO_PAPERS',
        message: 'Student has 0 registered paper entries for session',
        rawRowJson: JSON.stringify(raw),
      });
    } else {
      const seenCodes = new Set<string>();
      for (const p of papers) {
        if (!p.paperCode || !p.paperTitle) {
          flaggedCount++;
          issues.push({
            rowNumber: row.rowNumber,
            enrollmentNo: enrollmentNumber || null,
            studentName: fullName || null,
            severity: 'FLAGGED',
            ruleCode: 'INCOMPLETE_PAPER_ENTRY',
            message: `Incomplete paper entry (${p.paperCode || 'NO_CODE'})`,
            rawRowJson: JSON.stringify(raw),
          });
        }
        if (p.examDate && !isValidIsoDate(p.examDate)) {
          flaggedCount++;
          issues.push({
            rowNumber: row.rowNumber,
            enrollmentNo: enrollmentNumber || null,
            studentName: fullName || null,
            severity: 'FLAGGED',
            ruleCode: 'INVALID_PAPER_DATE',
            message: `Invalid date format "${p.examDate}" for paper ${p.paperCode} (expected YYYY-MM-DD)`,
            rawRowJson: JSON.stringify(raw),
          });
        }
        if (p.paperCode && seenCodes.has(p.paperCode.toUpperCase())) {
          flaggedCount++;
          issues.push({
            rowNumber: row.rowNumber,
            enrollmentNo: enrollmentNumber || null,
            studentName: fullName || null,
            severity: 'FLAGGED',
            ruleCode: 'DUPLICATE_PAPER_CODE',
            message: `Duplicate paper code "${p.paperCode}" in student row`,
            rawRowJson: JSON.stringify(raw),
          });
        }
        seenCodes.add(p.paperCode.toUpperCase());
      }
    }

    if (isQuarantined) {
      quarantinedCount++;
      continue;
    }

    const existing = existingByEnrollment.get(enrollmentNumber);
    if (existing) {
      existingUpdatesCount++;
    } else {
      newStudentsCount++;
    }
    totalPapersCount += papers.length;

    const deptMatch = departments.find(
      (d) =>
        d.code.toLowerCase() === deptRaw.toLowerCase() ||
        d.name.toLowerCase() === deptRaw.toLowerCase()
    );

    parsedRows.push({
      rowNumber: row.rowNumber,
      enrollmentNumber,
      rollNumber,
      fullName,
      fatherName: getField(raw, 'fatherName') || undefined,
      motherName: getField(raw, 'motherName') || undefined,
      dob: getField(raw, 'dob') || undefined,
      schoolCodeOrName: matchedSchool?.id ?? matchedProg!.schoolId,
      departmentCodeOrName: deptMatch?.id ?? matchedProg?.departmentId ?? undefined,
      programmeCodeOrName: matchedProg!.id,
      batchName: getField(raw, 'batch') || undefined,
      semesterLabel,
      eligibilityStatus: ['ELIGIBLE', 'INELIGIBLE', 'PENDING', 'OVERRIDDEN'].includes(
        eligibilityRaw
      )
        ? eligibilityRaw
        : 'PENDING',
      verificationContact: getField(raw, 'verificationContact') || undefined,
      papers,
      raw,
    });
  }

  const summary = {
    rowsDetected: inspected.rows.length,
    newValidRows: newStudentsCount,
    proposedUpdates: existingUpdatesCount,
    quarantinedErrors: quarantinedCount,
    flaggedWarnings: flaggedCount,
    paperEntries: totalPapersCount,
    validTotal: parsedRows.length,
  };

  await prisma.$transaction(async (tx) => {
    await tx.importRowIssue.deleteMany({ where: { batchId: batch.id } });
    if (issues.length > 0) {
      await tx.importRowIssue.createMany({
        data: issues.map((i) => ({ ...i, batchId: batch.id })),
      });
    }
    await tx.importBatch.update({
      where: { id: batch.id },
      data: {
        selectedSheet: inspected.selectedSheet,
        headersJson: JSON.stringify(inspected.headers),
        fieldMappingJson: JSON.stringify(params.fieldMapping),
        mode: params.mode,
        sessionId: params.sessionId ?? batch.sessionId,
        status: 'PREVIEWED',
        summaryJson: JSON.stringify(summary),
        previewRowsJson: JSON.stringify(parsedRows.slice(0, 50)),
      },
    });
  });

  return { summary, issues, sampleRows: parsedRows.slice(0, 20), parsedRows };
}

export async function commitImportBatch(params: {
  batchId: string;
  sessionId?: string | null;
  actorId: string;
}) {
  const batch = await prisma.importBatch.findUnique({
    where: { id: params.batchId },
  });
  if (!batch) throw new Error('Import batch not found');
  if (batch.status === 'COMMITTED') {
    throw new Error('This import batch has already been committed.');
  }
  if (batch.mode === 'DRY_RUN') {
    throw new Error('Dry-run mode cannot be committed. Select Create, Update, or Upsert mode.');
  }

  const fieldMapping = batch.fieldMappingJson
    ? (JSON.parse(batch.fieldMappingJson) as Record<string, string>)
    : {};
  const targetSessionId = params.sessionId ?? batch.sessionId;

  const dryRun = await runImportDryRun({
    batchId: batch.id,
    selectedSheet: batch.selectedSheet ?? 'CSV_DATA',
    fieldMapping,
    mode: batch.mode as ImportMode,
    sessionId: targetSessionId,
  });

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let papersWritten = 0;

  await prisma.$transaction(async (tx) => {
    for (const row of dryRun.parsedRows) {
      const existing = await tx.student.findUnique({
        where: { enrollmentNumber: row.enrollmentNumber },
      });

      let studentId: string;

      if (!existing) {
        if (batch.mode === 'UPDATE_EXISTING') {
          skipped++;
          continue;
        }
        const createdStudent = await tx.student.create({
          data: {
            enrollmentNumber: row.enrollmentNumber,
            rollNumber: row.rollNumber ?? null,
            fullName: row.fullName,
            fatherName: row.fatherName ?? null,
            motherName: row.motherName ?? null,
            dob: row.dob ?? null,
            verificationContact: row.verificationContact ?? null,
            schoolId: row.schoolCodeOrName,
            departmentId: row.departmentCodeOrName ?? null,
            programmeId: row.programmeCodeOrName,
            semesterLabel: row.semesterLabel,
            sourceImportBatchId: batch.id,
          },
        });
        studentId = createdStudent.id;
        created++;
      } else {
        if (batch.mode === 'CREATE_NEW') {
          skipped++;
          continue;
        }
        await tx.student.update({
          where: { id: existing.id },
          data: {
            rollNumber: row.rollNumber ?? existing.rollNumber,
            fullName: row.fullName,
            fatherName: row.fatherName ?? existing.fatherName,
            motherName: row.motherName ?? existing.motherName,
            dob: row.dob ?? existing.dob,
            schoolId: row.schoolCodeOrName,
            departmentId: row.departmentCodeOrName ?? existing.departmentId,
            programmeId: row.programmeCodeOrName,
            semesterLabel: row.semesterLabel,
            version: { increment: 1 },
            sourceImportBatchId: batch.id,
          },
        });
        studentId = existing.id;
        updated++;
      }

      if (targetSessionId) {
        const reg = await tx.studentExamRegistration.upsert({
          where: {
            studentId_sessionId: {
              studentId,
              sessionId: targetSessionId,
            },
          },
          create: {
            studentId,
            sessionId: targetSessionId,
            rollNumber: row.rollNumber ?? null,
            semesterLabel: row.semesterLabel,
            eligibilityStatus: row.eligibilityStatus,
            eligibilitySource: 'IMPORT',
          },
          update: {
            rollNumber: row.rollNumber ?? undefined,
            semesterLabel: row.semesterLabel,
            eligibilityStatus: row.eligibilityStatus,
            eligibilitySource: 'IMPORT',
            version: { increment: 1 },
          },
        });

        if (row.papers.length > 0) {
          await tx.studentPaperRegistration.deleteMany({
            where: { registrationId: reg.id },
          });
          await tx.studentPaperRegistration.createMany({
            data: row.papers.map((p) => ({
              registrationId: reg.id,
              paperCode: p.paperCode || 'UNKNOWN',
              paperTitle: p.paperTitle || 'Untitled Paper',
              examDate: p.examDate || 'TBD',
              startTime: p.startTime || '10:00',
              endTime: p.endTime || '13:00',
              paperType: p.paperType,
              venueRoom: p.venueRoom ?? null,
              sourceRawJson: JSON.stringify(row.raw),
            })),
          });
          papersWritten += row.papers.length;
        }
      }
    }

    if (targetSessionId) {
      await tx.examinationSession.update({
        where: { id: targetSessionId },
        data: {
          status:
            dryRun.summary.quarantinedErrors > 0 || dryRun.summary.flaggedWarnings > 0
              ? 'VALIDATION_REQUIRED'
              : 'DATA_IMPORTED',
          version: { increment: 1 },
        },
      });
    }

    await tx.importBatch.update({
      where: { id: batch.id },
      data: {
        status: 'COMMITTED',
        committedById: params.actorId,
        committedAt: new Date(),
        summaryJson: JSON.stringify({
          ...dryRun.summary,
          created,
          updated,
          skipped,
          papersWritten,
        }),
      },
    });
  });

  return { created, updated, skipped, papersWritten, summary: dryRun.summary };
}

export async function buildImportErrorReportCsv(batchId: string): Promise<string> {
  const issues = await prisma.importRowIssue.findMany({
    where: { batchId },
    orderBy: { rowNumber: 'asc' },
  });

  const header = [
    'Row Number',
    'Enrollment Number',
    'Student Name',
    'Severity',
    'Rule Code',
    'Message',
  ].join(',');

  const lines = issues.map((i) =>
    [
      sanitizeCsvCell(i.rowNumber),
      sanitizeCsvCell(i.enrollmentNo ?? ''),
      sanitizeCsvCell(i.studentName ?? ''),
      sanitizeCsvCell(i.severity),
      sanitizeCsvCell(i.ruleCode),
      sanitizeCsvCell(i.message),
    ].join(',')
  );

  return [header, ...lines].join('\r\n');
}
