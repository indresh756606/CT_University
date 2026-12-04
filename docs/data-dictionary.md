# Data Dictionary — Canonical CTU Fields

| Canonical Field | Type | Constraints | Notes |
|---|---|---|---|
| `enrollmentNumber` | `String` | Required, Unique | Leading zeros & punctuation strictly preserved (`00260412`) |
| `rollNumber` | `String?` | Optional, Indexed | Leading zeros preserved; session registration override supported |
| `fullName` | `String` | Required | Official candidate name |
| `fatherName` | `String?` | Optional | Shown on admit card if supplied/approved |
| `motherName` | `String?` | Optional | Stored if supplied |
| `dob` | `String?` | `YYYY-MM-DD` | Used for dev verification; never printed on public QR responses |
| `schoolId` | `UUID` | FK `AcademicSchool` | Mandatory academic unit |
| `departmentId` | `UUID?` | FK `Department` | Optional sub-unit |
| `programmeId` | `UUID` | FK `Programme` | Mandatory programme mapping |
| `semesterLabel` | `String` | Default `"Sem 1"` | Current examination term/semester |
| `eligibilityStatus` | `Enum` | `ELIGIBLE \| INELIGIBLE \| PENDING \| OVERRIDDEN` | Never inferred from grades/fees; consumed from approved source or explicit override |
| `paperCode` | `String` | Required per paper | Preserved uppercase |
| `paperTitle` | `String` | Required per paper | Subject/paper title |
| `examDate` | `String` | `YYYY-MM-DD` | Used for timetable conflict overlap detection |
| `startTime` / `endTime` | `String` | `HH:mm` | 24-hour slot window |
| `paperType` | `Enum` | `THEORY \| PRACTICAL` | Classification on admit card |
| `venueRoom` | `String?` | Optional | Examination centre/hall/room |
