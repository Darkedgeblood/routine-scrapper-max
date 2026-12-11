export type ExamKind = 'midterm' | 'final'

export type Exam = {
  kind: ExamKind
  date: string
  courseCode: string
  courseTitle: string
  startTime: string
  endTime: string
  slot: string
  seatAllocation: MidtermSeatAllocation | null
}

export type MidtermSeatAllocation = {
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
  seatAllocationsBySection?: Readonly<Record<string, MidtermSeatAllocation>>
}

export type FinalExam = {
  date: string
  courseCode: string
  courseTitle: string
  startTime: string
  endTime: string
  slot: string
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

// Final exams fall on Saturday, Monday, and Wednesday; classes resume between them.
export const BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES = [
  '2026-12-19',
  '2026-12-21',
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
    (BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES as readonly string[]).includes(date)
}

/** Dates where regular and personal retake classes are hidden for Batch 69. */
export function getBatch69PausedClassDates(section: string): readonly string[] {
  if (!isBatch69Section(section)) return []
  return [...BATCH_69_MIDTERM_PAUSED_CLASS_DATES, ...BATCH_69_FINAL_EXAM_PAUSED_CLASS_DATES]
}

/** Hide routine classes on midterm and final exam days. */
export function filterExamPeriodClasses<T>(
  classes: T[],
  date: string | null,
  section: string
): T[] {
  return isBatch69MidtermPeriod(date, section) || isBatch69FinalExamDay(date, section) ? [] : classes
}

// Published Batch 69 mid-semester seat allocations, keyed by exam section.
const CSE221_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, MidtermSeatAllocation>> = {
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
const CSE215_SEAT_ALLOCATIONS_BY_SECTION: Readonly<Record<string, MidtermSeatAllocation>> = {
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

// Final examination routine for CSE Batch 69, Fall 2026. Every exam uses Slot B.
export const BATCH_69_FINAL_EXAMS: readonly FinalExam[] = [
  {
    date: '2026-12-19',
    courseCode: 'CSE221',
    courseTitle: 'Object Oriented Programming',
    startTime: '11:45 AM',
    endTime: '01:45 PM',
    slot: 'Slot B',
  },
  {
    date: '2026-12-21',
    courseCode: 'CSE215',
    courseTitle: 'Electronic Devices and Circuits',
    startTime: '11:45 AM',
    endTime: '01:45 PM',
    slot: 'Slot B',
  },
  {
    date: '2026-12-23',
    courseCode: 'AOL101',
    courseTitle: 'Art of Living',
    startTime: '11:45 AM',
    endTime: '01:45 PM',
    slot: 'Slot B',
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

export function getBatch69FinalExams(date: string | null, section: string): Exam[] {
  if (!date || !isBatch69Section(section)) return []
  return BATCH_69_FINAL_EXAMS
    .filter((exam) => exam.date === date)
    .map((exam) => ({
      ...exam,
      kind: 'final' as const,
      seatAllocation: null,
    }))
}

/** All published Batch 69 exams for the selected date. */
export function getBatch69Exams(date: string | null, section: string): Exam[] {
  return [...getBatch69MidtermExams(date, section), ...getBatch69FinalExams(date, section)]
}
