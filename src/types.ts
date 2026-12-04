export type RoomColorKey =
  | 'purple'
  | 'blue'
  | 'teal'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'indigo'
  | 'cyan';

export interface SpecialRoom {
  id: string;
  schoolId: string;
  name: string;
  category: string;
  colorKey: RoomColorKey;
  location: string;
  floor: string;
  capacity: number;
  availablePeriods: number[];
  equipment: string;
  managerName: string;
  guidelines: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role: 'admin' | 'teacher';
  schoolId: string;
  defaultClassLabel?: string;
}

export interface Reservation {
  id: string;
  schoolId: string;
  roomId: string;
  roomName: string;
  roomCategory: string;
  roomColor: RoomColorKey;
  userName: string; // 예약자 교사 성명
  userId?: string; // Firebase Auth UID (선택/연동)
  userEmail?: string; // Firebase Auth Email (선택/연동)
  date: string; // YYYY-MM-DD
  startPeriod: number; // 1..6
  endPeriod: number; // 1..6
  grade: number; // 학년 (1..6)
  classNum: number; // 반 (1..20)
  classLabel: string; // 예: "5학년 2반"
  status: 'confirmed' | 'cancelled';
  seriesId: string;
  recurrenceSummary: string;
  source: 'manual' | 'timetable' | 'ai';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Announcement {
  id: string;
  schoolId: string;
  title: string;
  content: string;
  category: 'general' | 'maintenance' | 'event' | 'urgent';
  pinned: boolean;
  authorName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  schoolId: string;
  actorName: string;
  action:
    | 'create_reservation'
    | 'update_reservation'
    | 'cancel_reservation'
    | 'manage_room'
    | 'manage_settings';
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface SchoolSettings {
  id: string;
  schoolId: string;
  schoolName: string;
  maxAdvanceDays: number;
  allowTeacherRecurring: boolean;
  p1Start: string;
  p1End: string;
  p2Start: string;
  p2End: string;
  p3Start: string;
  p3End: string;
  p4Start: string;
  p4End: string;
  lunchStart: string;
  lunchEnd: string;
  p5Start: string;
  p5End: string;
  p6Start: string;
  p6End: string;
  sampleCleared?: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface PeriodInfo {
  period: number;
  label: string;
  startTime: string;
  endTime: string;
}

export interface ConflictItem {
  date: string;
  period: number;
  reason: string;
}

export interface AlternativeSlot {
  roomId: string;
  roomName: string;
  date: string;
  startPeriod: number;
  endPeriod: number;
  label: string;
}

export interface AIReservationParsed {
  intent: 'create_reservation' | 'search_available';
  roomId: string;
  roomName: string;
  userName: string;
  startDate: string;
  endDate: string;
  startPeriod: number;
  endPeriod: number;
  recurrenceType: 'none' | 'daily' | 'weekly' | 'period_weekday';
  weeklyCount: number;
  grade: number;
  classNum: number;
  classLabel: string;
  missingFields: string[];
  followUpQuestion: string;
  explanation: string;
}

export type NavSectionId =
  | 'dashboard'
  | 'timetable'
  | 'daily-calendar'
  | 'weekly-calendar'
  | 'calendar'
  | 'semester-calendar'
  | 'new-reservation'
  | 'my-reservations'
  | 'all-reservations'
  | 'recurring-reservations'
  | 'room-list'
  | 'room-manage'
  | 'announcements'
  | 'system-settings';

export const ROOM_COLOR_PALETTE: Record<
  RoomColorKey,
  {
    bg: string;
    border: string;
    text: string;
    subtext: string;
    badgeBg: string;
    label: string;
  }
> = {
  purple: {
    bg: 'bg-purple-500/12 dark:bg-purple-400/16',
    border: 'border-purple-400/40 dark:border-purple-400/35',
    text: 'text-purple-900 dark:text-purple-100',
    subtext: 'text-purple-700 dark:text-purple-300',
    badgeBg: 'bg-purple-500 dark:bg-purple-400',
    label: '라벤더 (과학실)',
  },
  blue: {
    bg: 'bg-sky-500/12 dark:bg-sky-400/16',
    border: 'border-sky-400/40 dark:border-sky-400/35',
    text: 'text-sky-900 dark:text-sky-100',
    subtext: 'text-sky-700 dark:text-sky-300',
    badgeBg: 'bg-sky-500 dark:bg-sky-400',
    label: '스카이블루 (컴퓨터실)',
  },
  teal: {
    bg: 'bg-teal-500/12 dark:bg-teal-400/16',
    border: 'border-teal-400/40 dark:border-teal-400/35',
    text: 'text-teal-900 dark:text-teal-100',
    subtext: 'text-teal-700 dark:text-teal-300',
    badgeBg: 'bg-teal-500 dark:bg-teal-400',
    label: '청록 (음악실)',
  },
  emerald: {
    bg: 'bg-emerald-500/12 dark:bg-emerald-400/16',
    border: 'border-emerald-400/40 dark:border-emerald-400/35',
    text: 'text-emerald-900 dark:text-emerald-100',
    subtext: 'text-emerald-700 dark:text-emerald-300',
    badgeBg: 'bg-emerald-500 dark:bg-emerald-400',
    label: '민트 (도서실)',
  },
  amber: {
    bg: 'bg-amber-500/14 dark:bg-amber-400/16',
    border: 'border-amber-400/45 dark:border-amber-400/35',
    text: 'text-amber-950 dark:text-amber-100',
    subtext: 'text-amber-800 dark:text-amber-300',
    badgeBg: 'bg-amber-500 dark:bg-amber-400',
    label: '웜샌드 (미술실)',
  },
  rose: {
    bg: 'bg-rose-500/12 dark:bg-rose-400/16',
    border: 'border-rose-400/40 dark:border-rose-400/35',
    text: 'text-rose-950 dark:text-rose-100',
    subtext: 'text-rose-700 dark:text-rose-300',
    badgeBg: 'bg-rose-500 dark:bg-rose-400',
    label: '피치 (실과실)',
  },
  indigo: {
    bg: 'bg-indigo-500/14 dark:bg-indigo-400/18',
    border: 'border-indigo-400/45 dark:border-indigo-400/38',
    text: 'text-indigo-950 dark:text-indigo-100',
    subtext: 'text-indigo-700 dark:text-indigo-300',
    badgeBg: 'bg-indigo-500 dark:bg-indigo-400',
    label: '인디고 (스마트AI실)',
  },
  cyan: {
    bg: 'bg-cyan-500/12 dark:bg-cyan-400/16',
    border: 'border-cyan-400/40 dark:border-cyan-400/35',
    text: 'text-cyan-950 dark:text-cyan-100',
    subtext: 'text-cyan-700 dark:text-cyan-300',
    badgeBg: 'bg-cyan-500 dark:bg-cyan-400',
    label: '시안 (체육관)',
  },
};
