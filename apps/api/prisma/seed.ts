import sharp from 'sharp';
import { prisma } from '../src/db/prisma.js';
import { hashPassword } from '../src/services/auth.service.js';
import { privateStorage } from '../src/services/storage.service.js';
import { generateSingleAdmitCard } from '../src/services/generation.service.js';

/**
 * Generates a synthetic, clearly non-real placeholder portrait JPEG for demo students.
 */
async function createSyntheticDemoPhotoBuffer(
  initials: string,
  bgHex: string
): Promise<Buffer> {
  const svg = `<svg width="300" height="360" xmlns="http://www.w3.org/2000/svg">
    <rect width="300" height="360" fill="${bgHex}"/>
    <circle cx="150" cy="120" r="54" fill="#E4E2DE"/>
    <path d="M55 320 C55 245, 245 245, 245 320 Z" fill="#E4E2DE"/>
    <text x="150" y="135" font-family="Arial, sans-serif" font-size="38" font-weight="bold" fill="#1B1C1A" text-anchor="middle">${initials}</text>
    <rect x="0" y="328" width="300" height="32" fill="#1B1C1A" fill-opacity="0.75"/>
    <text x="150" y="349" font-family="Arial, sans-serif" font-size="13" fill="#FFFFFF" text-anchor="middle">SYNTHETIC DEMO PHOTO</text>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toBuffer();
}

async function seed() {
  console.log('Seeding CTU Admit Card Portal database with synthetic demo fixtures...');

  // 1. Academic Schools (from PRD §2.2 — configurable reference values)
  const schoolSeeds = [
    { code: 'SOET', name: 'School of Engineering and Technology' },
    { code: 'CSE', name: 'Computer Science and Engineering & Computer Applications' },
    { code: 'CE', name: 'Civil Engineering' },
    { code: 'ME', name: 'Mechanical Engineering' },
    { code: 'AS', name: 'Applied Sciences' },
    { code: 'SOMS', name: 'School of Management Studies' },
    { code: 'SHMAT', name: 'School of Hotel Management, Airlines and Tourism' },
    { code: 'SOL', name: 'School of Law' },
    { code: 'SODI', name: 'School of Design and Innovation' },
    { code: 'SOPS', name: 'School of Pharmaceutical Sciences' },
    { code: 'SOAH', name: 'School of Allied and Healthcare' },
    { code: 'SSLA', name: 'School of Social Sciences and Liberal Arts' },
  ];

  const schools: Record<string, { id: string; code: string; name: string }> = {};
  for (const s of schoolSeeds) {
    schools[s.code] = await prisma.academicSchool.upsert({
      where: { code: s.code },
      update: { name: s.name },
      create: s,
    });
  }

  // Departments & Programmes
  const deptCse = await prisma.department.upsert({
    where: { schoolId_code: { schoolId: schools.CSE!.id, code: 'DEPT-CSE' } },
    update: {},
    create: {
      schoolId: schools.CSE!.id,
      code: 'DEPT-CSE',
      name: 'Department of Computer Science & Engineering',
    },
  });

  const deptLaw = await prisma.department.upsert({
    where: { schoolId_code: { schoolId: schools.SOL!.id, code: 'DEPT-LAW' } },
    update: {},
    create: {
      schoolId: schools.SOL!.id,
      code: 'DEPT-LAW',
      name: 'Department of Legal Studies',
    },
  });

  const deptMgmt = await prisma.department.upsert({
    where: { schoolId_code: { schoolId: schools.SOMS!.id, code: 'DEPT-MGMT' } },
    update: {},
    create: {
      schoolId: schools.SOMS!.id,
      code: 'DEPT-MGMT',
      name: 'Department of Business Management',
    },
  });

  const progBtech = await prisma.programme.upsert({
    where: { code: 'BTECH-CSE' },
    update: {},
    create: {
      schoolId: schools.CSE!.id,
      departmentId: deptCse.id,
      code: 'BTECH-CSE',
      name: 'B.Tech Computer Science & Engineering',
      level: 'UG',
    },
  });

  const progMca = await prisma.programme.upsert({
    where: { code: 'MCA' },
    update: {},
    create: {
      schoolId: schools.CSE!.id,
      departmentId: deptCse.id,
      code: 'MCA',
      name: 'Master of Computer Applications',
      level: 'PG',
    },
  });

  const progBallb = await prisma.programme.upsert({
    where: { code: 'BA-LLB' },
    update: {},
    create: {
      schoolId: schools.SOL!.id,
      departmentId: deptLaw.id,
      code: 'BA-LLB',
      name: 'B.A. LL.B (Hons.)',
      level: 'UG',
    },
  });

  const progBba = await prisma.programme.upsert({
    where: { code: 'BBA' },
    update: {},
    create: {
      schoolId: schools.SOMS!.id,
      departmentId: deptMgmt.id,
      code: 'BBA',
      name: 'Bachelor of Business Administration',
      level: 'UG',
    },
  });

  await prisma.batch.upsert({
    where: { programmeId_name: { programmeId: progBtech.id, name: '2024-2028' } },
    update: {},
    create: { programmeId: progBtech.id, name: '2024-2028', startYear: 2024 },
  });

  // 2. Admin Users (Demo passwords strictly for local dev; change before deployment)
  const adminSuper = await prisma.user.upsert({
    where: { email: 'it.admin@ctu-demo.local' },
    update: {},
    create: {
      email: 'it.admin@ctu-demo.local',
      fullName: 'Er. Harpreet Singh (Demo IT Admin)',
      designation: 'CTU IT Systems Administrator',
      passwordHash: hashPassword('CtuDemo@2026!'),
      roleCode: 'SUPER_ADMIN',
    },
  });

  const adminCoe = await prisma.user.upsert({
    where: { email: 'coe@ctu-demo.local' },
    update: {},
    create: {
      email: 'coe@ctu-demo.local',
      fullName: 'Dr. R. K. Sharma',
      designation: 'Controller of Exams',
      passwordHash: hashPassword('CtuDemo@2026!'),
      roleCode: 'COE_ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'coord.cse@ctu-demo.local' },
    update: {},
    create: {
      email: 'coord.cse@ctu-demo.local',
      fullName: 'Prof. Gurpreet Kaur',
      designation: 'Exam Coordinator (CSE)',
      passwordHash: hashPassword('CtuDemo@2026!'),
      roleCode: 'SCHOOL_COORDINATOR',
      schoolId: schools.CSE!.id,
      departmentId: deptCse.id,
    },
  });

  // 3. Examination Categories
  const categorySeeds = [
    { code: 'END_TERM', name: 'End Term Examination', description: 'Regular semester-end university examination' },
    { code: 'RE_APPEAR', name: 'Re-appear Examination', description: 'Backlog / reappear examination cycle' },
    { code: 'SUMMER_TERM', name: 'Summer Term Examination', description: 'Summer fast-track examination' },
    { code: 'MID_TERM', name: 'Mid Term Examination', description: 'Mid-semester internal assessment examination' },
    { code: 'SPECIAL', name: 'Special Examination', description: 'Special / mercy chance examination' },
  ];
  const categories: Record<string, { id: string }> = {};
  for (const c of categorySeeds) {
    categories[c.code] = await prisma.examinationCategory.upsert({
      where: { code: c.code },
      update: { name: c.name },
      create: c,
    });
  }

  // 4. Five Initial Admit Card Templates (PRD §12.1)
  const templateSeeds = [
    {
      key: 'CTU_CLASSIC_UNIVERSITY',
      name: 'CTU Classic University',
      description: 'Traditional formal university border with terracotta header and structured timetable grid.',
      isDefault: true,
      isApproved: true,
      isLocked: true,
      configJson: JSON.stringify({ accent: '#781F00', orientation: 'portrait', showQr: true }),
    },
    {
      key: 'CTU_MODERN_PROFESSIONAL',
      name: 'CTU Modern Professional',
      description: 'Contemporary navy and slate layout optimized for crisp digital and print contrast.',
      isDefault: false,
      isApproved: true,
      isLocked: false,
      configJson: JSON.stringify({ accent: '#004172', orientation: 'portrait', showQr: true }),
    },
    {
      key: 'CTU_PREMIUM_ACADEMIC',
      name: 'CTU Premium Academic',
      description: 'Executive ceremonial header with warm ochre border accents and prominent signatory crest.',
      isDefault: false,
      isApproved: true,
      isLocked: false,
      configJson: JSON.stringify({ accent: '#92400E', orientation: 'portrait', showQr: true }),
    },
    {
      key: 'CTU_MINIMAL_PRINT',
      name: 'CTU Minimal Print',
      description: 'High-contrast monochrome ink-saver template tailored for high-volume laser printing.',
      isDefault: false,
      isApproved: true,
      isLocked: false,
      configJson: JSON.stringify({ accent: '#111827', orientation: 'portrait', showQr: true }),
    },
    {
      key: 'CTU_DETAILED_EXAM_SCHEDULE',
      name: 'CTU Detailed Examination Schedule',
      description: 'Expanded paper-code and examination centre/room schedule grid for multi-paper cohorts.',
      isDefault: false,
      isApproved: true,
      isLocked: false,
      configJson: JSON.stringify({ accent: '#1E3A8A', orientation: 'portrait', showQr: true }),
    },
  ];

  const templates: Record<string, { id: string }> = {};
  for (const t of templateSeeds) {
    templates[t.key] = await prisma.admitCardTemplate.upsert({
      where: { key: t.key },
      update: {},
      create: {
        ...t,
        approvedById: adminCoe.id,
        approvedAt: new Date(),
      },
    });
  }

  // 5. Signatory Profile (Placeholder pending official CTU approval)
  const existingSig = await prisma.signatoryProfile.findFirst();
  const signatory =
    existingSig ??
    (await prisma.signatoryProfile.create({
      data: {
        name: 'Dr. R. K. Sharma (Demo Placeholder)',
        designation: 'Controller of Examinations, CT University',
        isActive: true,
        isApproved: true,
        approvedById: adminCoe.id,
        approvedAt: new Date(),
      },
    }));

  // 6. Examination Instructions (Labeled draft/placeholder pending Examination Dept approval)
  const instCount = await prisma.examinationInstruction.count();
  if (instCount === 0) {
    await prisma.examinationInstruction.createMany({
      data: [
        {
          title: 'Reporting Time',
          body: 'Candidates must report to the examination centre at least 30 minutes prior to the scheduled start time.',
          displayOrder: 1,
          scopeType: 'GLOBAL',
          isActive: true,
          approvedById: adminCoe.id,
          approvedAt: new Date(),
        },
        {
          title: 'Identity Proof',
          body: 'Carry this printed Admit Card along with a valid CTU Student Identity Card or government-issued photo ID.',
          displayOrder: 2,
          scopeType: 'GLOBAL',
          isActive: true,
          approvedById: adminCoe.id,
          approvedAt: new Date(),
        },
        {
          title: 'Prohibited Items',
          body: 'Mobile phones, smartwatches, programmable calculators, and unauthorized study material are strictly prohibited inside the examination hall.',
          displayOrder: 3,
          scopeType: 'GLOBAL',
          isActive: true,
          approvedById: adminCoe.id,
          approvedAt: new Date(),
        },
        {
          title: 'Verification Notice',
          body: 'Any discrepancy in candidate particulars or registered paper codes must be reported immediately to the CTU Examination Helpdesk before the exam date.',
          displayOrder: 4,
          scopeType: 'GLOBAL',
          isActive: true,
          approvedById: adminCoe.id,
          approvedAt: new Date(),
        },
      ],
    });
  }

  // 7. Examination Sessions
  const sessionEndTerm = await prisma.examinationSession.upsert({
    where: { code: 'CTU-ET-2026-12' },
    update: {},
    create: {
      code: 'CTU-ET-2026-12',
      name: 'End Term — Dec 2026',
      academicYear: '2026-27',
      categoryId: categories.END_TERM!.id,
      semesterLabel: 'Odd Semester',
      startDate: '2026-12-14',
      endDate: '2027-01-04',
      circularNumber: 'CTU/COE/2026/ET-108',
      status: 'PUBLISHED',
      templateId: templates.CTU_CLASSIC_UNIVERSITY!.id,
      signatoryId: signatory.id,
      photoRequired: true,
      allowStudentPhotoUpload: true,
      timetableApprovedAt: new Date(),
      timetableApprovedBy: adminCoe.id,
      publishedAt: new Date(),
    },
  });

  const sessionReappear = await prisma.examinationSession.upsert({
    where: { code: 'CTU-RA-2026-12' },
    update: {},
    create: {
      code: 'CTU-RA-2026-12',
      name: 'Re-appear — Dec 2026',
      academicYear: '2026-27',
      categoryId: categories.RE_APPEAR!.id,
      semesterLabel: 'Odd/Backlog',
      startDate: '2026-12-18',
      endDate: '2026-12-30',
      circularNumber: 'CTU/COE/2026/RA-044',
      status: 'PUBLISHED',
      templateId: templates.CTU_MODERN_PROFESSIONAL!.id,
      signatoryId: signatory.id,
      photoRequired: true,
      allowStudentPhotoUpload: true,
      timetableApprovedAt: new Date(),
      timetableApprovedBy: adminCoe.id,
      publishedAt: new Date(),
    },
  });

  await prisma.examinationSession.upsert({
    where: { code: 'CTU-SP-2027-01' },
    update: {},
    create: {
      code: 'CTU-SP-2027-01',
      name: 'Special Exam — Jan 2027',
      academicYear: '2026-27',
      categoryId: categories.SPECIAL!.id,
      semesterLabel: 'Special Mercy',
      startDate: '2027-01-08',
      endDate: '2027-01-16',
      circularNumber: 'CTU/COE/2027/SP-012',
      status: 'UNDER_REVIEW',
      templateId: templates.CTU_DETAILED_EXAM_SCHEDULE!.id,
      signatoryId: signatory.id,
    },
  });

  await prisma.examinationSession.upsert({
    where: { code: 'CTU-MT-2027-02' },
    update: {},
    create: {
      code: 'CTU-MT-2027-02',
      name: 'Mid Term — Feb 2027',
      academicYear: '2026-27',
      categoryId: categories.MID_TERM!.id,
      semesterLabel: 'Even Semester',
      startDate: '2027-02-15',
      endDate: '2027-02-22',
      status: 'DRAFT',
      templateId: templates.CTU_MINIMAL_PRINT!.id,
      signatoryId: signatory.id,
    },
  });

  // 8. Synthetic Demo Students (Clearly labeled fixtures; leading zero preservation verified)
  const demoStudents = [
    {
      enrollmentNumber: 'CTU202600123',
      rollNumber: '26104001',
      fullName: 'Aarav Sharma',
      fatherName: 'Rajesh Sharma',
      dob: '2005-04-12',
      schoolId: schools.CSE!.id,
      departmentId: deptCse.id,
      programmeId: progBtech.id,
      semesterLabel: 'Sem 5',
      initials: 'AS',
      color: '#F5E6DF',
      eligibility: 'ELIGIBLE',
      hasPhoto: true,
      sessionId: sessionEndTerm.id,
      papers: [
        { paperCode: 'CS-501', paperTitle: 'Compiler Design', examDate: '2026-12-15', startTime: '10:00', endTime: '13:00', paperType: 'THEORY', venueRoom: 'Block-A, Hall 201' },
        { paperCode: 'CS-502', paperTitle: 'Computer Networks & Security', examDate: '2026-12-18', startTime: '10:00', endTime: '13:00', paperType: 'THEORY', venueRoom: 'Block-A, Hall 204' },
        { paperCode: 'CS-503L', paperTitle: 'Networks Lab (Practical)', examDate: '2026-12-22', startTime: '14:00', endTime: '16:30', paperType: 'PRACTICAL', venueRoom: 'CSE Lab-3' },
      ],
    },
    {
      enrollmentNumber: '00260412',
      rollNumber: '0098412',
      fullName: 'Simranjeet Kaur',
      fatherName: 'Harjinder Singh',
      dob: '2004-09-21',
      schoolId: schools.CSE!.id,
      departmentId: deptCse.id,
      programmeId: progMca.id,
      semesterLabel: 'Sem 3',
      initials: 'SK',
      color: '#DBEAFE',
      eligibility: 'ELIGIBLE',
      hasPhoto: true,
      sessionId: sessionEndTerm.id,
      papers: [
        { paperCode: 'MCA-301', paperTitle: 'Distributed Cloud Systems', examDate: '2026-12-16', startTime: '10:00', endTime: '13:00', paperType: 'THEORY', venueRoom: 'Block-B, Room 105' },
        { paperCode: 'MCA-302', paperTitle: 'Enterprise Java Architecture', examDate: '2026-12-20', startTime: '10:00', endTime: '13:00', paperType: 'THEORY', venueRoom: 'Block-B, Room 105' },
      ],
    },
    {
      enrollmentNumber: 'CTU202600125',
      rollNumber: '26309014',
      fullName: 'Rohan Verma',
      fatherName: 'Suresh Verma',
      dob: '2005-01-19',
      schoolId: schools.SOL!.id,
      departmentId: deptLaw.id,
      programmeId: progBallb.id,
      semesterLabel: 'Sem 5',
      initials: 'RV',
      color: '#FEF3C7',
      eligibility: 'INELIGIBLE',
      hasPhoto: false,
      sessionId: sessionEndTerm.id,
      papers: [
        { paperCode: 'LAW-501', paperTitle: 'Constitutional Law II', examDate: '2026-12-17', startTime: '10:00', endTime: '13:00', paperType: 'THEORY', venueRoom: 'Law Block, Room 12' },
      ],
    },
    {
      enrollmentNumber: 'CTU202500877',
      rollNumber: '25201088',
      fullName: 'Neha Malhotra',
      fatherName: 'Anil Malhotra',
      dob: '2004-11-03',
      schoolId: schools.SOMS!.id,
      departmentId: deptMgmt.id,
      programmeId: progBba.id,
      semesterLabel: 'Sem 3',
      initials: 'NM',
      color: '#DCFCE7',
      eligibility: 'ELIGIBLE',
      hasPhoto: true,
      sessionId: sessionReappear.id,
      papers: [
        { paperCode: 'BBA-204', paperTitle: 'Financial Accounting (Re-appear)', examDate: '2026-12-19', startTime: '10:00', endTime: '13:00', paperType: 'THEORY', venueRoom: 'Mgmt Block, Hall 1' },
      ],
    },
  ];

  for (const st of demoStudents) {
    const student = await prisma.student.upsert({
      where: { enrollmentNumber: st.enrollmentNumber },
      update: { fullName: st.fullName },
      create: {
        enrollmentNumber: st.enrollmentNumber,
        rollNumber: st.rollNumber,
        fullName: st.fullName,
        fatherName: st.fatherName,
        dob: st.dob,
        schoolId: st.schoolId,
        departmentId: st.departmentId,
        programmeId: st.programmeId,
        semesterLabel: st.semesterLabel,
      },
    });

    if (st.hasPhoto) {
      const existingPhoto = await prisma.studentPhoto.findFirst({
        where: { studentId: student.id, isCurrent: true },
      });
      if (!existingPhoto) {
        const buf = await createSyntheticDemoPhotoBuffer(st.initials, st.color);
        const stored = await privateStorage.putObject(
          'photos',
          `${st.enrollmentNumber}.jpg`,
          buf
        );
        await prisma.studentPhoto.create({
          data: {
            studentId: student.id,
            storageKey: stored.storageKey,
            mimeType: 'image/jpeg',
            width: 300,
            height: 360,
            sizeBytes: stored.sizeBytes,
            sha256: stored.sha256,
            status: 'APPROVED',
            uploadedBy: adminCoe.id,
            approvedById: adminCoe.id,
            approvedAt: new Date(),
            isCurrent: true,
          },
        });
      }
    }

    const reg = await prisma.studentExamRegistration.upsert({
      where: {
        studentId_sessionId: {
          studentId: student.id,
          sessionId: st.sessionId,
        },
      },
      update: {},
      create: {
        studentId: student.id,
        sessionId: st.sessionId,
        rollNumber: st.rollNumber,
        semesterLabel: st.semesterLabel,
        eligibilityStatus: st.eligibility,
        eligibilitySource: 'SEED_DEMO',
        eligibilityReasonCode: st.eligibility === 'INELIGIBLE' ? 'NO_DUES_HOLD' : null,
      },
    });

    const paperCount = await prisma.studentPaperRegistration.count({
      where: { registrationId: reg.id },
    });
    if (paperCount === 0) {
      await prisma.studentPaperRegistration.createMany({
        data: st.papers.map((p) => ({ ...p, registrationId: reg.id })),
      });
    }

    // Pre-generate and publish admit cards for eligible demo students
    if (st.eligibility === 'ELIGIBLE') {
      const existingCard = await prisma.admitCard.findFirst({
        where: { studentId: student.id, sessionId: st.sessionId },
      });
      if (!existingCard) {
        const card = await generateSingleAdmitCard({
          studentId: student.id,
          sessionId: st.sessionId,
          actorId: adminCoe.id,
          autoApprove: true,
        });
        await prisma.admitCard.update({
          where: { id: card.id },
          data: {
            status: 'PUBLISHED',
            publishedAt: new Date(),
            publishedById: adminCoe.id,
          },
        });
      }
    }
  }

  // 9. Integration Configurations (Read-only / Manual Fallback Boundaries)
  const integrations = [
    {
      providerCode: 'SMARTEXAM',
      displayName: 'CTU SmartExam Platform',
      mode: 'MANUAL_IMPORT_FALLBACK',
      lastStatus: 'MANUAL_XLSX_ACTIVE',
      notes: 'Awaiting written CTU IT API/view authorization. Controlled XLSX/CSV export-import active.',
    },
    {
      providerCode: 'UCANASSESS',
      displayName: 'UCanAssess Examination System',
      mode: 'API_DISABLED',
      lastStatus: 'DISCONNECTED_PENDING_APPROVAL',
      notes: 'Discovery required with CTU IT to confirm data ownership and supported endpoints.',
    },
    {
      providerCode: 'UMS',
      displayName: 'CTU University Management System (ERP)',
      mode: 'API_DISABLED',
      lastStatus: 'DISCONNECTED_PENDING_APPROVAL',
      notes: 'Authoritative student master boundary pending CTU IT confirmation.',
    },
  ];
  for (const integ of integrations) {
    await prisma.integrationConfiguration.upsert({
      where: { providerCode: integ.providerCode },
      update: {},
      create: integ,
    });
  }

  // 10. System Settings
  const settings = [
    {
      key: 'institution_branding',
      valueJson: JSON.stringify({
        universityName: 'CT University',
        abbreviation: 'CTU',
        address: 'NH-5, Ferozepur Road, Ludhiana, Punjab – 142024, India',
        officialWebsite: 'https://www.ctuniversity.in/',
        grievancePortalUrl:
          'https://www.ctuniversity.in/academics/academic-info/examination-grievances-portal',
        helpline: '+91-9914511016',
        tollFree: '1800-137-7777',
        email: 'info@ctuniversity.in',
        devBannerText:
          'Development Environment — Synthetic Demo Fixtures Active. Production issuance requires CTU approval.',
      }),
    },
    {
      key: 'security_policies',
      valueJson: JSON.stringify({
        studentVerificationMode: 'dob',
        enableQrVerification: true,
        allowStudentPhotoUpload: true,
      }),
    },
  ];
  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // Initial Audit Events
  const auditCount = await prisma.auditLog.count();
  if (auditCount === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          actorId: adminCoe.id,
          actorName: adminCoe.fullName,
          actorRole: adminCoe.roleCode,
          action: 'SESSION_PUBLISHED',
          entityType: 'ExaminationSession',
          entityId: sessionEndTerm.id,
          detailsJson: JSON.stringify({ sessionCode: sessionEndTerm.code }),
        },
        {
          actorId: adminSuper.id,
          actorName: adminSuper.fullName,
          actorRole: adminSuper.roleCode,
          action: 'SYSTEM_SEEDED',
          entityType: 'SystemSetting',
          detailsJson: JSON.stringify({ note: 'Synthetic CTU demo dataset initialized' }),
        },
      ],
    });
  }

  console.log('CTU seed completed successfully.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
