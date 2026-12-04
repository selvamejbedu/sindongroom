import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarX2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Announcement,
  AppUser,
  AuditLog,
  PeriodInfo,
  Reservation,
  ROOM_COLOR_PALETTE,
  RoomColorKey,
  SchoolSettings,
  SpecialRoom,
} from '../types';
import {
  formatPeriodRangeLabel,
  getMonthCalendarGrid,
  getTodayStr,
  KOR_WEEKDAYS,
} from '../utils/dateAndConflict';
import {
  bootstrapInitialSchoolData,
  clearAuditLogs,
  createAnnouncement,
  deleteAnnouncement,
  deleteReservationsByIds,
  deleteReservationsByRange,
  deleteSpecialRoom,
  resetInitialSampleData,
  saveSchoolSettings,
  saveSpecialRoom,
} from '../services/firestoreService';
import {
  GlassButton,
  GlassEmptyState,
  GlassInput,
  GlassModal,
  GlassSegmentedTabs,
  GlassSelect,
} from './GlassUI';

// ============================================================================
// 1. Monthly Calendar View (예약 달력 - 월간 달력 보기)
// ============================================================================
export const MonthlyCalendarView: React.FC<{
  referenceDate: string;
  onSelectDateToTimetable: (dateStr: string) => void;
  reservations: Reservation[];
  rooms?: SpecialRoom[];
  selectedRoomFilter?: string;
  onChangeRoomFilter?: (roomId: string) => void;
  onSwitchViewMode?: (mode: 'day' | 'week' | 'semester') => void;
  periods?: PeriodInfo[];
  onClickReservation: (r: Reservation) => void;
}> = ({
  referenceDate,
  onSelectDateToTimetable,
  reservations,
  rooms = [],
  selectedRoomFilter = 'all',
  onChangeRoomFilter,
  onSwitchViewMode,
  periods,
  onClickReservation,
}) => {
  const initialParts = referenceDate.split('-').map(Number);
  const [year, setYear] = useState<number>(initialParts[0] || 2026);
  const [month, setMonth] = useState<number>(initialParts[1] || 10);
  const [internalRoomFilter, setInternalRoomFilter] = useState<string>('all');

  const activeRoomFilter = onChangeRoomFilter ? selectedRoomFilter : internalRoomFilter;
  const setRoomFilter = (val: string) => {
    if (onChangeRoomFilter) {
      onChangeRoomFilter(val);
    } else {
      setInternalRoomFilter(val);
    }
  };

  const cells = useMemo(() => getMonthCalendarGrid(year, month), [year, month]);

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const activeRooms = useMemo(() => rooms.filter((r) => r.active), [rooms]);

  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--glass-divider)]">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">월간 특별실 예약 달력</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            전체보기 또는 특별실별 필터를 선택해 예약 분포를 확인하고, 날짜 클릭 시 해당 일자 시간표로 이동합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="이전 달"
              className="p-2 rounded-[12px] border border-[var(--glass-border-strong)] bg-[var(--glass-surface-subtle)] hover:bg-[var(--glass-surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-bold text-[var(--text-primary)] tabular-nums">
              {year}년 {month}월
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="다음 달"
              className="p-2 rounded-[12px] border border-[var(--glass-border-strong)] bg-[var(--glass-surface-subtle)] hover:bg-[var(--glass-surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const t = getTodayStr().split('-').map(Number);
                setYear(t[0]);
                setMonth(t[1]);
              }}
              className="px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] rounded-[12px] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-foreground)] transition-colors cursor-pointer"
            >
              오늘이 속한 달
            </button>
          </div>

          {onSwitchViewMode && (
            <GlassSegmentedTabs
              value="month"
              onChange={(mode) => {
                if (mode === 'day' || mode === 'week' || mode === 'semester') {
                  onSwitchViewMode(mode);
                }
              }}
              items={[
                { id: 'day', label: '일간 보기' },
                { id: 'week', label: '주간 보기' },
                { id: 'month', label: '월간 보기' },
                { id: 'semester', label: '학기별 보기' },
              ]}
            />
          )}
        </div>
      </div>

      {/* Special Room Filter Bar */}
      {activeRooms.length > 0 && (
        <div className="px-5 sm:px-6 py-3 bg-[var(--glass-surface-subtle)] border-b border-[var(--glass-divider)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[var(--text-secondary)] mr-1.5">특별실 필터:</span>
            <button
              type="button"
              onClick={() => setRoomFilter('all')}
              className={`px-3 py-1.5 rounded-[12px] text-xs font-bold transition-all cursor-pointer spatial-press whitespace-nowrap ${
                activeRoomFilter === 'all'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-[var(--accent-glow)] border border-white/20'
                  : 'bg-[var(--bg-surface-2)] border border-[var(--glass-border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              전체보기
            </button>
            {activeRooms.map((room) => {
              const c = ROOM_COLOR_PALETTE[room.colorKey] || ROOM_COLOR_PALETTE.purple;
              const isSelected = activeRoomFilter === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setRoomFilter(room.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] text-xs font-bold transition-all cursor-pointer spatial-press ${
                    isSelected
                      ? `${c.bg} ${c.border} ${c.text} shadow-xs font-extrabold border-2`
                      : 'bg-[var(--glass-surface-elevated)] border border-[var(--glass-border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${c.badgeBg}`} />
                  {room.name}
                </button>
              );
            })}
          </div>

          {activeRoomFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setRoomFilter('all')}
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              전체보기로 초기화
            </button>
          )}
        </div>
      )}

      {/* Weekday Header */}
      <div className="grid grid-cols-7 border-b border-[var(--glass-divider)] bg-[var(--glass-surface-subtle)]">
        {KOR_WEEKDAYS.map((day, idx) => (
          <div
            key={day}
            className={`py-2.5 text-center text-xs font-semibold ${
              idx === 0
                ? 'text-[var(--semantic-danger-text)]'
                : idx === 6
                ? 'text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {day}요일
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-[var(--glass-divider)]">
        {cells.map((cell) => {
          const dayRes = reservations.filter(
            (r) =>
              r.status === 'confirmed' &&
              r.date === cell.date &&
              (activeRoomFilter === 'all' || r.roomId === activeRoomFilter)
          );

          return (
            <div
              key={cell.date}
              onClick={() => onSelectDateToTimetable(cell.date)}
              className={`min-h-[116px] p-2 sm:p-2.5 transition-colors cursor-pointer hover:bg-[var(--glass-surface-hover)] calendar-day-cell ${
                !cell.isCurrentMonth ? 'bg-[var(--glass-surface-subtle)] opacity-45' : ''
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 text-xs font-bold rounded-[8px] tabular-nums ${
                    cell.isToday
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-[var(--accent-glow)]'
                      : cell.isWeekend
                      ? 'text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {cell.dayNumber}
                </span>
                {dayRes.length > 0 && (
                  <span className="text-[11px] font-bold text-[var(--accent-primary)] tabular-nums">
                    {dayRes.length}건
                  </span>
                )}
              </div>

              <div className="space-y-1">
                {dayRes.slice(0, 3).map((r) => {
                  const c = ROOM_COLOR_PALETTE[r.roomColor] || ROOM_COLOR_PALETTE.purple;
                  const periodLabel = formatPeriodRangeLabel(r.startPeriod, r.endPeriod, periods, false);
                  return (
                    <div
                      key={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClickReservation(r);
                      }}
                      title={`${r.roomName} · ${periodLabel} (${r.classLabel})`}
                      className={`px-1.5 py-1 rounded-[10px] border font-bold calendar-day-badge hover:opacity-90 transition-all ${c.bg} ${c.border} ${c.text}`}
                    >
                      <div className="flex items-center justify-between gap-1 leading-tight">
                        <span className="font-extrabold truncate text-xs">{r.roomName}</span>
                        <span className="shrink-0 font-bold tabular-nums text-[10px] opacity-95">
                          {periodLabel}
                        </span>
                      </div>
                      <div className="text-[11px] font-extrabold truncate leading-tight mt-0.5 opacity-95">
                        {r.classLabel}
                      </div>
                    </div>
                  );
                })}
                {dayRes.length > 3 && (
                  <div className="calendar-day-badge text-[var(--text-muted)] pl-1 font-semibold tabular-nums">
                    + {dayRes.length - 3}건 더보기
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 1-1. Semester Calendar View (학기별 예약 달력 - 1학기: 3~8월 / 2학기: 8~1월)
// ============================================================================
export const SemesterCalendarView: React.FC<{
  referenceDate: string;
  onSelectDateToTimetable: (dateStr: string) => void;
  reservations: Reservation[];
  rooms?: SpecialRoom[];
  selectedRoomFilter?: string;
  onChangeRoomFilter?: (roomId: string) => void;
  onSwitchViewMode?: (mode: 'day' | 'week' | 'month') => void;
  periods?: PeriodInfo[];
  onClickReservation: (r: Reservation) => void;
}> = ({
  referenceDate,
  onSelectDateToTimetable,
  reservations,
  rooms = [],
  selectedRoomFilter = 'all',
  onChangeRoomFilter,
  onSwitchViewMode,
  periods,
  onClickReservation,
}) => {
  const initialParts = referenceDate.split('-').map(Number);
  const refYear = initialParts[0] || 2026;
  const refMonth = initialParts[1] || 3;

  const defaultSchoolYear = refMonth === 1 || refMonth === 2 ? refYear - 1 : refYear;
  const defaultSemester: 1 | 2 = refMonth >= 3 && refMonth <= 8 ? 1 : 2;

  const [schoolYear, setSchoolYear] = useState<number>(defaultSchoolYear);
  const [semester, setSemester] = useState<1 | 2>(defaultSemester);
  const [internalRoomFilter, setInternalRoomFilter] = useState<string>('all');

  const activeRoomFilter = onChangeRoomFilter ? selectedRoomFilter : internalRoomFilter;
  const setRoomFilter = (val: string) => {
    if (onChangeRoomFilter) {
      onChangeRoomFilter(val);
    } else {
      setInternalRoomFilter(val);
    }
  };

  // 1학기: 3월 ~ 8월 (6개월) / 2학기: 8월 ~ 다음해 1월 (6개월)
  const semesterMonths = useMemo(() => {
    if (semester === 1) {
      return [
        { year: schoolYear, month: 3, label: `${schoolYear}년 3월` },
        { year: schoolYear, month: 4, label: `${schoolYear}년 4월` },
        { year: schoolYear, month: 5, label: `${schoolYear}년 5월` },
        { year: schoolYear, month: 6, label: `${schoolYear}년 6월` },
        { year: schoolYear, month: 7, label: `${schoolYear}년 7월` },
        { year: schoolYear, month: 8, label: `${schoolYear}년 8월` },
      ];
    } else {
      return [
        { year: schoolYear, month: 8, label: `${schoolYear}년 8월` },
        { year: schoolYear, month: 9, label: `${schoolYear}년 9월` },
        { year: schoolYear, month: 10, label: `${schoolYear}년 10월` },
        { year: schoolYear, month: 11, label: `${schoolYear}년 11월` },
        { year: schoolYear, month: 12, label: `${schoolYear}년 12월` },
        { year: schoolYear + 1, month: 1, label: `${schoolYear + 1}년 1월` },
      ];
    }
  }, [schoolYear, semester]);

  const activeRooms = useMemo(() => rooms.filter((r) => r.active), [rooms]);

  return (
    <div className="glass-panel overflow-hidden">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--glass-divider)]">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] tabular-nums">
            {schoolYear}학년도 {semester}학기 특별실 예약 달력
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {semester === 1
              ? '1학기(3월~8월) 전체 일정을 한눈에 확인하고 원하는 일자의 특별실 시간표로 바로 이동합니다.'
              : '2학기(8월~1월) 전체 일정을 한눈에 확인하고 원하는 일자의 특별실 시간표로 바로 이동합니다.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Semester Selector Pill (1학기 vs 2학기) */}
          <div className="flex items-center p-1 bg-[var(--glass-surface-subtle)] border border-[var(--glass-border-strong)] rounded-[16px] text-xs font-bold gap-1">
            <button
              type="button"
              onClick={() => setSemester(1)}
              className={`px-3 py-1.5 rounded-[12px] transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                semester === 1
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-[var(--accent-glow)] font-extrabold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              1학기 (3월~8월)
            </button>
            <button
              type="button"
              onClick={() => setSemester(2)}
              className={`px-3 py-1.5 rounded-[12px] transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                semester === 2
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-[var(--accent-glow)] font-extrabold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              2학기 (8월~1월)
            </button>
          </div>

          {/* School Year Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSchoolYear((y) => y - 1)}
              className="p-1.5 rounded-[10px] border border-[var(--glass-border-strong)] bg-[var(--glass-surface-subtle)] hover:bg-[var(--glass-surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
              title="이전 학년도"
              aria-label="이전 학년도"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-bold text-[var(--text-primary)] tabular-nums">
              {schoolYear}학년도
            </span>
            <button
              type="button"
              onClick={() => setSchoolYear((y) => y + 1)}
              className="p-1.5 rounded-[10px] border border-[var(--glass-border-strong)] bg-[var(--glass-surface-subtle)] hover:bg-[var(--glass-surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer"
              title="다음 학년도"
              aria-label="다음 학년도"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* View Mode Switcher */}
          {onSwitchViewMode && (
            <GlassSegmentedTabs
              value="semester"
              onChange={(mode) => {
                if (mode === 'day' || mode === 'week' || mode === 'month') {
                  onSwitchViewMode(mode);
                }
              }}
              items={[
                { id: 'day', label: '일간 보기' },
                { id: 'week', label: '주간 보기' },
                { id: 'month', label: '월간 보기' },
                { id: 'semester', label: '학기별 보기' },
              ]}
            />
          )}
        </div>
      </div>

      {/* Special Room Filter Bar */}
      {activeRooms.length > 0 && (
        <div className="px-5 sm:px-6 py-2.5 bg-[var(--glass-surface-subtle)] border-b border-[var(--glass-divider)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[var(--text-secondary)] mr-1.5">
              특별실 필터:
            </span>
            <button
              type="button"
              onClick={() => setRoomFilter('all')}
              className={`px-3 py-1 rounded-[12px] text-xs font-bold transition-all cursor-pointer spatial-press whitespace-nowrap ${
                activeRoomFilter === 'all'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-[var(--accent-glow)] border border-white/20'
                  : 'bg-[var(--bg-surface-2)] border border-[var(--glass-border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              전체보기
            </button>
            {activeRooms.map((room) => {
              const c = ROOM_COLOR_PALETTE[room.colorKey] || ROOM_COLOR_PALETTE.purple;
              const isSelected = activeRoomFilter === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setRoomFilter(room.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[12px] text-xs font-bold transition-all cursor-pointer spatial-press ${
                    isSelected
                      ? `${c.bg} ${c.border} ${c.text} shadow-xs font-extrabold border-2`
                      : 'bg-[var(--glass-surface-elevated)] border border-[var(--glass-border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${c.badgeBg}`} />
                  {room.name}
                </button>
              );
            })}
          </div>

          {activeRoomFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setRoomFilter('all')}
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              전체보기로 초기화
            </button>
          )}
        </div>
      )}

      {/* 2-Column Grid of Months for the Semester */}
      <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {semesterMonths.map((mObj) => (
          <SemesterMonthBlock
            key={`${mObj.year}-${mObj.month}`}
            year={mObj.year}
            month={mObj.month}
            title={mObj.label}
            reservations={reservations}
            activeRoomFilter={activeRoomFilter}
            periods={periods}
            onSelectDateToTimetable={onSelectDateToTimetable}
            onClickReservation={onClickReservation}
          />
        ))}
      </div>
    </div>
  );
};

// Sub-component: A single month block inside Semester Calendar
const SemesterMonthBlock: React.FC<{
  year: number;
  month: number;
  title: string;
  reservations: Reservation[];
  activeRoomFilter: string;
  periods?: PeriodInfo[];
  onSelectDateToTimetable: (dateStr: string) => void;
  onClickReservation: (r: Reservation) => void;
}> = ({
  year,
  month,
  title,
  reservations,
  activeRoomFilter,
  periods,
  onSelectDateToTimetable,
  onClickReservation,
}) => {
  const cells = useMemo(() => getMonthCalendarGrid(year, month), [year, month]);

  const monthTotalCount = useMemo(() => {
    return reservations.filter((r) => {
      if (r.status !== 'confirmed') return false;
      if (activeRoomFilter !== 'all' && r.roomId !== activeRoomFilter) return false;
      const parts = r.date.split('-').map(Number);
      return parts[0] === year && parts[1] === month;
    }).length;
  }, [reservations, activeRoomFilter, year, month]);

  return (
    <div className="glass-panel-subtle p-4 flex flex-col">
      {/* Month Card Title */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-divider)] mb-2">
        <h3 className="text-sm font-extrabold text-[var(--text-primary)] tracking-tight tabular-nums">
          {title}
        </h3>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--accent-soft)] text-[var(--accent-primary)] border border-[var(--accent-soft-border)] tabular-nums">
          총 {monthTotalCount}건 예약
        </span>
      </div>

      {/* Weekday Header */}
      <div className="grid grid-cols-7 border-b border-[var(--glass-divider)] pb-1.5 mb-1.5 text-center text-[11px] font-semibold">
        {KOR_WEEKDAYS.map((day, idx) => (
          <div
            key={day}
            className={
              idx === 0
                ? 'text-[var(--semantic-danger-text)]'
                : idx === 6
                ? 'text-[var(--accent-primary)]'
                : 'text-[var(--text-muted)]'
            }
          >
            {day}
          </div>
        ))}
      </div>

      {/* Grid of days */}
      <div className="grid grid-cols-7 gap-1 flex-1">
        {cells.map((cell) => {
          const dayRes = cell.isCurrentMonth
            ? reservations.filter(
                (r) =>
                  r.status === 'confirmed' &&
                  r.date === cell.date &&
                  (activeRoomFilter === 'all' || r.roomId === activeRoomFilter)
              )
            : [];

          return (
            <div
              key={cell.date}
              onClick={() => {
                if (cell.isCurrentMonth) {
                  onSelectDateToTimetable(cell.date);
                }
              }}
              className={`min-h-[72px] p-0.5 sm:p-1 rounded-[12px] border flex flex-col transition-all calendar-day-cell ${
                !cell.isCurrentMonth
                  ? 'opacity-20 border-transparent bg-transparent pointer-events-none'
                  : 'bg-[var(--glass-surface-elevated)] border-[var(--glass-border-strong)] hover:border-[var(--accent-primary)] hover:shadow-xs cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-bold tabular-nums px-1 rounded ${
                    cell.isToday
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                      : cell.isWeekend
                      ? 'text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {cell.dayNumber}
                </span>
                {dayRes.length > 0 && (
                  <span className="text-[10px] font-extrabold text-[var(--accent-primary)] tabular-nums">
                    {dayRes.length}
                  </span>
                )}
              </div>

              {/* Adaptive Badges preview */}
              <div className="mt-1 space-y-0.5 overflow-hidden flex-1">
                {dayRes.slice(0, 2).map((r) => {
                  const c = ROOM_COLOR_PALETTE[r.roomColor] || ROOM_COLOR_PALETTE.purple;
                  const pLabel = formatPeriodRangeLabel(r.startPeriod, r.endPeriod, periods, false);
                  const compactPeriod = (() => {
                    if (r.startPeriod === r.endPeriod) {
                      return r.startPeriod === 7 ? '점심' : `${r.startPeriod}교시`;
                    }
                    if (r.startPeriod !== 7 && r.endPeriod !== 7) {
                      return `${Math.min(r.startPeriod, r.endPeriod)}~${Math.max(r.startPeriod, r.endPeriod)}교시`;
                    }
                    const sText = r.startPeriod === 7 ? '점심' : `${r.startPeriod}교시`;
                    const eText = r.endPeriod === 7 ? '점심' : `${r.endPeriod}교시`;
                    return `${sText}~${eText}`;
                  })();
                  return (
                    <div
                      key={r.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClickReservation(r);
                      }}
                      title={`${r.roomName} · ${pLabel} (${r.classLabel})`}
                      className={`px-1 py-0.5 rounded font-bold border flex flex-wrap items-center justify-between gap-x-0.5 gap-y-0 min-w-0 semester-day-badge ${c.bg} ${c.border} ${c.text}`}
                    >
                      <span className="break-keep">{r.roomName}</span>
                      <span className="shrink-0 tabular-nums semester-day-badge-period">{compactPeriod}</span>
                    </div>
                  );
                })}
                {dayRes.length > 2 && (
                  <div className="text-[10px] text-[var(--text-muted)] pl-0.5 font-bold tabular-nums">
                    +{dayRes.length - 2}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 2. Reservation List View (전체 예약 목록 / 반복 예약 / 내 예약)
// ============================================================================
export const ReservationListView: React.FC<{
  mode: 'all' | 'recurring' | 'my';
  reservations: Reservation[];
  rooms: SpecialRoom[];
  periods?: PeriodInfo[];
  initialSearch?: string;
  currentUser?: AppUser | null;
  onLogin?: () => void;
  onOpenNewModal: (recurring?: boolean) => void;
  onSelectReservation: (r: Reservation) => void;
  onSuccessMessage?: (msg: string) => void;
}> = ({
  mode,
  reservations,
  rooms,
  periods,
  initialSearch = '',
  currentUser,
  onLogin,
  onOpenNewModal,
  onSelectReservation,
  onSuccessMessage,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'cancelled'>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showSelectDeleteModal, setShowSelectDeleteModal] = useState<boolean>(false);
  const [modalSearchQuery, setModalSearchQuery] = useState<string>('');

  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState<boolean>(false);
  const [delType, setDelType] = useState<'sample' | 'before' | 'range' | 'all'>('sample');
  const [delBeforeDate, setDelBeforeDate] = useState<string>(getTodayStr());
  const [delStartDate, setDelStartDate] = useState<string>(getTodayStr());
  const [delEndDate, setDelEndDate] = useState<string>(getTodayStr());
  const [deleting, setDeleting] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 15;

  const filtered = useMemo(() => {
    return reservations
      .filter((r) => {
        if (mode === 'recurring' && !r.seriesId && !r.recurrenceSummary) return false;
        if (mode === 'my') {
          if (!currentUser || currentUser.uid === 'sindong_admin_default' || !currentUser.email) {
            return false;
          }
          const isMine =
            (r.userId && r.userId === currentUser.uid) ||
            (r.userEmail && r.userEmail.toLowerCase() === (currentUser.email || '').toLowerCase()) ||
            (r.userName && currentUser.displayName && r.userName.trim() === currentUser.displayName.trim());
          if (!isMine) return false;
        }
        if (selectedRoomFilter !== 'all' && r.roomId !== selectedRoomFilter) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (dateFilter && r.date !== dateFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const match =
            r.roomName.toLowerCase().includes(q) ||
            r.userName.toLowerCase().includes(q) ||
            r.classLabel.toLowerCase().includes(q) ||
            r.date.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.startPeriod - b.startPeriod;
      });
  }, [reservations, mode, selectedRoomFilter, statusFilter, dateFilter, searchQuery, currentUser]);

  useEffect(() => {
    setCurrentPage(1);
  }, [mode, searchQuery, selectedRoomFilter, statusFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage]);

  useEffect(() => {
    const existingIds = new Set(reservations.map((r) => r.id));
    setSelectedIds((prev) => prev.filter((id) => existingIds.has(id)));
  }, [reservations]);

  const modalFilteredReservations = useMemo(() => {
    if (!modalSearchQuery.trim()) return filtered;
    const q = modalSearchQuery.trim().toLowerCase();
    return filtered.filter(
      (r) =>
        r.roomName.toLowerCase().includes(q) ||
        r.classLabel.toLowerCase().includes(q) ||
        r.date.includes(q) ||
        (r.recurrenceSummary && r.recurrenceSummary.toLowerCase().includes(q))
    );
  }, [filtered, modalSearchQuery]);

  const isAllFilteredSelected =
    filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (isAllFilteredSelected) {
      const filteredIdSet = new Set(filtered.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const combined = new Set([...selectedIds, ...filtered.map((r) => r.id)]);
      setSelectedIds(Array.from(combined));
    }
  };

  const toggleSelectAllModalFiltered = () => {
    const allModalSelected =
      modalFilteredReservations.length > 0 &&
      modalFilteredReservations.every((r) => selectedIds.includes(r.id));
    if (allModalSelected) {
      const modalIdSet = new Set(modalFilteredReservations.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !modalIdSet.has(id)));
    } else {
      const combined = new Set([
        ...selectedIds,
        ...modalFilteredReservations.map((r) => r.id),
      ]);
      setSelectedIds(Array.from(combined));
    }
  };

  const handleExecuteSelectedDelete = async () => {
    const targetList = reservations.filter((r) => selectedIds.includes(r.id));
    if (targetList.length === 0) return;
    setDeleting(true);
    try {
      const count = await deleteReservationsByIds(targetList);
      onSuccessMessage?.(`선택 삭제 완료: 선택한 ${count}건의 예약이 삭제되었습니다.`);
      setSelectedIds([]);
      setShowSelectDeleteModal(false);
    } catch {
      onSuccessMessage?.('선택 예약 삭제 도중 오류가 발생했습니다.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExecuteBulkDelete = async () => {
    setDeleting(true);
    try {
      let count = 0;
      if (delType === 'sample') {
        const res = await resetInitialSampleData(false);
        count = res.resDeleted;
      } else if (delType === 'all') {
        count = await deleteReservationsByRange({ deleteAll: true });
      } else if (delType === 'before') {
        count = await deleteReservationsByRange({ beforeDate: delBeforeDate });
      } else if (delType === 'range') {
        count = await deleteReservationsByRange({ startDate: delStartDate, endDate: delEndDate });
      }
      onSuccessMessage?.(`예약 기록 삭제 완료: 총 ${count}건의 예약이 서버에서 삭제되었습니다.`);
      setShowBulkDeleteModal(false);
    } catch {
      onSuccessMessage?.('삭제 도중 오류가 발생했습니다.');
    } finally {
      setDeleting(false);
    }
  };

  const title =
    mode === 'recurring'
      ? '반복 및 연속 예약 목록'
      : mode === 'my'
      ? '내 예약 모아보기'
      : '전체 특별실 예약 목록';

  const teacherLabel = useMemo(() => {
    if (!currentUser) return '선생님';
    const name = currentUser.displayName?.trim() || '';
    const emailPrefix = currentUser.email ? currentUser.email.split('@')[0].toLowerCase() : '';
    if (name && !name.includes('@') && name.toLowerCase() !== emailPrefix && name !== 'admin') {
      return `${name} 선생님`;
    }
    return '선생님';
  }, [currentUser]);

  const subtitle =
    mode === 'my'
      ? currentUser?.uid === 'sindong_admin_default'
        ? '구글 로그인으로 연동시 활성화 됩니다.'
        : `${teacherLabel}의 특별실 예약 현황입니다.`
      : '예약 항목을 체크하여 선택 삭제하거나, 클릭하여 상세 내역 확인 및 수정을 진행합니다.';

  return (
    <div className="glass-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--glass-divider)]">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">{title}</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GlassButton
            type="button"
            variant="danger"
            size="sm"
            onClick={() => {
              setModalSearchQuery('');
              setShowSelectDeleteModal(true);
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{selectedIds.length > 0 ? `선택 삭제 (${selectedIds.length}건)` : '선택 삭제'}</span>
          </GlassButton>
          <GlassButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowBulkDeleteModal(true)}
          >
            <Trash2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>기간/전체 일괄 삭제</span>
          </GlassButton>
          <GlassButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => onOpenNewModal(mode === 'recurring')}
          >
            {mode === 'recurring' ? <Repeat className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{mode === 'recurring' ? '새 반복 예약 등록' : '새 예약 등록'}</span>
          </GlassButton>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 px-5 sm:px-6 py-3.5 bg-[var(--glass-surface-subtle)] border-b border-[var(--glass-divider)]">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <GlassInput
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="특별실, 학급, 날짜 검색..."
            className="pl-9 py-2 text-xs"
          />
        </div>

        <GlassSelect
          value={selectedRoomFilter}
          onChange={(e) => setSelectedRoomFilter(e.target.value)}
          className="py-2 text-xs"
        >
          <option value="all">모든 특별실</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </GlassSelect>

        <GlassInput
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="py-2 text-xs tabular-nums"
        />

        <GlassSegmentedTabs
          className="w-full grid grid-cols-3"
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { id: 'all', label: '전체' },
            { id: 'confirmed', label: '예약확정' },
            { id: 'cancelled', label: '취소내역' },
          ]}
        />
      </div>

      {/* Active Selection Banner */}
      {selectedIds.length > 0 && (
        <div className="px-6 py-2.5 bg-[var(--semantic-danger-bg)] border-b border-[var(--semantic-danger-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[var(--semantic-danger-text)] tabular-nums">
              현재 {selectedIds.length}개의 예약이 선택되었습니다.
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[var(--text-muted)] underline hover:text-[var(--text-primary)] cursor-pointer"
            >
              선택 해제
            </button>
          </div>
          <GlassButton
            type="button"
            variant="danger"
            size="sm"
            disabled={deleting}
            onClick={handleExecuteSelectedDelete}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deleting ? '삭제 중...' : `선택한 ${selectedIds.length}건 바로 삭제`}</span>
          </GlassButton>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--glass-divider)] text-[11px] font-semibold text-[var(--text-muted)] bg-[var(--glass-surface-subtle)]">
              <th className="py-3 pl-5 pr-2 w-10">
                <input
                  type="checkbox"
                  checked={isAllFilteredSelected}
                  onChange={toggleSelectAllFiltered}
                  title="전체 선택/해제"
                  className="w-4 h-4 rounded border-[var(--glass-border-strong)] accent-[var(--accent-primary)] cursor-pointer"
                />
              </th>
              <th className="py-3 px-4">예약 날짜</th>
              <th className="py-3 px-4">교시</th>
              <th className="py-3 px-4">특별실</th>
              <th className="py-3 px-4">예약 학급 / 대상</th>
              <th className="py-3 px-4">반복 정보</th>
              <th className="py-3 px-4">상태</th>
              <th className="py-3 px-4 text-right">관리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--glass-divider)] text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-6">
                  {mode === 'my' && (!currentUser || currentUser.uid === 'sindong_admin_default' || !currentUser.email) ? (
                    <GlassEmptyState
                      icon={<CalendarX2 className="w-6 h-6" />}
                      title="Google 계정 로그인 시 내 예약이 표시됩니다"
                      description="구글 로그인으로 연동하면 본인이 등록한 특별실 예약 내역만 모아서 관리할 수 있습니다."
                      actionLabel={onLogin ? 'Google 로그인하기' : undefined}
                      onAction={onLogin}
                    />
                  ) : (
                    <GlassEmptyState
                      icon={<CalendarX2 className="w-6 h-6" />}
                      title="조건에 해당하는 특별실 예약 내역이 없습니다"
                      description="검색어나 필터를 초기화하거나 새 특별실 예약을 등록해보세요."
                      actionLabel="새 예약 등록"
                      onAction={() => onOpenNewModal(mode === 'recurring')}
                    />
                  )}
                </td>
              </tr>
            ) : (
              paginatedRows.map((r) => {
                const c = ROOM_COLOR_PALETTE[r.roomColor] || ROOM_COLOR_PALETTE.purple;
                const isChecked = selectedIds.includes(r.id);
                return (
                  <tr
                    key={r.id}
                    onClick={() => onSelectReservation(r)}
                    className={`cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)]'
                        : 'hover:bg-[var(--glass-surface-hover)]'
                    }`}
                  >
                    <td
                      className="py-3 pl-5 pr-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectOne(r.id);
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        className="w-4 h-4 rounded border-[var(--glass-border-strong)] accent-[var(--accent-primary)] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-4 font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                      {r.date}
                    </td>
                    <td className="py-3 px-4 font-bold text-[var(--accent-primary)] tabular-nums whitespace-nowrap">
                      {formatPeriodRangeLabel(r.startPeriod, r.endPeriod, periods, true)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 font-bold ${c.text}`}>
                        <span className={`w-2.5 h-2.5 rounded-full ${c.badgeBg}`} />
                        {r.roomName}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[var(--text-primary)] whitespace-nowrap">
                      <span className="font-bold">{r.classLabel}</span>
                    </td>
                    <td className="py-3 px-4 text-[var(--text-muted)] whitespace-nowrap">
                      {r.recurrenceSummary ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] px-2 py-0.5 rounded-[8px]">
                          <Repeat className="w-3 h-3" />
                          {r.recurrenceSummary}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[var(--text-muted)]">단일 예약</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-[8px] ${
                          r.status === 'confirmed'
                            ? 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success-text)] border border-[var(--semantic-success-border)]'
                            : 'bg-[var(--glass-surface-subtle)] text-[var(--text-muted)] line-through'
                        }`}
                      >
                        {r.status === 'confirmed' ? '예약확정' : '취소완료'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectReservation(r);
                        }}
                        className="px-3 py-1 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)] rounded-[10px] transition-colors cursor-pointer"
                      >
                        상세 / 수정
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {filtered.length > 0 && (
        <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--glass-divider)] bg-[var(--glass-surface-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-[var(--text-muted)] font-medium tabular-nums">
            전체 <span className="font-bold text-[var(--text-primary)]">{filtered.length}</span>건 중{' '}
            <span className="font-bold text-[var(--text-primary)]">
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)}
            </span>
            건 표시
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="이전 페이지"
                className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] px-2 rounded-[10px] border border-[var(--glass-border-strong)] bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 font-bold text-[var(--text-primary)] tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="다음 페이지"
                className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] px-2 rounded-[10px] border border-[var(--glass-border-strong)] bg-[var(--bg-surface-2)] text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive Select & Delete Modal */}
      <GlassModal
        isOpen={showSelectDeleteModal}
        onClose={() => setShowSelectDeleteModal(false)}
        maxWidthClass="max-w-2xl"
      >
        <div className="flex flex-col max-h-[85vh]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-divider)]">
            <div className="flex items-center gap-2 text-[var(--semantic-danger-text)]">
              <Trash2 className="w-5 h-5" />
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  예약 선택 삭제 ({mode === 'recurring' ? '반복 예약 현황' : '전체 예약 목록'})
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  삭제할 기존 예약 항목들을 체크한 뒤 하단의 [선택 항목 삭제 실행] 버튼을 눌러주세요.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSelectDeleteModal(false)}
              aria-label="닫기"
              className="p-1.5 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-6 py-3 bg-[var(--glass-surface-subtle)] border-b border-[var(--glass-divider)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    modalFilteredReservations.length > 0 &&
                    modalFilteredReservations.every((r) => selectedIds.includes(r.id))
                  }
                  onChange={toggleSelectAllModalFiltered}
                  className="w-4 h-4 rounded accent-[var(--semantic-danger-text)] cursor-pointer"
                />
                <span className="tabular-nums">목록 전체 선택 ({modalFilteredReservations.length}건)</span>
              </label>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
                >
                  전체 선택 해제
                </button>
              )}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <GlassInput
                type="text"
                value={modalSearchQuery}
                onChange={(e) => setModalSearchQuery(e.target.value)}
                placeholder="특별실, 학급, 날짜로 빠른 필터..."
                className="pl-8 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--glass-divider)] px-6">
            {modalFilteredReservations.length === 0 ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                선택 가능한 예약 내역이 없습니다.
              </div>
            ) : (
              modalFilteredReservations.map((r) => {
                const isChecked = selectedIds.includes(r.id);
                const c = ROOM_COLOR_PALETTE[r.roomColor] || ROOM_COLOR_PALETTE.purple;
                return (
                  <label
                    key={r.id}
                    className={`py-3 px-3 -mx-3 flex items-center justify-between gap-3 cursor-pointer rounded-[12px] transition-colors ${
                      isChecked ? 'bg-[var(--semantic-danger-bg)]' : 'hover:bg-[var(--glass-surface-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectOne(r.id)}
                        className="w-4 h-4 rounded accent-[var(--semantic-danger-text)] cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[var(--text-primary)] tabular-nums">
                            {r.date}
                          </span>
                          <span className="text-xs font-bold text-[var(--accent-primary)] tabular-nums">
                            {formatPeriodRangeLabel(r.startPeriod, r.endPeriod, periods, true)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-[8px] border ${c.bg} ${c.border} ${c.text}`}
                          >
                            <span className={`w-2 h-2 rounded-full ${c.badgeBg}`} />
                            {r.roomName}
                          </span>
                          <span className="text-xs font-bold text-[var(--text-primary)]">
                            {r.classLabel}
                          </span>
                        </div>
                        {r.recurrenceSummary && (
                          <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1">
                            <Repeat className="w-3 h-3 text-[var(--accent-primary)]" />
                            {r.recurrenceSummary}
                          </div>
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2 py-0.5 text-[11px] font-semibold rounded-[8px] ${
                        isChecked
                          ? 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger-text)] font-bold'
                          : 'bg-[var(--glass-surface-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {isChecked ? '삭제 선택됨' : '미선택'}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div className="px-6 py-4 border-t border-[var(--glass-divider)] bg-[var(--glass-surface-subtle)] flex items-center justify-between gap-3">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              선택된 예약:{' '}
              <span className="font-extrabold text-[var(--semantic-danger-text)] tabular-nums">
                {selectedIds.length}건
              </span>
            </div>
            <div className="flex items-center gap-2">
              <GlassButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowSelectDeleteModal(false)}
              >
                취소
              </GlassButton>
              <GlassButton
                type="button"
                variant="danger"
                size="sm"
                disabled={deleting || selectedIds.length === 0}
                onClick={handleExecuteSelectedDelete}
              >
                {deleting
                  ? '서버 삭제 진행 중...'
                  : `선택 항목 삭제 실행 (${selectedIds.length}건)`}
              </GlassButton>
            </div>
          </div>
        </div>
      </GlassModal>

      {/* Bulk Delete Modal */}
      <GlassModal
        isOpen={showBulkDeleteModal}
        onClose={() => setShowBulkDeleteModal(false)}
        maxWidthClass="max-w-md"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-divider)]">
            <div className="flex items-center gap-2 text-[var(--semantic-danger-text)]">
              <Trash2 className="w-5 h-5" />
              <h3 className="text-base font-bold text-[var(--text-primary)]">기간/전체 예약 일괄 삭제</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowBulkDeleteModal(false)}
              aria-label="닫기"
              className="p-1.5 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            서버(Firestore)에 등록되어 있는 기존 예약 데이터 및 시간표 잠금을 조건별로 일괄 삭제합니다.
          </p>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-[var(--text-primary)]">삭제 범위 선택</label>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 p-2.5 rounded-[14px] border border-[var(--semantic-warning-border)] bg-[var(--semantic-warning-bg)] cursor-pointer">
                <input
                  type="radio"
                  name="delType"
                  checked={delType === 'sample'}
                  onChange={() => setDelType('sample')}
                  className="accent-[var(--semantic-warning-text)]"
                />
                <div>
                  <div className="font-bold text-[var(--semantic-warning-text)]">기본 예시 자료만 삭제 (demo_res_*)</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    초기 설치 시 자동 생성된 예시 예약과 예시 공지사항만 삭제합니다.
                  </div>
                </div>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-[14px] glass-panel-subtle cursor-pointer hover:bg-[var(--glass-surface-hover)]">
                <input
                  type="radio"
                  name="delType"
                  checked={delType === 'before'}
                  onChange={() => setDelType('before')}
                  className="accent-[var(--accent-primary)]"
                />
                <div>
                  <div className="font-bold text-[var(--text-primary)]">특정 날짜 이전 내역 삭제</div>
                  <div className="text-[11px] text-[var(--text-muted)]">지난 날짜의 오래된 예약을 정리합니다.</div>
                </div>
              </label>

              {delType === 'before' && (
                <div className="pl-7 pr-2 pb-2">
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                    기준 날짜 이전 (해당 날짜 미포함 삭제)
                  </label>
                  <GlassInput
                    type="date"
                    value={delBeforeDate}
                    onChange={(e) => setDelBeforeDate(e.target.value)}
                    className="py-1.5 text-xs tabular-nums"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 p-2.5 rounded-[14px] glass-panel-subtle cursor-pointer hover:bg-[var(--glass-surface-hover)]">
                <input
                  type="radio"
                  name="delType"
                  checked={delType === 'range'}
                  onChange={() => setDelType('range')}
                  className="accent-[var(--accent-primary)]"
                />
                <div>
                  <div className="font-bold text-[var(--text-primary)]">특정 기간 예약 삭제</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    지정한 시작일~종료일 사이의 예약을 삭제합니다.
                  </div>
                </div>
              </label>

              {delType === 'range' && (
                <div className="pl-7 pr-2 pb-2 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">시작일</label>
                    <GlassInput
                      type="date"
                      value={delStartDate}
                      onChange={(e) => setDelStartDate(e.target.value)}
                      className="py-1 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">종료일</label>
                    <GlassInput
                      type="date"
                      value={delEndDate}
                      onChange={(e) => setDelEndDate(e.target.value)}
                      className="py-1 text-xs tabular-nums"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 p-2.5 rounded-[14px] border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] cursor-pointer">
                <input
                  type="radio"
                  name="delType"
                  checked={delType === 'all'}
                  onChange={() => setDelType('all')}
                  className="accent-[var(--semantic-danger-text)]"
                />
                <div>
                  <div className="font-bold text-[var(--semantic-danger-text)]">전체 예약 일괄 삭제</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    등록된 모든 예약 및 시간표 잠금을 초기화합니다.
                  </div>
                </div>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--glass-divider)]">
            <GlassButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowBulkDeleteModal(false)}
            >
              취소
            </GlassButton>
            <GlassButton
              type="button"
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={handleExecuteBulkDelete}
            >
              {deleting ? '서버 삭제 진행 중...' : '선택 범위 삭제 실행'}
            </GlassButton>
          </div>
        </div>
      </GlassModal>
    </div>
  );
};

// ============================================================================
// 3. Special Room Directory & Management (특별실 목록 / 특별실 관리)
// ============================================================================
export const RoomDirectoryAndManageView: React.FC<{
  isManageMode: boolean;
  rooms: SpecialRoom[];
  reservations: Reservation[];
  periods: PeriodInfo[];
  referenceDate: string;
  onQuickReserveRoom: (roomId: string, date?: string, period?: number) => void;
  onSelectReservation: (r: Reservation) => void;
  onSuccessMessage: (msg: string) => void;
}> = ({
  isManageMode,
  rooms,
  onQuickReserveRoom,
  onSuccessMessage,
}) => {
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.id || '');
  const [editingRoom, setEditingRoom] = useState<Partial<SpecialRoom> | null>(null);
  const [isNewRoom, setIsNewRoom] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [roomToDelete, setRoomToDelete] = useState<SpecialRoom | null>(null);
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || rooms[0];

  const handleConfirmDeleteRoom = async (target: SpecialRoom) => {
    setDeletingRoomId(target.id);
    try {
      await deleteSpecialRoom(target.id, target.name);
      if (editingRoom?.id === target.id) {
        setEditingRoom(null);
      }
      if (selectedRoomId === target.id) {
        const remaining = rooms.filter((r) => r.id !== target.id);
        setSelectedRoomId(remaining[0]?.id || '');
      }
      onSuccessMessage(`'${target.name}' 특별실이 삭제되었습니다.`);
      setRoomToDelete(null);
    } catch (err) {
      onSuccessMessage(err instanceof Error ? err.message : '특별실 삭제 실패');
    } finally {
      setDeletingRoomId(null);
    }
  };

  const startCreateNewRoom = () => {
    setIsNewRoom(true);
    setEditingRoom({
      id: `room_custom_${Date.now()}`,
      name: '',
      category: '과학',
      colorKey: 'purple',
      location: '본관 동편',
      floor: '2층',
      capacity: 30,
      availablePeriods: [1, 2, 3, 4, 7, 5, 6],
      equipment: '',
      managerName: '담당교사',
      guidelines: '',
      active: true,
    });
  };

  const startEditRoom = (room: SpecialRoom) => {
    setIsNewRoom(false);
    setEditingRoom({ ...room });
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom || !editingRoom.name?.trim()) return;
    setSaving(true);
    try {
      await saveSpecialRoom({
        room: {
          id: editingRoom.id || `room_${Date.now()}`,
          name: editingRoom.name.trim(),
          category: editingRoom.category || '기타',
          colorKey: (editingRoom.colorKey || 'purple') as RoomColorKey,
          location: editingRoom.location || '본관',
          floor: editingRoom.floor || '2층',
          capacity: Number(editingRoom.capacity) || 30,
          availablePeriods: editingRoom.availablePeriods || [1, 2, 3, 4, 7, 5, 6],
          equipment: editingRoom.equipment || '',
          managerName: editingRoom.managerName || '담당교사',
          guidelines: editingRoom.guidelines || '',
          active: editingRoom.active !== false,
        },
        isNew: isNewRoom,
      });
      onSuccessMessage(
        `${editingRoom.name} 특별실 정보가 ${isNewRoom ? '등록' : '수정'}되었습니다.`
      );
      setEditingRoom(null);
    } catch (err) {
      onSuccessMessage(err instanceof Error ? err.message : '특별실 저장 실패');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--glass-divider)]">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {isManageMode ? '특별실 등록 및 설정 관리' : '전주신동초 특별실 안내 및 시설 목록'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              각 특별실의 위치, 수용 정원, 보유 교구 비품, 담당 교사 정보를 확인하고 관리합니다.
            </p>
          </div>
          {isManageMode && (
            <GlassButton type="button" variant="primary" size="sm" onClick={startCreateNewRoom}>
              <Plus className="w-3.5 h-3.5" />
              <span>새 특별실 추가</span>
            </GlassButton>
          )}
        </div>

        {/* Room Editor Form */}
        {editingRoom && (
          <form
            onSubmit={handleSaveRoom}
            className="mt-4 p-5 rounded-[18px] glass-panel-subtle space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {isNewRoom ? '새 특별실 등록' : `${editingRoom.name} 정보 수정`}
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                기존 예약 이력이 있는 특별실은 비활성화 옵션을 활용하세요.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  특별실 이름
                </label>
                <GlassInput
                  type="text"
                  required
                  value={editingRoom.name || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, name: e.target.value })}
                  placeholder="예: AI 정보화실"
                  className="py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  분류
                </label>
                <GlassSelect
                  value={editingRoom.category || '기타'}
                  onChange={(e) => setEditingRoom({ ...editingRoom, category: e.target.value })}
                  className="py-2 text-xs"
                >
                  <option value="과학">과학</option>
                  <option value="정보">정보</option>
                  <option value="예체능">예체능</option>
                  <option value="독서">독서</option>
                  <option value="체육">체육</option>
                  <option value="돌봄">돌봄</option>
                  <option value="기타">기타</option>
                </GlassSelect>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  표시 색상
                </label>
                <GlassSelect
                  value={editingRoom.colorKey || 'purple'}
                  onChange={(e) =>
                    setEditingRoom({ ...editingRoom, colorKey: e.target.value as RoomColorKey })
                  }
                  className="py-2 text-xs"
                >
                  <option value="purple">보라색 (Purple)</option>
                  <option value="blue">파란색 (Blue)</option>
                  <option value="teal">청록색 (Teal)</option>
                  <option value="emerald">민트/초록 (Emerald)</option>
                  <option value="amber">주황/호박색 (Amber)</option>
                  <option value="rose">장미색 (Rose)</option>
                  <option value="indigo">남색 (Indigo)</option>
                  <option value="cyan">시안 (Cyan)</option>
                </GlassSelect>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  위치 및 층수
                </label>
                <GlassInput
                  type="text"
                  value={editingRoom.location || ''}
                  onChange={(e) => setEditingRoom({ ...editingRoom, location: e.target.value })}
                  placeholder="예: 본관 3층 동편"
                  className="py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  수용 정원 (명)
                </label>
                <GlassInput
                  type="number"
                  min={1}
                  value={editingRoom.capacity || 30}
                  onChange={(e) =>
                    setEditingRoom({ ...editingRoom, capacity: Number(e.target.value) })
                  }
                  className="py-2 text-xs tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  담당 교사 성명
                </label>
                <GlassInput
                  type="text"
                  value={editingRoom.managerName || ''}
                  onChange={(e) =>
                    setEditingRoom({ ...editingRoom, managerName: e.target.value })
                  }
                  placeholder="예: 과학부장"
                  className="py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                  보유 비품 및 교구
                </label>
                <GlassInput
                  type="text"
                  value={editingRoom.equipment || ''}
                  onChange={(e) =>
                    setEditingRoom({ ...editingRoom, equipment: e.target.value })
                  }
                  placeholder="예: 전자칠판, 크롬북 30대"
                  className="py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingRoom.active !== false}
                  onChange={(e) => setEditingRoom({ ...editingRoom, active: e.target.checked })}
                  className="rounded accent-[var(--accent-primary)]"
                />
                시간표에 예약 가능 상태로 활성화
              </label>

              <div className="flex items-center gap-2">
                <GlassButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingRoom(null)}
                >
                  취소
                </GlassButton>
                <GlassButton type="submit" variant="primary" size="sm" disabled={saving}>
                  {saving ? '저장 중...' : '저장 완료'}
                </GlassButton>
              </div>
            </div>
          </form>
        )}

        {/* Room Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {rooms.map((room) => {
            const c = ROOM_COLOR_PALETTE[room.colorKey] || ROOM_COLOR_PALETTE.purple;
            const isSelected = room.id === selectedRoom?.id;
            return (
              <div
                key={room.id}
                onClick={() => setSelectedRoomId(room.id)}
                className={`p-4 rounded-[20px] border transition-all cursor-pointer relative spatial-hover ${
                  isSelected
                    ? 'border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)] shadow-[var(--shadow-glass)]'
                    : 'glass-panel-subtle hover:border-[var(--accent-primary)]'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${c.badgeBg}`} />
                    <h3 className="font-bold text-sm text-[var(--text-primary)]">{room.name}</h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-[8px] ${
                      room.active
                        ? 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success-text)] border border-[var(--semantic-success-border)]'
                        : 'bg-[var(--glass-surface-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {room.active ? '예약가능' : '비활성'}
                  </span>
                </div>

                <div className="mt-2.5 space-y-1 text-xs text-[var(--text-muted)]">
                  <div>
                    위치: <span className="text-[var(--text-primary)] font-medium">{room.location}</span>
                  </div>
                  <div className="tabular-nums">
                    정원: <span className="text-[var(--text-primary)] font-medium">{room.capacity}명</span> · 담당:{' '}
                    <span className="text-[var(--text-primary)] font-medium">{room.managerName}</span>
                  </div>
                  {room.equipment && (
                    <div className="truncate">
                      비품: <span className="text-[var(--text-primary)] font-medium">{room.equipment}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--glass-divider)] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickReserveRoom(room.id);
                    }}
                    className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    + 예약하기
                  </button>

                  {isManageMode && (
                    <div className="flex items-center gap-1.5">
                      <GlassButton
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={deletingRoomId === room.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setRoomToDelete(room);
                        }}
                        title="특별실 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>삭제</span>
                      </GlassButton>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditRoom(room);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-primary)] bg-[var(--accent-soft)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-foreground)] border border-[var(--accent-soft-border)] rounded-[10px] transition-colors cursor-pointer"
                        title="특별실 정보 수정"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>수정</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Room Deletion Confirmation Modal */}
      <GlassModal
        isOpen={Boolean(roomToDelete)}
        onClose={() => setRoomToDelete(null)}
        maxWidthClass="max-w-sm"
      >
        {roomToDelete && (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[var(--semantic-danger-text)]">
              <div className="w-9 h-9 rounded-[12px] bg-[var(--semantic-danger-bg)] border border-[var(--semantic-danger-border)] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">특별실 삭제 확인</h3>
                <p className="text-xs text-[var(--text-muted)]">선택한 특별실과 관련 예약이 함께 정리됩니다.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-[14px] glass-panel-subtle text-xs text-[var(--text-primary)] leading-relaxed">
              <span className="font-extrabold text-[var(--semantic-danger-text)]">
                '{roomToDelete.name}'
              </span>{' '}
              ({roomToDelete.location} {roomToDelete.floor}) 특별실을 정말 삭제하시겠습니까?
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <GlassButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={deletingRoomId === roomToDelete.id}
                onClick={() => setRoomToDelete(null)}
              >
                취소
              </GlassButton>
              <GlassButton
                type="button"
                variant="danger"
                size="sm"
                disabled={deletingRoomId === roomToDelete.id}
                onClick={() => void handleConfirmDeleteRoom(roomToDelete)}
              >
                {deletingRoomId === roomToDelete.id ? '삭제 중...' : '특별실 삭제 실행'}
              </GlassButton>
            </div>
          </div>
        )}
      </GlassModal>
    </div>
  );
};

// ============================================================================
// 4. Announcements View (공지사항)
// ============================================================================
export const AnnouncementsView: React.FC<{
  announcements: Announcement[];
  onSuccessMessage: (msg: string) => void;
}> = ({ announcements, onSuccessMessage }) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<'general' | 'maintenance' | 'event' | 'urgent'>('general');
  const [pinned, setPinned] = useState(true);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const author = localStorage.getItem('sindong_teacher_name') || '교무실';
    await createAnnouncement({
      title: title.trim(),
      content: content.trim(),
      category,
      pinned,
      authorName: author,
    });
    setTitle('');
    setContent('');
    onSuccessMessage('공지사항이 등록되었습니다.');
  };

  return (
    <div className="glass-panel p-5 sm:p-6 space-y-6">
      <div>
        <h2 className="text-base font-bold text-[var(--text-primary)]">특별실 운영 및 이용 수칙 공지사항</h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          특별실 사용 수칙, 기기 점검 일정, 비품 신청 관련 공지를 작성하고 확인합니다.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="p-4 rounded-[18px] glass-panel-subtle space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <GlassInput
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="공지 제목 입력..."
            className="sm:col-span-2 py-2 text-xs"
          />
          <GlassSelect
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as 'general' | 'maintenance' | 'event' | 'urgent')
            }
            className="py-2 text-xs"
          >
            <option value="general">일반 안내</option>
            <option value="maintenance">시설 점검</option>
            <option value="event">학교 행사</option>
            <option value="urgent">긴급 공지</option>
          </GlassSelect>
          <label className="flex items-center gap-2 px-3 py-2 text-xs bg-[var(--glass-surface-elevated)] border border-[var(--glass-border-strong)] rounded-[14px] text-[var(--text-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded accent-[var(--accent-primary)]"
            />
            상단 고정 공지
          </label>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <GlassInput
            type="text"
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="공지 상세 내용 입력..."
            className="flex-1 py-2 text-xs"
          />
          <GlassButton type="submit" variant="primary" size="md" className="shrink-0">
            공지 등록
          </GlassButton>
        </div>
      </form>

      <div className="space-y-3">
        {announcements.length === 0 ? (
          <GlassEmptyState
            title="등록된 공지사항이 없습니다"
            description="상단 입력창을 통해 특별실 운영 안내나 점검 일정을 등록해보세요."
          />
        ) : (
          announcements.map((a) => (
            <div
              key={a.id}
              className="p-4 rounded-[18px] glass-panel-subtle flex items-start justify-between gap-4 spatial-hover"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  {a.pinned && (
                    <span className="font-bold text-[var(--accent-primary)] bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] px-2 py-0.5 rounded-[8px]">
                      고정 공지
                    </span>
                  )}
                  <span className="font-semibold text-[var(--text-primary)]">{a.authorName}</span>
                </div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] mt-1.5">{a.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{a.content}</p>
              </div>
              <button
                type="button"
                onClick={() => void deleteAnnouncement(a.id)}
                className="text-xs font-semibold text-[var(--semantic-danger-text)] hover:underline shrink-0 p-1 cursor-pointer"
              >
                삭제
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 5. System Settings View (교시 시정 설정 및 변경 이력 감사 로그)
// ============================================================================
export const SystemSettingsView: React.FC<{
  settings: SchoolSettings;
  auditLogs: AuditLog[];
  onSuccessMessage: (msg: string) => void;
}> = ({ settings, auditLogs, onSuccessMessage }) => {
  const [formSettings, setFormSettings] = useState<SchoolSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [localAuditLogs, setLocalAuditLogs] = useState<AuditLog[]>(auditLogs);
  const [resetBoxCollapsed, setResetBoxCollapsed] = useState<boolean>(false);
  const [auditLogsCollapsed, setAuditLogsCollapsed] = useState<boolean>(false);

  useEffect(() => {
    setLocalAuditLogs(auditLogs);
  }, [auditLogs]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSchoolSettings(formSettings);
      onSuccessMessage('1~6교시 시간표 및 시스템 설정이 저장되었습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleBootstrap = async () => {
    setSaving(true);
    try {
      await bootstrapInitialSchoolData();
      onSuccessMessage('전주신동초 특별실(8실)과 표준 1~6교시 시정표가 초기화되었습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSample = async () => {
    setSaving(true);
    try {
      const { resDeleted, annDeleted } = await resetInitialSampleData(false);
      onSuccessMessage(
        `기본 예시 자료가 완전히 삭제되었습니다. (예약 ${resDeleted}건, 공지 ${annDeleted}건 삭제)`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearAll = async () => {
    setSaving(true);
    try {
      const { resDeleted, annDeleted } = await resetInitialSampleData(true);
      onSuccessMessage(
        `서버 예약 및 공지 데이터가 전체 초기화되었습니다. (예약 ${resDeleted}건, 공지 ${annDeleted}건 삭제)`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearAuditLogs = async () => {
    setSaving(true);
    setLocalAuditLogs([]);
    try {
      const deleted = await clearAuditLogs();
      onSuccessMessage(`변경 이력 로그 ${deleted}건이 삭제되었습니다.`);
    } catch (err) {
      setLocalAuditLogs(auditLogs);
      onSuccessMessage(err instanceof Error ? err.message : '이력 로그 삭제 실패');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Data Reset & Sample Clear Management Box */}
      <div className="glass-panel p-5 sm:p-6 space-y-4">
        <div
          className="flex items-center justify-between cursor-pointer select-none gap-3"
          onClick={() => setResetBoxCollapsed(!resetBoxCollapsed)}
        >
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              기본 예시 자료 삭제 및 서버 데이터 초기화
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              초기 설치 시 자동 등록되었던 기본 예시 자료(샘플 예약 및 공지)를 삭제하거나 전체 예약 데이터를 깨끗하게 초기화합니다.
            </p>
          </div>
          <GlassButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setResetBoxCollapsed(!resetBoxCollapsed);
            }}
            className="shrink-0"
          >
            {resetBoxCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            <span>{resetBoxCollapsed ? '펼치기' : '접기'}</span>
          </GlassButton>
        </div>

        {!resetBoxCollapsed && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-4 rounded-[18px] bg-[var(--semantic-warning-bg)] border border-[var(--semantic-warning-border)] space-y-2">
              <div className="font-bold text-xs text-[var(--semantic-warning-text)]">
                기본 예시 자료(샘플) 삭제
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                시스템에 기본으로 포함되어 있는 예시 예약(demo_res_*) 및 기본 안내 공지를 삭제합니다.
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={handleClearSample}
                className="mt-2 px-3.5 py-1.5 text-xs font-bold text-white bg-amber-600 rounded-[12px] hover:bg-amber-700 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {saving ? '처리 중...' : '기본 예시 자료 삭제'}
              </button>
            </div>

            <div className="p-4 rounded-[18px] bg-[var(--semantic-danger-bg)] border border-[var(--semantic-danger-border)] space-y-2">
              <div className="font-bold text-xs text-[var(--semantic-danger-text)]">
                전체 예약/공지 일괄 초기화
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                등록된 모든 예약 내역, 시간표 잠금, 공지사항을 서버에서 일괄 삭제합니다.
              </p>
              <GlassButton
                type="button"
                variant="danger"
                size="sm"
                disabled={saving}
                onClick={handleClearAll}
                className="mt-2"
              >
                {saving ? '처리 중...' : '전체 데이터 일괄 초기화'}
              </GlassButton>
            </div>
          </div>
        )}
      </div>

      {/* Period Schedule Config */}
      <div className="glass-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--glass-divider)]">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              교시 시정표(1~6교시) 및 시스템 설정
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              전주신동초등학교 실제 일과표에 맞춰 1~6교시 시작·종료 시간을 자유롭게 변경할 수 있습니다.
            </p>
          </div>
          <GlassButton
            type="button"
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={handleBootstrap}
          >
            학교 표준 특별실(8실) 및 시간표 초기화
          </GlassButton>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {([1, 2, 3, 4] as const).map((p) => {
              const sKey = `p${p}Start` as keyof SchoolSettings;
              const eKey = `p${p}End` as keyof SchoolSettings;
              return (
                <div
                  key={p}
                  className="p-3.5 rounded-[16px] glass-panel-subtle space-y-2"
                >
                  <div className="text-xs font-bold text-[var(--text-primary)]">{p}교시 시간</div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">시작 (HH:MM)</label>
                    <GlassInput
                      type="text"
                      value={String(formSettings[sKey] || '')}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, [sKey]: e.target.value })
                      }
                      className="px-2 py-1 text-xs tabular-nums rounded-[10px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">종료 (HH:MM)</label>
                    <GlassInput
                      type="text"
                      value={String(formSettings[eKey] || '')}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, [eKey]: e.target.value })
                      }
                      className="px-2 py-1 text-xs tabular-nums rounded-[10px]"
                    />
                  </div>
                </div>
              );
            })}

            {/* Lunch Time Card */}
            <div className="p-3.5 rounded-[16px] bg-[var(--semantic-warning-bg)] border border-[var(--semantic-warning-border)] space-y-2">
              <div className="text-xs font-bold text-[var(--semantic-warning-text)]">점심시간</div>
              <div>
                <label className="block text-[10px] text-[var(--semantic-warning-text)]">시작 (HH:MM)</label>
                <GlassInput
                  type="text"
                  value={String(formSettings.lunchStart || '')}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, lunchStart: e.target.value })
                  }
                  className="px-2 py-1 text-xs tabular-nums rounded-[10px]"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--semantic-warning-text)]">종료 (HH:MM)</label>
                <GlassInput
                  type="text"
                  value={String(formSettings.lunchEnd || '')}
                  onChange={(e) =>
                    setFormSettings({ ...formSettings, lunchEnd: e.target.value })
                  }
                  className="px-2 py-1 text-xs tabular-nums rounded-[10px]"
                />
              </div>
            </div>

            {([5, 6] as const).map((p) => {
              const sKey = `p${p}Start` as keyof SchoolSettings;
              const eKey = `p${p}End` as keyof SchoolSettings;
              return (
                <div
                  key={p}
                  className="p-3.5 rounded-[16px] glass-panel-subtle space-y-2"
                >
                  <div className="text-xs font-bold text-[var(--text-primary)]">{p}교시 시간</div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">시작 (HH:MM)</label>
                    <GlassInput
                      type="text"
                      value={String(formSettings[sKey] || '')}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, [sKey]: e.target.value })
                      }
                      className="px-2 py-1 text-xs tabular-nums rounded-[10px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">종료 (HH:MM)</label>
                    <GlassInput
                      type="text"
                      value={String(formSettings[eKey] || '')}
                      onChange={(e) =>
                        setFormSettings({ ...formSettings, [eKey]: e.target.value })
                      }
                      className="px-2 py-1 text-xs tabular-nums rounded-[10px]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2 border-t border-[var(--glass-divider)]">
            <GlassButton type="submit" variant="primary" size="md" disabled={saving}>
              {saving ? '저장 중...' : '교시 시정표 설정 저장'}
            </GlassButton>
          </div>
        </form>
      </div>

      {/* Audit Logs */}
      <div className="glass-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex-1 cursor-pointer select-none"
            onClick={() => setAuditLogsCollapsed(!auditLogsCollapsed)}
          >
            <h3 className="text-sm font-bold text-[var(--text-primary)]">예약 및 시스템 변경 이력 로그</h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              예약 등록, 수정, 취소 및 설정 변경 내역이 안전하게 기록됩니다.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {localAuditLogs.length > 0 && !auditLogsCollapsed && (
              <GlassButton
                type="button"
                variant="danger"
                size="sm"
                disabled={saving}
                onClick={handleClearAuditLogs}
              >
                {saving ? '삭제 중...' : '이력 로그 전체 삭제'}
              </GlassButton>
            )}

            <GlassButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setAuditLogsCollapsed(!auditLogsCollapsed)}
            >
              {auditLogsCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              <span>{auditLogsCollapsed ? '펼치기' : '접기'}</span>
            </GlassButton>
          </div>
        </div>

        {!auditLogsCollapsed && (
          <div className="divide-y divide-[var(--glass-divider)] border border-[var(--glass-border-strong)] rounded-[16px] overflow-hidden max-h-80 overflow-y-auto glass-panel-subtle">
            {localAuditLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                기록된 변경 이력이 없습니다.
              </div>
            ) : (
              localAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-4 py-2.5 text-xs flex items-center justify-between gap-4 hover:bg-[var(--glass-surface-hover)] transition-colors"
                >
                  <div>
                    <span className="font-bold text-[var(--text-primary)]">{log.actorName}</span>
                    <span className="mx-2 text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-secondary)]">{log.summary}</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0 tabular-nums">
                    {log.action}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
