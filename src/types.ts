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
    bg: 'bg-[#F5F1FA] dark:bg-purple-500/15',
    border: 'border-[#E4D9F2] dark:border-purple-400/30',
    text: 'text-[#4B2C74] dark:text-purple-100',
    subtext: 'text-[#6D4D97] dark:text-purple-300',
    badgeBg: 'bg-[#9065B0] dark:bg-purple-400',
    label: '라벤더 (과학실)',
  },
  blue: {
    bg: 'bg-[#EEF5FC] dark:bg-sky-500/15',
    border: 'border-[#D4E6F8] dark:border-sky-400/30',
    text: 'text-[#1D4F7A] dark:text-sky-100',
    subtext: 'text-[#3A6F9E] dark:text-sky-300',
    badgeBg: 'bg-[#2383E2] dark:bg-sky-400',
    label: '스카이블루 (컴퓨터실)',
  },
  teal: {
    bg: 'bg-[#EDF7F5] dark:bg-teal-500/15',
    border: 'border-[#CFE8E2] dark:border-teal-400/30',
    text: 'text-[#16594F] dark:text-teal-100',
    subtext: 'text-[#2D7A6E] dark:text-teal-300',
    badgeBg: 'bg-[#0F7B6C] dark:bg-teal-400',
    label: '청록 (음악실)',
  },
  emerald: {
    bg: 'bg-[#EEF6F0] dark:bg-emerald-500/15',
    border: 'border-[#D1E7D7] dark:border-emerald-400/30',
    text: 'text-[#1E5631] dark:text-emerald-100',
    subtext: 'text-[#357A4B] dark:text-emerald-300',
    badgeBg: 'bg-[#2E8540] dark:bg-emerald-400',
    label: '민트 (도서실)',
  },
  amber: {
    bg: 'bg-[#FBF4E9] dark:bg-amber-500/15',
    border: 'border-[#EFE0C6] dark:border-amber-400/30',
    text: 'text-[#6B4212] dark:text-amber-100',
    subtext: 'text-[#966323] dark:text-amber-300',
    badgeBg: 'bg-[#D9730D] dark:bg-amber-400',
    label: '웜샌드 (미술실)',
  },
  rose: {
    bg: 'bg-[#FBEFF0] dark:bg-rose-500/15',
    border: 'border-[#F2D5D9] dark:border-rose-400/30',
    text: 'text-[#73232F] dark:text-rose-100',
    subtext: 'text-[#9F3D4B] dark:text-rose-300',
    badgeBg: 'bg-[#D44C47] dark:bg-rose-400',
    label: '피치 (실과실)',
  },
  indigo: {
    bg: 'bg-[#F0F2FB] dark:bg-indigo-500/15',
    border: 'border-[#D9DEF5] dark:border-indigo-400/30',
    text: 'text-[#2C3A78] dark:text-indigo-100',
    subtext: 'text-[#4B5B9E] dark:text-indigo-300',
    badgeBg: 'bg-[#4C5FD5] dark:bg-indigo-400',
    label: '인디고 (스마트AI실)',
  },
  cyan: {
    bg: 'bg-[#EDF7FA] dark:bg-cyan-500/15',
    border: 'border-[#CFE7F0] dark:border-cyan-400/30',
    text: 'text-[#165369] dark:text-cyan-100',
    subtext: 'text-[#2D758E] dark:text-cyan-300',
    badgeBg: 'bg-[#0E86A8] dark:bg-cyan-400',
    label: '시안 (체육관)',
  },
};
