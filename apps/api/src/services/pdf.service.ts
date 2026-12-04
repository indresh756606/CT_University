import fs from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { TemplateKey } from '@ctu/contracts';

export interface AdmitCardSnapshot {
  universityName: string;
  universityAddress: string;
  devDisclaimer: string;
  sessionCode: string;
  sessionName: string;
  academicYear: string;
  categoryName: string;
  circularNumber?: string | null;
  student: {
    enrollmentNumber: string;
    rollNumber?: string | null;
    fullName: string;
    fatherName?: string | null;
    motherName?: string | null;
    schoolName: string;
    departmentName?: string | null;
    programmeName: string;
    programmeCode: string;
    semesterLabel: string;
  };
  papers: Array<{
    paperCode: string;
    paperTitle: string;
    examDate: string;
    startTime: string;
    endTime: string;
    paperType: string;
    venueRoom?: string | null;
  }>;
  instructions: Array<{
    title?: string | null;
    body: string;
  }>;
  signatory: {
    name: string;
    designation: string;
  };
  versions: {
    templateKey: TemplateKey;
    templateName: string;
    templateVersion: number;
    sessionVersion: number;
    studentVersion: number;
    timetableVersion: number;
    generatedAt: string;
  };
  qrVerifyUrl?: string;
}

const TEMPLATE_PALETTES: Record<
  TemplateKey,
  { primary: string; secondary: string; border: string; headerBg: string; headerText: string }
> = {
  CTU_CLASSIC_UNIVERSITY: {
    primary: '#781F00',
    secondary: '#1B1C1A',
    border: '#781F00',
    headerBg: '#FBF9F5',
    headerText: '#781F00',
  },
  CTU_MODERN_PROFESSIONAL: {
    primary: '#004172',
    secondary: '#1D4ED8',
    border: '#CBD5E1',
    headerBg: '#004172',
    headerText: '#FFFFFF',
  },
  CTU_PREMIUM_ACADEMIC: {
    primary: '#781F00',
    secondary: '#92400E',
    border: '#B45309',
    headerBg: '#781F00',
    headerText: '#FFFFFF',
  },
  CTU_MINIMAL_PRINT: {
    primary: '#111827',
    secondary: '#374151',
    border: '#111827',
    headerBg: '#FFFFFF',
    headerText: '#111827',
  },
  CTU_DETAILED_EXAM_SCHEDULE: {
    primary: '#1E3A8A',
    secondary: '#0F172A',
    border: '#94A3B8',
    headerBg: '#EFF6FF',
    headerText: '#1E3A8A',
  },
};

async function loadCrestAsset(): Promise<Buffer | null> {
  try {
    const crestPath = path.resolve(
      process.cwd(),
      'assets/ctu-crest-placeholder.png'
    );
    return await fs.readFile(crestPath);
  } catch {
    return null;
  }
}

/**
 * Renders an A4 print-ready PDF (595.28 x 841.89 pt) from a validated server-side
 * snapshot. Never executes untrusted HTML or remote network fetches.
 */
export async function renderAdmitCardPdf(params: {
  snapshot: AdmitCardSnapshot;
  photoBuffer?: Buffer | null;
  signatorySignatureBuffer?: Buffer | null;
}): Promise<Buffer> {
  const { snapshot, photoBuffer, signatorySignatureBuffer } = params;
  const palette =
    TEMPLATE_PALETTES[snapshot.versions.templateKey] ??
    TEMPLATE_PALETTES.CTU_CLASSIC_UNIVERSITY;

  const crestBuffer = await loadCrestAsset();
  const qrBuffer = snapshot.qrVerifyUrl
    ? await QRCode.toBuffer(snapshot.qrVerifyUrl, {
        width: 120,
        margin: 1,
        errorCorrectionLevel: 'M',
      })
    : null;

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 32,
      info: {
        Title: `CTU Admit Card - ${snapshot.student.enrollmentNumber}`,
        Author: 'CT University Examination Department',
        Subject: `${snapshot.sessionName} (${snapshot.sessionCode})`,
        Keywords: `template=${snapshot.versions.templateKey};tv=${snapshot.versions.templateVersion};sv=${snapshot.versions.sessionVersion};ttv=${snapshot.versions.timetableVersion}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width; // 595.28
    const margin = 32;
    const contentWidth = pageWidth - margin * 2;

    // Outer university frame
    doc
      .lineWidth(1.2)
      .strokeColor(palette.border)
      .rect(margin - 6, margin - 6, contentWidth + 12, doc.page.height - margin * 2 + 12)
      .stroke();

    // Header band
    const headerHeight = 76;
    doc
      .fillColor(palette.headerBg)
      .rect(margin, margin, contentWidth, headerHeight)
      .fill();
    doc
      .lineWidth(0.75)
      .strokeColor(palette.border)
      .rect(margin, margin, contentWidth, headerHeight)
      .stroke();

    if (crestBuffer) {
      try {
        doc.image(crestBuffer, margin + 10, margin + 10, { width: 54, height: 54 });
      } catch {
        // Ignore if corrupt placeholder
      }
    }

    doc
      .fillColor(palette.headerText)
      .font('Helvetica-Bold')
      .fontSize(15)
      .text(snapshot.universityName, margin + 74, margin + 12, {
        width: contentWidth - 150,
        align: 'center',
      });

    doc
      .font('Helvetica')
      .fontSize(8.5)
      .text(snapshot.universityAddress, margin + 74, margin + 31, {
        width: contentWidth - 150,
        align: 'center',
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(
        `PROVISIONAL ADMIT CARD — ${snapshot.categoryName.toUpperCase()}`,
        margin + 74,
        margin + 46,
        { width: contentWidth - 150, align: 'center' }
      );

    doc
      .font('Helvetica')
      .fontSize(8)
      .text(
        `${snapshot.sessionName} (${snapshot.sessionCode}) • ${snapshot.academicYear}`,
        margin + 74,
        margin + 60,
        { width: contentWidth - 150, align: 'center' }
      );

    let y = margin + headerHeight + 12;

    // Student Identity + Photo Box
    const photoBoxW = 92;
    const photoBoxH = 110;
    const detailsW = contentWidth - photoBoxW - 14;

    // Photo frame on right
    const photoX = margin + detailsW + 14;
    doc
      .lineWidth(0.8)
      .strokeColor(palette.border)
      .rect(photoX, y, photoBoxW, photoBoxH)
      .stroke();

    if (photoBuffer) {
      try {
        doc.image(photoBuffer, photoX + 2, y + 2, {
          width: photoBoxW - 4,
          height: photoBoxH - 4,
          fit: [photoBoxW - 4, photoBoxH - 4],
          align: 'center',
          valign: 'center',
        });
      } catch {
        doc
          .font('Helvetica')
          .fontSize(7.5)
          .fillColor('#6B7280')
          .text('PHOTO UNAVAILABLE', photoX + 6, y + 48, {
            width: photoBoxW - 12,
            align: 'center',
          });
      }
    } else {
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#6B7280')
        .text('PASSPORT PHOTO', photoX + 6, y + 48, {
          width: photoBoxW - 12,
          align: 'center',
        });
    }

    // Student details grid
    const rows: Array<[string, string]> = [
      ['Enrollment No.', snapshot.student.enrollmentNumber],
      ['University Roll No.', snapshot.student.rollNumber || 'N/A'],
      ['Candidate Name', snapshot.student.fullName],
      ['Father / Guardian', snapshot.student.fatherName || '—'],
      ['School', snapshot.student.schoolName],
      [
        'Programme',
        `${snapshot.student.programmeName} (${snapshot.student.programmeCode})`,
      ],
      ['Semester / Term', snapshot.student.semesterLabel],
    ];

    let detailY = y;
    for (const [label, value] of rows) {
      doc
        .fillColor('#57423C')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(label, margin, detailY, { width: 112 });
      doc
        .fillColor('#1B1C1A')
        .font('Helvetica')
        .fontSize(9)
        .text(`:  ${value}`, margin + 114, detailY, { width: detailsW - 114 });
      detailY += 16;
    }

    y = Math.max(detailY + 8, y + photoBoxH + 12);

    // Examination Schedule Table
    doc
      .fillColor(palette.primary)
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('REGISTERED EXAMINATION SCHEDULE', margin, y);
    y += 16;

    const cols = [
      { label: 'Date', w: 68 },
      { label: 'Time', w: 72 },
      { label: 'Paper Code', w: 72 },
      { label: 'Subject / Paper Title', w: 196 },
      { label: 'Type', w: 54 },
      { label: 'Room/Venue', w: contentWidth - (68 + 72 + 72 + 196 + 54) },
    ];

    // Table header
    doc.fillColor(palette.primary).rect(margin, y, contentWidth, 20).fill();
    let cx = margin + 4;
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
    for (const col of cols) {
      doc.text(col.label, cx, y + 6, { width: col.w - 6 });
      cx += col.w;
    }
    y += 20;

    // Table rows
    if (snapshot.papers.length === 0) {
      doc
        .strokeColor(palette.border)
        .lineWidth(0.5)
        .rect(margin, y, contentWidth, 22)
        .stroke();
      doc
        .fillColor('#57423C')
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .text('No papers registered for this session.', margin + 8, y + 7);
      y += 22;
    } else {
      snapshot.papers.forEach((paper, idx) => {
        const rowH = 22;
        if (idx % 2 === 1) {
          doc.fillColor('#F5F3EF').rect(margin, y, contentWidth, rowH).fill();
        }
        doc
          .strokeColor('#DEC0B7')
          .lineWidth(0.5)
          .rect(margin, y, contentWidth, rowH)
          .stroke();

        const cells = [
          paper.examDate,
          `${paper.startTime}-${paper.endTime}`,
          paper.paperCode,
          paper.paperTitle,
          paper.paperType,
          paper.venueRoom || 'As Notified',
        ];

        let tx = margin + 4;
        doc.fillColor('#1B1C1A').font('Helvetica').fontSize(8);
        cells.forEach((txt, cIdx) => {
          doc.text(txt, tx, y + 6, {
            width: cols[cIdx]!.w - 6,
            ellipsis: true,
            lineBreak: false,
          });
          tx += cols[cIdx]!.w;
        });
        y += rowH;
      });
    }

    y += 18;

    // QR & Signatory Block (below timetable)
    const sigBlockTop = y;

    if (qrBuffer) {
      doc.image(qrBuffer, margin, sigBlockTop, { width: 68, height: 68 });
      doc
        .fillColor('#57423C')
        .font('Helvetica')
        .fontSize(7)
        .text('Scan to verify status', margin, sigBlockTop + 71, {
          width: 72,
          align: 'center',
        });
    }

    const sigX = margin + contentWidth - 190;
    if (signatorySignatureBuffer) {
      try {
        doc.image(signatorySignatureBuffer, sigX + 30, sigBlockTop, {
          width: 120,
          height: 36,
          fit: [120, 36],
        });
      } catch {
        // Ignore invalid signature buffer
      }
    } else {
      doc
        .strokeColor('#8B716A')
        .lineWidth(0.5)
        .moveTo(sigX + 10, sigBlockTop + 34)
        .lineTo(sigX + 180, sigBlockTop + 34)
        .stroke();
    }

    doc
      .fillColor('#1B1C1A')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(snapshot.signatory.name, sigX, sigBlockTop + 40, {
        width: 190,
        align: 'center',
      });
    doc
      .fillColor('#57423C')
      .font('Helvetica')
      .fontSize(8)
      .text(snapshot.signatory.designation, sigX, sigBlockTop + 53, {
        width: 190,
        align: 'center',
      });

    const sigBlockBottom = sigBlockTop + 84;

    // Important Examination Instructions anchored at the bottom of the A4 page
    const instructionLines = snapshot.instructions.slice(0, 8).map(
      (inst, idx) => `${idx + 1}. ${inst.title ? `${inst.title}: ` : ''}${inst.body}`
    );

    doc.font('Helvetica').fontSize(8);
    let instructionsHeight = 18; // heading + top padding
    for (const line of instructionLines) {
      instructionsHeight += doc.heightOfString(line, { width: contentWidth }) + 3;
    }

    const versionFooterY = doc.page.height - margin - 14;
    const instructionsTop = Math.max(
      sigBlockBottom + 14,
      versionFooterY - instructionsHeight - 10
    );

    doc
      .strokeColor('#DEC0B7')
      .lineWidth(0.6)
      .moveTo(margin, instructionsTop - 6)
      .lineTo(margin + contentWidth, instructionsTop - 6)
      .stroke();

    doc
      .fillColor(palette.primary)
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text('IMPORTANT EXAMINATION INSTRUCTIONS', margin, instructionsTop);

    let instY = instructionsTop + 14;
    doc.fillColor('#1B1C1A').font('Helvetica').fontSize(8);
    for (const line of instructionLines) {
      doc.text(line, margin, instY, { width: contentWidth });
      instY = doc.y + 3;
    }

    // Version & Compliance Footer
    doc
      .fillColor('#57423C')
      .font('Helvetica')
      .fontSize(6.8)
      .text(
        `Template: ${snapshot.versions.templateName} v${snapshot.versions.templateVersion} | Session v${snapshot.versions.sessionVersion} | Timetable v${snapshot.versions.timetableVersion} | Issued: ${snapshot.versions.generatedAt} | ${snapshot.devDisclaimer}`,
        margin,
        versionFooterY,
        { width: contentWidth, align: 'center' }
      );

    doc.end();
  });
}
