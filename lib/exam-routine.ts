export type ExamKind = 'midterm' | 'final'

export type Exam = {
  kind: ExamKind
  date: string
  courseCode: string
  courseTitle: string
  startTime: string
  endTime: string
  slot: string
  seatAllocation: SeatAllocation | null
}

export type SeatAllocation = {
  instructorInitials: string
  rooms: readonly { room: string; seats: number }[]
  totalSeats: number
}

type MidtermExamData = {
  date: string
  courseCode: string
  courseTitle: string
  startTime: string
  endTime: string
  seatAllocationsBySection?: Readonly<Record<string, SeatAllocation>>
}

export type FinalExamData = {
  date: string
  courseCode: string
  courseTitle: string
  startTime: string
  endTime: string
  slot: string
  seatAllocationsBySection?: Readonly<Record<string, SeatAllocation>>
}

export type FinalExam = {
  date: string
  courseCode: string
  courseTitle: string
  startTime: string
  endTime: string
  slot: string
  seatAllocation: SeatAllocation | null
}

export const BATCH_69_MIDTERM_PERIOD = {
  start: '2026-10-28',
  end: '2026-11-04',
} as const

export const BATCH_69_FINAL_EXAM_PERIOD = {
  start: '2026-12-19',
  end: '2026-12-23',
} as const

export const BATCH_69_MIDTERM_PAUSED_CLASS_DATES = [
  '2026-10-28',
  '2026-10-29',
  '2026-10-30',
  '2026-10-31',
  '2026-11-01',
  '2026-11-02',
  '2026-11-03',
  '2026-11-04',
] as const

// Final exams run Dec 19-23. The whole stretch is class-free: regular classes
// and retakes stay cleared until the next semester routine is published.
export const BATCH_69_FINAL_EXAM_DAYS = [
  '2026-12-19',
  '2026-12-21',
  '2026-12-23',
] as const

export const BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES = [
  '2026-12-19',
  '2026-12-20',
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
] as const

function isBatch69Section(section: string) {
  return /^69_[A-P]$/.test(section)
}

export function isBatch69MidtermPeriod(date: string | null, section: string) {
  return !!date && isBatch69Section(section) &&
    date >= BATCH_69_MIDTERM_PERIOD.start && date <= BATCH_69_MIDTERM_PERIOD.end
}

export function isBatch69FinalExamDay(date: string | null, section: string) {
  return !!date && isBatch69Section(section) &&
    (BATCH_69_FINAL_EXAM_DAYS as readonly string[]).includes(date)
}

/** True for every date in the final exam stretch (Dec 19-23), exam day or not. */
export function isBatch69FinalExamPeriod(date: string | null, section: string) {
  return !!date && isBatch69Section(section) &&
    date >= BATCH_69_FINAL_EXAM_PERIOD.start && date <= BATCH_69_FINAL_EXAM_PERIOD.end
}

/** Dates where regular and personal retake classes are hidden for Batch 69. */
export function getBatch69PausedClassDates(section: string): readonly string[] {
  if (!isBatch69Section(section)) return []
  return [...BATCH_69_MIDTERM_PAUSED_CLASS_DATES, ...BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES]
}

/** Hide routine classes during midterms and the whole final exam stretch. */
export function filterExamPeriodClasses<T>(
  classes: T[],
  date: string | null,
  section: string
): T[] {
  return isBatch69MidtermPeriod(date, section) || isBatch69FinalExamPeriod(date, section) ? [] : classes
}

// Published Batch 69 mid-semester seat allocations, keyed by exam section.
const CSE221_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, SeatAllocation>> = {
  '69_A': {
    instructorInitials: 'SEA',
    rooms: [{ room: 'ANX1-101', seats: 26 }, { room: 'ANX1-102', seats: 16 }, { room: 'ANX1-103', seats: 4 }],
    totalSeats: 46,
  },
  '69_B': {
    instructorInitials: 'MTN',
    rooms: [{ room: 'ANX1-103', seats: 20 }, { room: 'ANX1-201', seats: 10 }],
    totalSeats: 30,
  },
  '69_C': {
    instructorInitials: 'SZ',
    rooms: [{ room: 'ANX1-201', seats: 14 }, { room: 'ANX1-202', seats: 26 }, { room: 'ANX1-203', seats: 7 }],
    totalSeats: 47,
  },
  '69_D': {
    instructorInitials: 'SZ',
    rooms: [{ room: 'ANX1-203', seats: 9 }, { room: 'ANX1-204', seats: 24 }, { room: 'ANX1-207', seats: 18 }],
    totalSeats: 51,
  },
  '69_E': {
    instructorInitials: 'AUA',
    rooms: [{ room: 'ANX1-207', seats: 6 }, { room: 'ANX1-208', seats: 24 }, { room: 'ANX1-209', seats: 20 }],
    totalSeats: 50,
  },
  '69_F': {
    instructorInitials: 'SZ',
    rooms: [{ room: '208', seats: 27 }, { room: '213', seats: 23 }],
    totalSeats: 50,
  },
  '69_G': {
    instructorInitials: 'SZ',
    rooms: [{ room: '213', seats: 1 }, { room: '216', seats: 24 }, { room: '217', seats: 24 }, { room: '218', seats: 2 }],
    totalSeats: 51,
  },
  '69_H': {
    instructorInitials: 'SEA',
    rooms: [{ room: '218', seats: 22 }, { room: '219', seats: 24 }, { room: '220', seats: 3 }],
    totalSeats: 49,
  },
  '69_I': {
    instructorInitials: 'MIZ',
    rooms: [{ room: '220', seats: 21 }, { room: '221', seats: 24 }, { room: '222', seats: 6 }],
    totalSeats: 51,
  },
  '69_J': {
    instructorInitials: 'PPC',
    rooms: [{ room: '222', seats: 18 }, { room: '223', seats: 24 }, { room: '224', seats: 9 }],
    totalSeats: 51,
  },
  '69_K': {
    instructorInitials: 'MIZ',
    rooms: [{ room: '224', seats: 15 }, { room: '303', seats: 24 }, { room: '305', seats: 11 }],
    totalSeats: 50,
  },
  '69_L': {
    instructorInitials: 'PPC',
    rooms: [{ room: '305', seats: 13 }, { room: '304', seats: 24 }, { room: '306', seats: 14 }],
    totalSeats: 51,
  },
  '69_M': {
    instructorInitials: 'AAA',
    rooms: [{ room: '306', seats: 10 }, { room: '307', seats: 28 }, { room: '318A', seats: 11 }],
    totalSeats: 49,
  },
  '69_N': {
    instructorInitials: 'MIZ',
    rooms: [{ room: '318A', seats: 13 }, { room: '318B', seats: 24 }, { room: '320', seats: 13 }],
    totalSeats: 50,
  },
  '69_O': {
    instructorInitials: 'AAA',
    rooms: [{ room: '320', seats: 34 }, { room: '514', seats: 14 }],
    totalSeats: 48,
  },
  '69_P': {
    instructorInitials: 'SRS',
    rooms: [{ room: '514', seats: 10 }, { room: '515', seats: 24 }, { room: '516', seats: 13 }],
    totalSeats: 47,
  },
}

// The Nov 1 CSE215 image publishes allocations for sections I-P only.
const CSE215_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, SeatAllocation>> = {
  '69_I': {
    instructorInitials: 'NUM',
    rooms: [{ room: '220', seats: 19 }, { room: '221', seats: 24 }, { room: '222', seats: 8 }],
    totalSeats: 51,
  },
  '69_J': {
    instructorInitials: 'MLR',
    rooms: [{ room: '222', seats: 16 }, { room: '223', seats: 24 }, { room: '224', seats: 10 }],
    totalSeats: 50,
  },
  '69_K': {
    instructorInitials: 'MNS',
    rooms: [{ room: '224', seats: 14 }, { room: '303', seats: 24 }, { room: '305', seats: 13 }],
    totalSeats: 51,
  },
  '69_L': {
    instructorInitials: 'SRRS',
    rooms: [{ room: '305', seats: 11 }, { room: '304', seats: 24 }, { room: '306', seats: 16 }],
    totalSeats: 51,
  },
  '69_M': {
    instructorInitials: 'NUM',
    rooms: [{ room: '306', seats: 8 }, { room: '307', seats: 28 }, { room: '318A', seats: 14 }],
    totalSeats: 50,
  },
  '69_N': {
    instructorInitials: 'MLR',
    rooms: [{ room: '318A', seats: 10 }, { room: '318B', seats: 24 }, { room: '320', seats: 17 }],
    totalSeats: 51,
  },
  '69_O': {
    instructorInitials: 'MNS',
    rooms: [{ room: '320', seats: 30 }, { room: '514', seats: 19 }],
    totalSeats: 49,
  },
  '69_P': {
    instructorInitials: 'SRRS',
    rooms: [{ room: '514', seats: 5 }, { room: '515', seats: 24 }, { room: '516', seats: 19 }],
    totalSeats: 48,
  },
}

export const BATCH_69_MIDTERM_EXAMS: readonly MidtermExamData[] = [
  {
    date: '2026-10-29',
    courseCode: 'CSE221',
    courseTitle: 'Object Oriented Programming',
    startTime: '11:30 AM',
    endTime: '01:00 PM',
    seatAllocationsBySection: CSE221_SEAT_ALLOCATIONS_BY_SECTION,
  },
  {
    date: '2026-11-01',
    courseCode: 'CSE215',
    courseTitle: 'Electronic Devices and Circuits',
    startTime: '11:30 AM',
    endTime: '01:00 PM',
    seatAllocationsBySection: CSE215_SEAT_ALLOCATIONS_BY_SECTION,
  },
  {
    date: '2026-11-03',
    courseCode: 'AOL101',
    courseTitle: 'Art of Living',
    startTime: '11:30 AM',
    endTime: '01:00 PM',
  },
]

// Published Batch 69 final seat plan (all exams Slot B), keyed by exam section.
const CSE221_FINAL_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, SeatAllocation>> = {
  '69_A': {
    instructorInitials: 'SEA',
    rooms: [{ room: '208', seats: 27 }, { room: '216', seats: 19 }],
    totalSeats: 46,
  },
  '69_B': {
    instructorInitials: 'MTN',
    rooms: [{ room: '216', seats: 5 }, { room: '217', seats: 24 }, { room: '218', seats: 1 }],
    totalSeats: 30,
  },
  '69_C': {
    instructorInitials: 'SZ',
    rooms: [{ room: '218', seats: 23 }, { room: '219', seats: 24 }],
    totalSeats: 47,
  },
  '69_D': {
    instructorInitials: 'SZ',
    rooms: [{ room: '220', seats: 24 }, { room: '221', seats: 24 }, { room: '222', seats: 3 }],
    totalSeats: 51,
  },
  '69_E': {
    instructorInitials: 'AUA',
    rooms: [{ room: '222', seats: 21 }, { room: '223', seats: 24 }, { room: '224', seats: 5 }],
    totalSeats: 50,
  },
  '69_F': {
    instructorInitials: 'SZ',
    rooms: [{ room: '224', seats: 19 }, { room: '303', seats: 24 }, { room: '304', seats: 7 }],
    totalSeats: 50,
  },
  '69_G': {
    instructorInitials: 'SZ',
    rooms: [{ room: '304', seats: 17 }, { room: '305', seats: 24 }, { room: '306', seats: 10 }],
    totalSeats: 51,
  },
  '69_H': {
    instructorInitials: 'SEA',
    rooms: [{ room: '306', seats: 14 }, { room: '307', seats: 28 }, { room: '318A', seats: 7 }],
    totalSeats: 49,
  },
  '69_I': {
    instructorInitials: 'MIZ',
    rooms: [{ room: '318A', seats: 17 }, { room: '318B', seats: 24 }, { room: '320', seats: 10 }],
    totalSeats: 51,
  },
  '69_J': {
    instructorInitials: 'PPC',
    rooms: [{ room: '320', seats: 37 }, { room: '514', seats: 14 }],
    totalSeats: 51,
  },
  '69_K': {
    instructorInitials: 'MIZ',
    rooms: [{ room: '514', seats: 10 }, { room: '515', seats: 24 }, { room: '516', seats: 16 }],
    totalSeats: 50,
  },
  '69_L': {
    instructorInitials: 'PPC',
    rooms: [{ room: '516', seats: 8 }, { room: '518', seats: 39 }, { room: 'G26', seats: 4 }],
    totalSeats: 51,
  },
  '69_M': {
    instructorInitials: 'AAA',
    rooms: [{ room: 'G26', seats: 36 }, { room: 'G27', seats: 13 }],
    totalSeats: 49,
  },
  '69_N': {
    instructorInitials: 'MIZ',
    rooms: [{ room: 'ANX1-101', seats: 26 }, { room: 'ANX1-102', seats: 14 }, { room: 'ANX1-103', seats: 10 }],
    totalSeats: 50,
  },
  '69_O': {
    instructorInitials: 'AAA',
    rooms: [{ room: 'ANX1-103', seats: 14 }, { room: 'ANX1-201', seats: 24 }, { room: 'ANX1-202', seats: 10 }],
    totalSeats: 48,
  },
  '69_P': {
    instructorInitials: 'SRS',
    rooms: [{ room: 'ANX1-202', seats: 16 }, { room: 'ANX1-203', seats: 14 }, { room: 'ANX1-204', seats: 17 }],
    totalSeats: 47,
  },
}

const CSE215_FINAL_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, SeatAllocation>> = {
  '69_A': {
    instructorInitials: 'MSU',
    rooms: [{ room: '208', seats: 27 }, { room: '216', seats: 21 }],
    totalSeats: 48,
  },
  '69_B': {
    instructorInitials: 'NAB',
    rooms: [{ room: '216', seats: 3 }, { room: '217', seats: 24 }, { room: '218', seats: 3 }],
    totalSeats: 30,
  },
  '69_C': {
    instructorInitials: 'MSU',
    rooms: [{ room: '218', seats: 21 }, { room: '219', seats: 24 }, { room: '220', seats: 3 }],
    totalSeats: 48,
  },
  '69_D': {
    instructorInitials: 'NAB',
    rooms: [{ room: '220', seats: 21 }, { room: '221', seats: 24 }, { room: '222', seats: 5 }],
    totalSeats: 50,
  },
  '69_E': {
    instructorInitials: 'BM',
    rooms: [{ room: '222', seats: 19 }, { room: '223', seats: 24 }, { room: '224', seats: 8 }],
    totalSeats: 51,
  },
  '69_F': {
    instructorInitials: 'EHL',
    rooms: [{ room: '224', seats: 16 }, { room: '303', seats: 24 }, { room: '304', seats: 11 }],
    totalSeats: 51,
  },
  '69_G': {
    instructorInitials: 'MRH',
    rooms: [{ room: '304', seats: 13 }, { room: '305', seats: 24 }, { room: '306', seats: 14 }],
    totalSeats: 51,
  },
  '69_H': {
    instructorInitials: 'BM',
    rooms: [{ room: '306', seats: 10 }, { room: '307', seats: 28 }, { room: '318A', seats: 12 }],
    totalSeats: 50,
  },
  '69_I': {
    instructorInitials: 'NUM',
    rooms: [{ room: '318A', seats: 12 }, { room: '318B', seats: 24 }, { room: '320', seats: 15 }],
    totalSeats: 51,
  },
  '69_J': {
    instructorInitials: 'MLR',
    rooms: [{ room: '320', seats: 32 }, { room: '514', seats: 18 }],
    totalSeats: 50,
  },
  '69_K': {
    instructorInitials: 'MNS',
    rooms: [{ room: '514', seats: 6 }, { room: '515', seats: 24 }, { room: '516', seats: 21 }],
    totalSeats: 51,
  },
  '69_L': {
    instructorInitials: 'SRRS',
    rooms: [{ room: '516', seats: 3 }, { room: '518', seats: 39 }, { room: 'G26', seats: 9 }],
    totalSeats: 51,
  },
  '69_M': {
    instructorInitials: 'NUM',
    rooms: [{ room: 'G26', seats: 31 }, { room: 'G27', seats: 19 }],
    totalSeats: 50,
  },
  '69_N': {
    instructorInitials: 'MLR',
    rooms: [{ room: 'ANX1-101', seats: 26 }, { room: 'ANX1-102', seats: 16 }, { room: 'ANX1-103', seats: 9 }],
    totalSeats: 51,
  },
  '69_O': {
    instructorInitials: 'MNS',
    rooms: [{ room: 'ANX1-103', seats: 15 }, { room: 'ANX1-201', seats: 24 }, { room: 'ANX1-202', seats: 10 }],
    totalSeats: 49,
  },
  '69_P': {
    instructorInitials: 'SRRS',
    rooms: [{ room: 'ANX1-202', seats: 16 }, { room: 'ANX1-203', seats: 16 }, { room: 'ANX1-204', seats: 16 }],
    totalSeats: 48,
  },
}

const AOL101_FINAL_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, SeatAllocation>> = {
  '69_A': {
    instructorInitials: 'AAM',
    rooms: [{ room: '208', seats: 27 }, { room: '216', seats: 22 }],
    totalSeats: 49,
  },
  '69_B': {
    instructorInitials: 'MIN',
    rooms: [{ room: '216', seats: 2 }, { room: '217', seats: 24 }, { room: '218', seats: 8 }],
    totalSeats: 34,
  },
  '69_C': {
    instructorInitials: 'AAM',
    rooms: [{ room: '218', seats: 16 }, { room: '219', seats: 24 }, { room: '220', seats: 10 }],
    totalSeats: 50,
  },
  '69_D': {
    instructorInitials: 'MIN',
    rooms: [{ room: '220', seats: 14 }, { room: '221', seats: 24 }, { room: '222', seats: 13 }],
    totalSeats: 51,
  },
  '69_E': {
    instructorInitials: 'UH',
    rooms: [{ room: '222', seats: 11 }, { room: '223', seats: 24 }, { room: '224', seats: 16 }],
    totalSeats: 51,
  },
  '69_F': {
    instructorInitials: 'DRAR',
    rooms: [{ room: '224', seats: 8 }, { room: '303', seats: 24 }, { room: '304', seats: 19 }],
    totalSeats: 51,
  },
  '69_G': {
    instructorInitials: 'UH',
    rooms: [{ room: '304', seats: 5 }, { room: '305', seats: 24 }, { room: '306', seats: 22 }],
    totalSeats: 51,
  },
  '69_H': {
    instructorInitials: 'DRAR',
    rooms: [{ room: '306', seats: 2 }, { room: '307', seats: 28 }, { room: '318A', seats: 20 }],
    totalSeats: 50,
  },
  '69_I': {
    instructorInitials: 'TRN',
    rooms: [{ room: '318A', seats: 4 }, { room: '318B', seats: 24 }, { room: '320', seats: 23 }],
    totalSeats: 51,
  },
  '69_J': {
    instructorInitials: 'NNT',
    rooms: [{ room: '320', seats: 24 }, { room: '514', seats: 24 }, { room: '515', seats: 3 }],
    totalSeats: 51,
  },
  '69_K': {
    instructorInitials: 'TRN',
    rooms: [{ room: '515', seats: 21 }, { room: '516', seats: 24 }, { room: '518', seats: 6 }],
    totalSeats: 51,
  },
  '69_L': {
    instructorInitials: 'NNT',
    rooms: [{ room: '518', seats: 33 }, { room: 'G26', seats: 18 }],
    totalSeats: 51,
  },
  '69_M': {
    instructorInitials: 'AAM',
    rooms: [{ room: 'G26', seats: 22 }, { room: 'G27', seats: 29 }],
    totalSeats: 51,
  },
  '69_N': {
    instructorInitials: 'NNT',
    rooms: [{ room: 'ANX1-101', seats: 26 }, { room: 'ANX1-102', seats: 16 }, { room: 'ANX1-103', seats: 9 }],
    totalSeats: 51,
  },
  '69_O': {
    instructorInitials: 'AAM',
    rooms: [{ room: 'ANX1-103', seats: 15 }, { room: 'ANX1-201', seats: 24 }, { room: 'ANX1-202', seats: 12 }],
    totalSeats: 51,
  },
  '69_P': {
    instructorInitials: 'IEA',
    rooms: [{ room: 'ANX1-202', seats: 14 }, { room: 'ANX1-203', seats: 16 }, { room: 'ANX1-204', seats: 21 }],
    totalSeats: 51,
  },
}

export const BATCH_69_FINAL_EXAMS: readonly FinalExamData[] = [
  {
    date: '2026-12-19',
    courseCode: 'CSE221',
    courseTitle: 'Object Oriented Programming',
    startTime: '11:45 AM',
    endTime: '01:45 PM',
    slot: 'Slot B',
    seatAllocationsBySection: CSE221_FINAL_SEAT_ALLOCATIONS_BY_SECTION,
  },
  {
    date: '2026-12-21',
    courseCode: 'CSE215',
    courseTitle: 'Electronic Devices and Circuits',
    startTime: '11:45 AM',
    endTime: '01:45 PM',
    slot: 'Slot B',
    seatAllocationsBySection: CSE215_FINAL_SEAT_ALLOCATIONS_BY_SECTION,
  },
  {
    date: '2026-12-23',
    courseCode: 'AOL101',
    courseTitle: 'Art of Living',
    startTime: '11:45 AM',
    endTime: '01:45 PM',
    slot: 'Slot B',
    seatAllocationsBySection: AOL101_FINAL_SEAT_ALLOCATIONS_BY_SECTION,
  },
]

export function getBatch69MidtermExams(date: string | null, section: string): Exam[] {
  if (!date || !isBatch69Section(section)) return []
  return BATCH_69_MIDTERM_EXAMS
    .filter((exam) => exam.date === date)
    .map(({ seatAllocationsBySection, ...exam }) => ({
      ...exam,
      kind: 'midterm' as const,
      slot: 'Slot B',
      seatAllocation: seatAllocationsBySection?.[section] ?? null,
    }))
}

/** Final exam routine for a Batch 69 section, including published seat allocations. */
export function getBatch69FinalExamList(section: string): FinalExam[] {
  if (!isBatch69Section(section)) return []
  return BATCH_69_FINAL_EXAMS.map(({ seatAllocationsBySection, ...exam }) => ({
    ...exam,
    seatAllocation: seatAllocationsBySection?.[section] ?? null,
  }))
}

export function getBatch69FinalExams(date: string | null, section: string): Exam[] {
  if (!date || !isBatch69Section(section)) return []
  return getBatch69FinalExamList(section)
    .filter((exam) => exam.date === date)
    .map((exam) => ({
      ...exam,
      kind: 'final' as const,
    }))
}

/** All published Batch 69 exams for the selected date. */
export function getBatch69Exams(date: string | null, section: string): Exam[] {
  return [...getBatch69MidtermExams(date, section), ...getBatch69FinalExams(date, section)]
}
