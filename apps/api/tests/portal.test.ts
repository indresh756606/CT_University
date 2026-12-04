import { describe, expect, it } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { createApp } from '../src/app.js';
import { detectRegistrationConflicts } from '../src/services/timetable.service.js';
import { prisma } from '../src/db/prisma.js';

const app = createApp();

async function loginAs(email: string, password = 'CtuDemo@2026!') {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

describe('CTU Admit Card Portal Integration & Acceptance Tests', () => {
  it('AT-01: denies unauthenticated access to admin routes', async () => {
    const res = await request(app).get('/api/v1/dashboard');
    expect(res.status).toBe(401);
  });

  it('AT-02: enforces school coordinator scope and denies university-wide publication', async () => {
    const coord = await loginAs('coord.cse@ctu-demo.local');

    // Coordinator sees only CSE students
    const listRes = await coord.get('/api/v1/students');
    expect(listRes.status).toBe(200);
    expect(listRes.body.students.length).toBeGreaterThan(0);
    for (const st of listRes.body.students) {
      expect(st.school.code).toBe('CSE');
    }

    // Coordinator cannot view a School of Law student directly
    const lawStudent = await prisma.student.findUnique({
      where: { enrollmentNumber: 'CTU202600125' },
    });
    expect(lawStudent).toBeTruthy();
    const deniedRes = await coord.get(`/api/v1/students/${lawStudent!.id}`);
    expect(deniedRes.status).toBe(403);

    // Coordinator cannot publish admit cards
    const pubRes = await coord
      .post('/api/v1/admit-cards/publish-session')
      .send({ sessionId: '00000000-0000-0000-0000-000000000000' });
    expect(pubRes.status).toBe(403);
  });

  it('AT-03/05/06/07: imports multi-sheet XLSX, preserves leading zeros, flags duplicates, and sanitizes CSV export', async () => {
    const coe = await loginAs('coe@ctu-demo.local');

    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('Summary_Notes').addRow(['Ignore this sheet']);
    const sheet = wb.addWorksheet('Eligible_Students');
    sheet.addRow([
      'ENROLL_NO',
      'UNI_ROLL',
      'STUDENT_NAME',
      'SCHOOL',
      'PROG_CODE',
      'SEMESTER',
      'ELIGIBILITY',
      'DOB',
      'PAPER_1_CODE',
      'PAPER_1_TITLE',
      'PAPER_1_DATE',
      'PAPER_1_START',
      'PAPER_1_END',
    ]);
    // Leading-zero alphanumeric preservation
    sheet.addRow([
      '00990123',
      '0088123',
      'Test Student Zero',
      'CSE',
      'BTECH-CSE',
      'Sem 5',
      'ELIGIBLE',
      '2005-05-05',
      'CS-599',
      'Algorithms Test',
      '2026-12-28',
      '10:00',
      '13:00',
    ]);
    // Duplicate enrollment in same sheet
    sheet.addRow([
      '00990123',
      '0088123',
      'Duplicate Row',
      'CSE',
      'BTECH-CSE',
      'Sem 5',
      'ELIGIBLE',
      '2005-05-05',
      'CS-599',
      'Algorithms Test',
      '2026-12-28',
      '10:00',
      '13:00',
    ]);
    // Formula injection payload in name + unknown programme
    sheet.addRow([
      'CTU202699999',
      '2699999',
      '=CMD("calc")',
      'CSE',
      'UNKNOWN-PROG',
      'Sem 1',
      'ELIGIBLE',
      '2005-01-01',
      '',
      '',
      '',
      '',
      '',
    ]);

    const xlsxBuffer = Buffer.from(await wb.xlsx.writeBuffer());
    const uploadRes = await coe
      .post('/api/v1/imports/upload')
      .attach('file', xlsxBuffer, 'test_workbook.xlsx');

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.sheets).toEqual(['Summary_Notes', 'Eligible_Students']);

    // Switch sheet to Eligible_Students
    const inspectRes = await coe
      .post(`/api/v1/imports/${uploadRes.body.batch.id}/inspect-sheet`)
      .send({ sheetName: 'Eligible_Students' });
    expect(inspectRes.status).toBe(200);
    expect(inspectRes.body.suggestedMapping.enrollmentNumber).toBe('ENROLL_NO');

    // Dry-run preview
    const previewRes = await coe
      .post(`/api/v1/imports/${uploadRes.body.batch.id}/preview`)
      .send({
        selectedSheet: 'Eligible_Students',
        fieldMapping: inspectRes.body.suggestedMapping,
        mode: 'UPSERT_WITH_REVIEW',
      });
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.summary.rowsDetected).toBe(3);
    expect(previewRes.body.summary.quarantinedErrors).toBe(2);
    expect(previewRes.body.sampleRows[0].enrollmentNumber).toBe('00990123');

    // Download CSV report and verify formula injection protection
    const reportRes = await coe.get(`/api/v1/imports/${uploadRes.body.batch.id}/report`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.text).toContain("'=CMD");
  });

  it('AT-08/09/24/25/28/30: enforces public verification, downloads valid A4 PDF, and invalidates revoked QR', async () => {
    const sessionsRes = await request(app).get('/api/v1/public/sessions');
    expect(sessionsRes.status).toBe(200);
    const endTerm = sessionsRes.body.sessions.find(
      (s: { code: string }) => s.code === 'CTU-ET-2026-12'
    );
    expect(endTerm).toBeTruthy();

    // Non-enumerating lookup
    const lookupRes = await request(app)
      .post('/api/v1/public/admit-card/lookup')
      .send({ sessionId: endTerm.id, identifier: 'UNKNOWN_GUESS_999' });
    expect(lookupRes.status).toBe(200);
    expect(lookupRes.body.verificationRequired).toBe(true);

    // Wrong DOB fails generically
    const badVerify = await request(app)
      .post('/api/v1/public/admit-card/verify')
      .send({
        sessionId: endTerm.id,
        identifier: '00260412',
        verificationValue: '1999-01-01',
      });
    expect(badVerify.status).toBe(401);

    // Valid leading-zero student verification succeeds
    const goodVerify = await request(app)
      .post('/api/v1/public/admit-card/verify')
      .send({
        sessionId: endTerm.id,
        identifier: '00260412',
        verificationValue: '2004-09-21',
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.cardAvailable).toBe(true);
    expect(goodVerify.body.student.enrollmentNumber).toBe('00260412');

    // Download binary PDF
    const pdfRes = await request(app)
      .get(`/api/v1/public/admit-card/${goodVerify.body.accessToken}/download`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['content-disposition']).toContain('00260412.pdf');
    expect((pdfRes.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // QR verification returns minimal fields without phone/DOB
    const card = await prisma.admitCard.findFirst({
      where: {
        student: { enrollmentNumber: '00260412' },
        status: 'PUBLISHED',
      },
    });
    expect(card).toBeTruthy();
    const qrRes = await request(app).get(`/api/v1/public/verify-qr/${card!.qrToken}`);
    expect(qrRes.status).toBe(200);
    expect(qrRes.body.valid).toBe(true);
    expect(qrRes.body.maskedEnrollmentNumber).toBe('002**0412');
    expect(qrRes.body.dob).toBeUndefined();

    // Revoke and verify QR immediately reports invalid
    const coe = await loginAs('coe@ctu-demo.local');
    const revRes = await coe
      .post(`/api/v1/admit-cards/${card!.id}/revoke`)
      .send({ action: 'REVOKE', reason: 'Integration test revocation check' });
    expect(revRes.status).toBe(200);

    const qrAfterRevoke = await request(app).get(
      `/api/v1/public/verify-qr/${card!.qrToken}`
    );
    expect(qrAfterRevoke.status).toBe(200);
    expect(qrAfterRevoke.body.valid).toBe(false);
    expect(qrAfterRevoke.body.status).toBe('REVOKED');

    // Re-publish so demo seed remains usable
    await coe.post(`/api/v1/admit-cards/${card!.id}/publish`).send({});
  });

  it('AT-14: detects overlapping timetable slots and duplicate paper codes', () => {
    const conflicts = detectRegistrationConflicts([
      {
        studentId: 's1',
        enrollmentNumber: 'CTU202600123',
        studentName: 'Demo',
        papers: [
          {
            paperCode: 'CS-101',
            paperTitle: 'Maths',
            examDate: '2026-12-20',
            startTime: '10:00',
            endTime: '13:00',
          },
          {
            paperCode: 'CS-102',
            paperTitle: 'Physics',
            examDate: '2026-12-20',
            startTime: '12:00',
            endTime: '15:00',
          },
          {
            paperCode: 'CS-101',
            paperTitle: 'Maths Duplicate',
            examDate: '2026-12-22',
            startTime: '10:00',
            endTime: '13:00',
          },
        ],
      },
    ]);

    expect(conflicts.some((c) => c.type === 'OVERLAPPING_SLOT')).toBe(true);
    expect(conflicts.some((c) => c.type === 'DUPLICATE_PAPER_CODE')).toBe(true);
  });

  it('AT-19/20/21: bulk generation handles partial failures and exports ZIP with report', async () => {
    const coe = await loginAs('coe@ctu-demo.local');
    const session = await prisma.examinationSession.findUnique({
      where: { code: 'CTU-ET-2026-12' },
    });
    expect(session).toBeTruthy();

    const jobRes = await coe.post('/api/v1/generation-jobs').send({
      sessionId: session!.id,
      onlyMissing: false,
      idempotencyKey: `test-bulk-${Date.now()}`,
    });
    expect(jobRes.status).toBe(202);

    // Poll until background job finishes
    let status = jobRes.body.job.status;
    let detailBody: {
      job: {
        status: string;
        successCount: number;
        blockedCount: number;
        totalItems: number;
      };
    } | null = null;

    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const d = await coe.get(`/api/v1/generation-jobs/${jobRes.body.job.id}`);
      detailBody = d.body;
      status = d.body.job.status;
      if (!['QUEUED', 'PROCESSING'].includes(status)) break;
    }

    // End Term has 2 eligible students with photos + 1 ineligible student without photo => PARTIALLY_COMPLETED
    expect(detailBody?.job.status).toBe('PARTIALLY_COMPLETED');
    expect(detailBody?.job.successCount).toBe(2);
    expect(detailBody?.job.blockedCount).toBe(1);

    // ZIP export works
    const zipRes = await coe
      .get(`/api/v1/generation-jobs/${jobRes.body.job.id}/export`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(zipRes.status).toBe(200);
    expect(zipRes.headers['content-type']).toContain('application/zip');
    expect((zipRes.body as Buffer).subarray(0, 2).toString('ascii')).toBe('PK');
  });
});
