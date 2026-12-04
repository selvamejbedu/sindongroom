import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Repeat,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  AlternativeSlot,
  AppUser,
  ConflictItem,
  PeriodInfo,
  Reservation,
  ROOM_COLOR_PALETTE,
  SpecialRoom,
} from '../types';
import {
  addDays,
  evaluateReservationConflicts,
  expandReservationDates,
  formatKoreanDate,
  formatPeriodLabel,
  formatPeriodRangeLabel,
  getPeriodsInRange,
  getTodayStr,
  PERIOD_ORDER,
  validateReservationOnServer,
} from '../utils/dateAndConflict';
import {
  cancelReservationAtomic,
  createReservationsAtomic,
  updateReservationAtomic,
} from '../services/firestoreService';
import {
  GlassButton,
  GlassInput,
  GlassModal,
  GlassSegmentedTabs,
  GlassSelect,
} from './GlassUI';

interface ReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'detail' | 'edit';
  initialDate?: string;
  initialPeriod?: number;
  initialRoomId?: string;
  initialRecurrence?: 'none' | 'daily' | 'weekly' | 'period_weekday';
  selectedReservation?: Reservation | null;
  rooms: SpecialRoom[];
  reservations: Reservation[];
  periods: PeriodInfo[];
  currentUser?: AppUser | null;
  onSuccessMessage: (msg: string) => void;
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  isOpen,
  onClose,
  mode: initialMode,
  initialDate,
  initialPeriod,
  initialRoomId,
  initialRecurrence = 'none',
  selectedReservation,
  rooms,
  reservations,
  periods,
  currentUser,
  onSuccessMessage,
}) => {
  const activeRooms = useMemo(() => rooms.filter((r) => r.active), [rooms]);
  const [viewMode, setViewMode] = useState<'create' | 'detail' | 'edit'>(initialMode);

  const [roomId, setRoomId] = useState<string>('');
  const [teacherName, setTeacherName] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(getTodayStr());
  const [endDate, setEndDate] = useState<string>(getTodayStr());
  const [startPeriod, setStartPeriod] = useState<number>(1);
  const [endPeriod, setEndPeriod] = useState<number>(1);
  const [recurrenceType, setRecurrenceType] = useState<
    'none' | 'daily' | 'weekly' | 'period_weekday'
  >('none');
  const [weeklyCount, setWeeklyCount] = useState<number>(4);
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([1]);
  const [classLabel, setClassLabel] = useState<string>('5학년 2반');
  const [showCancelConfirm, setShowCancelConfirm] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setViewMode(initialMode);
    setErrorText('');
    setShowCancelConfirm(false);

    if ((initialMode === 'detail' || initialMode === 'edit') && selectedReservation) {
      setTeacherName(selectedReservation.userName || '');
      setRoomId(selectedReservation.roomId);
      setStartDate(selectedReservation.date);
      setEndDate(selectedReservation.date);
      setStartPeriod(selectedReservation.startPeriod);
      setEndPeriod(selectedReservation.endPeriod);
      setRecurrenceType('none');
      setClassLabel(selectedReservation.classLabel || '5학년 2반');
    } else {
      const defaultRoom =
        activeRooms.find((r) => r.id === initialRoomId)?.id || activeRooms[0]?.id || '';
      const d = initialDate || getTodayStr();
      const p = initialPeriod || 2;
      let defaultName = '';
      const savedTeacherName = localStorage.getItem('sindong_teacher_name');
      const emailPrefix = currentUser?.email ? currentUser.email.split('@')[0].toLowerCase() : '';
      const isInvalidName = (nameStr: string) => {
        if (!nameStr) return true;
        const lower = nameStr.trim().toLowerCase();
        return (
          lower.includes('@') ||
          lower.includes('admin') ||
          lower.includes('selvame') ||
          lower.includes('sindong_admin') ||
          lower.includes('teacher_') ||
          (emailPrefix && lower === emailPrefix) ||
          lower === '신동초 선생님' ||
          lower === '신동초 교직원' ||
          lower === '전주신동초 교직원' ||
          lower === '교직원'
        );
      };

      if (savedTeacherName && !isInvalidName(savedTeacherName)) {
        defaultName = savedTeacherName.trim();
      } else if (currentUser?.displayName && !isInvalidName(currentUser.displayName)) {
        defaultName = currentUser.displayName.trim();
      }
      setTeacherName(defaultName);
      setRoomId(defaultRoom);
      setStartDate(d);
      setEndDate(d);
      setStartPeriod(p);
      setEndPeriod(p);
      setRecurrenceType(initialRecurrence);
      setWeeklyCount(4);
      const startDow = new Date(d).getDay();
      setSelectedWeekdays(startDow >= 1 && startDow <= 5 ? [startDow] : [1]);
      setClassLabel(localStorage.getItem('sindong_class_label') || '5학년 2반');
    }
  }, [
    isOpen,
    initialMode,
    selectedReservation,
    initialDate,
    initialPeriod,
    initialRoomId,
    initialRecurrence,
    activeRooms,
    currentUser,
  ]);

  const targetDates = useMemo(() => {
    if (viewMode === 'edit') return [startDate];
    return expandReservationDates(
      startDate,
      endDate,
      recurrenceType,
      weeklyCount,
      selectedWeekdays
    );
  }, [viewMode, startDate, endDate, recurrenceType, weeklyCount, selectedWeekdays]);

  const effectiveEndPeriod = useMemo(() => {
    const sIdx = PERIOD_ORDER.indexOf(startPeriod as (typeof PERIOD_ORDER)[number]);
    const eIdx = PERIOD_ORDER.indexOf(endPeriod as (typeof PERIOD_ORDER)[number]);
    if (sIdx === -1 || eIdx === -1) return endPeriod;
    return eIdx >= sIdx ? endPeriod : startPeriod;
  }, [startPeriod, endPeriod]);

  const validation = useMemo(() => {
    if (!roomId || targetDates.length === 0) {
      return { valid: false, conflicts: [] as ConflictItem[], alternatives: [] as AlternativeSlot[] };
    }
    return evaluateReservationConflicts({
      roomId,
      dates: targetDates,
      startPeriod,
      endPeriod: effectiveEndPeriod,
      excludeReservationId: viewMode === 'edit' && selectedReservation ? selectedReservation.id : '',
      rooms,
      reservations,
      periods,
    });
  }, [roomId, targetDates, startPeriod, effectiveEndPeriod, viewMode, selectedReservation, rooms, reservations, periods]);

  if (!isOpen) return null;

  const selectedRoomObj = rooms.find((r) => r.id === roomId);

  const handleApplyAlternative = (alt: AlternativeSlot) => {
    setRoomId(alt.roomId);
    setStartDate(alt.date);
    setEndDate(alt.date);
    setStartPeriod(alt.startPeriod);
    setEndPeriod(alt.endPeriod);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    if (!selectedRoomObj) {
      setErrorText('특별실을 선택해 주세요.');
      return;
    }

    if (!classLabel.trim()) {
      setErrorText('학급 및 예약 대상을 입력해 주세요.');
      return;
    }

    try {
      localStorage.setItem('sindong_class_label', classLabel.trim());
    } catch {}

    const finalEndPeriod = effectiveEndPeriod;
    setSubmitting(true);

    try {
      const serverCheck = await validateReservationOnServer({
        roomId,
        dates: targetDates,
        startPeriod,
        endPeriod: finalEndPeriod,
        excludeReservationId:
          viewMode === 'edit' && selectedReservation ? selectedReservation.id : '',
        rooms,
        reservations,
      });

      if (!serverCheck.valid) {
        const firstConflict = serverCheck.conflicts[0];
        setErrorText(
          `예약 충돌: ${firstConflict.date} ${formatPeriodLabel(firstConflict.period, periods)} (${firstConflict.reason})`
        );
        setSubmitting(false);
        return;
      }

      const finalClassLabel = classLabel.trim();

      if (viewMode === 'edit' && selectedReservation) {
        await updateReservationAtomic({
          existing: selectedReservation,
          room: selectedRoomObj,
          date: startDate,
          startPeriod,
          endPeriod: finalEndPeriod,
          userName: teacherName.trim() || selectedReservation.userName || '교직원',
          grade: 0,
          classNum: 0,
          classLabel: finalClassLabel,
        });
        onSuccessMessage(`${selectedRoomObj.name} 예약이 수정되었습니다.`);
        onClose();
      } else {
        const selectedDayNames = selectedWeekdays
          .slice()
          .sort((a, b) => a - b)
          .map((w) => ['일', '월', '화', '수', '목', '금', '토'][w])
          .join(', ');

        const recSummary =
          recurrenceType === 'period_weekday'
            ? `기간 반복 (${targetDates.length}회 · ${startDate} ~ ${endDate} · ${selectedDayNames})`
            : recurrenceType === 'weekly'
            ? `매주 반복 (${targetDates.length}주 · ${targetDates[0]} ~ ${
                targetDates[targetDates.length - 1]
              })`
            : targetDates.length > 1
            ? `연속 일자 (${targetDates[0]} ~ ${targetDates[targetDates.length - 1]})`
            : '';

        const created = await createReservationsAtomic({
          room: selectedRoomObj,
          dates: targetDates,
          startPeriod,
          endPeriod: finalEndPeriod,
          userName: teacherName.trim() || '교직원',
          userId: currentUser?.uid,
          userEmail: currentUser?.email || undefined,
          grade: 0,
          classNum: 0,
          classLabel: finalClassLabel,
          recurrenceSummary: recSummary,
          source: initialPeriod ? 'timetable' : 'manual',
        });
        onSuccessMessage(
          `${selectedRoomObj.name} 예약이 완료되었습니다 (${created.length}건 등록됨).`
        );
        onClose();
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : '예약 저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelReservation = async () => {
    if (!selectedReservation) return;
    setSubmitting(true);
    setErrorText('');
    try {
      await cancelReservationAtomic(selectedReservation);
      onSuccessMessage(`${selectedReservation.roomName} 예약이 취소되었습니다.`);
      onClose();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : '예약 취소 오류');
    } finally {
      setSubmitting(false);
    }
  };

  // Detail Mode
  if (viewMode === 'detail' && selectedReservation) {
    const colorStyle =
      ROOM_COLOR_PALETTE[selectedReservation.roomColor] || ROOM_COLOR_PALETTE.purple;
    const periodText = formatPeriodRangeLabel(
      selectedReservation.startPeriod,
      selectedReservation.endPeriod,
      periods,
      true
    );

    return (
      <GlassModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-divider)]">
          <div className="flex items-center gap-2.5">
            <span className={`w-3 h-3 rounded-full ${colorStyle.badgeBg}`} />
            <h3 className="text-base font-bold text-[var(--text-primary)]">특별실 예약 상세</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="p-1.5 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className={`p-4 rounded-[18px] border ${colorStyle.bg} ${colorStyle.border}`}>
            <div className={`text-xs font-semibold ${colorStyle.subtext}`}>
              {selectedReservation.roomCategory}
            </div>
            <div className={`text-xl font-bold mt-0.5 ${colorStyle.text}`}>
              {selectedReservation.roomName}
            </div>
            <div className={`text-xs mt-1 tabular-nums ${colorStyle.subtext}`}>
              {formatKoreanDate(selectedReservation.date)} · {periodText}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-[14px] glass-panel-subtle text-xs">
              <div className="text-[var(--text-muted)] mb-0.5">학급 / 예약 대상</div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                {selectedReservation.classLabel}
              </div>
            </div>
            <div className="p-3.5 rounded-[14px] glass-panel-subtle text-xs">
              <div className="text-[var(--text-muted)] mb-0.5">예약 교사</div>
              <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                {selectedReservation.userName || '교직원'}
              </div>
            </div>
          </div>

          {selectedReservation.recurrenceSummary && (
            <div className="p-3 rounded-[14px] glass-panel-subtle text-xs">
              <span className="text-[var(--text-muted)]">반복 구분:</span>{' '}
              <span className="font-semibold text-[var(--accent-primary)]">
                {selectedReservation.recurrenceSummary}
              </span>
            </div>
          )}

          {showCancelConfirm && (
            <div className="p-3.5 rounded-[16px] bg-[var(--semantic-danger-bg)] border border-[var(--semantic-danger-border)] text-xs space-y-2.5">
              <div className="font-bold text-[var(--semantic-danger-text)]">
                이 예약을 취소하시겠습니까? 해당 시간표 교시가 즉시 비워집니다.
              </div>
              <div className="flex justify-end gap-2">
                <GlassButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowCancelConfirm(false)}
                >
                  닫기
                </GlassButton>
                <GlassButton
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={submitting}
                  onClick={handleCancelReservation}
                >
                  {submitting ? '취소 중...' : '예약 취소 확인'}
                </GlassButton>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-6 py-4 bg-[var(--glass-surface-subtle)] border-t border-[var(--glass-divider)]">
          <GlassButton type="button" size="sm" variant="secondary" onClick={onClose}>
            닫기
          </GlassButton>

          {selectedReservation.status === 'confirmed' && (
            <div className="flex items-center gap-2">
              {!showCancelConfirm && (
                <GlassButton
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => setShowCancelConfirm(true)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>취소</span>
                </GlassButton>
              )}
              <GlassButton
                type="button"
                size="sm"
                variant="primary"
                onClick={() => setViewMode('edit')}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>수정</span>
              </GlassButton>
            </div>
          )}
        </div>
      </GlassModal>
    );
  }

  // Create / Edit Form Mode
  return (
    <GlassModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-lg">
      <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-divider)]">
        <div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {viewMode === 'edit' ? '특별실 예약 수정' : '특별실 예약 등록'}
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            교사 성명과 학급을 입력하여 간편하게 예약합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="p-1.5 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        {/* Room Selection */}
        <div>
          <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
            특별실 선택 *
          </label>
          <GlassSelect value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            {activeRooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.location} · {r.category})
              </option>
            ))}
          </GlassSelect>
        </div>

        {/* Teacher and Class Input */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              <User className="w-3.5 h-3.5 inline mr-1 text-[var(--accent-primary)]" />
              예약 교사 성명 *
            </label>
            <GlassInput
              type="text"
              required
              value={teacherName}
              onChange={(e) => {
                setTeacherName(e.target.value);
                try {
                  localStorage.setItem('sindong_teacher_name', e.target.value);
                } catch {}
              }}
              placeholder="예: 김민수 선생님"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              <Users className="w-3.5 h-3.5 inline mr-1 text-[var(--accent-primary)]" />
              학급 및 예약 대상 *
            </label>
            <GlassInput
              type="text"
              required
              value={classLabel}
              onChange={(e) => {
                setClassLabel(e.target.value);
                try {
                  localStorage.setItem('sindong_class_label', e.target.value);
                } catch {}
              }}
              placeholder="예: 5학년 2반, 과학동아리"
            />
          </div>
        </div>

        {/* Recurrence Selection in Create Mode */}
        {viewMode === 'create' && (
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              예약 방식
            </label>
            <GlassSegmentedTabs
              className="w-full grid grid-cols-4"
              value={recurrenceType}
              onChange={(tabId) => {
                setRecurrenceType(tabId);
                if (tabId === 'period_weekday' && endDate <= startDate) {
                  setEndDate(addDays(startDate, 28));
                }
              }}
              items={[
                { id: 'none', label: '단일 일자' },
                { id: 'daily', label: '연속 일자' },
                { id: 'weekly', label: '매주 반복' },
                { id: 'period_weekday', label: '기간 반복' },
              ]}
            />
          </div>
        )}

        {/* Date Picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              <Calendar className="w-3.5 h-3.5 inline mr-1 text-[var(--accent-primary)]" />
              {recurrenceType === 'weekly'
                ? '첫 시작일 *'
                : recurrenceType === 'period_weekday' || recurrenceType === 'daily'
                ? '시작 일자 *'
                : '예약 날짜 *'}
            </label>
            <GlassInput
              type="date"
              value={startDate}
              onChange={(e) => {
                const newStart = e.target.value;
                setStartDate(newStart);
                if (endDate < newStart || viewMode === 'edit') {
                  setEndDate(newStart);
                }
              }}
              className="tabular-nums"
            />
          </div>

          {viewMode === 'create' && recurrenceType === 'weekly' ? (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                <Repeat className="w-3.5 h-3.5 inline mr-1 text-[var(--accent-primary)]" />
                반복 횟수 (주간)
              </label>
              <GlassSelect
                value={weeklyCount}
                onChange={(e) => setWeeklyCount(Number(e.target.value))}
                className="tabular-nums"
              >
                {[2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24].map((w) => (
                  <option key={w} value={w}>
                    {w}주 연속 같은 요일
                  </option>
                ))}
              </GlassSelect>
            </div>
          ) : viewMode === 'create' &&
            (recurrenceType === 'daily' || recurrenceType === 'period_weekday') ? (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                종료 일자 *
              </label>
              <GlassInput
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="tabular-nums"
              />
            </div>
          ) : null}
        </div>

        {/* Period Weekday Selector UI */}
        {viewMode === 'create' && recurrenceType === 'period_weekday' && (
          <div className="space-y-2 p-3.5 glass-panel-subtle">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                반복 요일 선택 (중복 가능) *
              </label>
              <span className="text-[11px] text-[var(--accent-primary)] font-bold tabular-nums">
                {selectedWeekdays.length}개 요일 선택됨
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { dow: 1, label: '월요일' },
                { dow: 2, label: '화요일' },
                { dow: 3, label: '수요일' },
                { dow: 4, label: '목요일' },
                { dow: 5, label: '금요일' },
              ].map((day) => {
                const isSelected = selectedWeekdays.includes(day.dow);
                return (
                  <button
                    key={day.dow}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        if (selectedWeekdays.length > 1) {
                          setSelectedWeekdays(selectedWeekdays.filter((d) => d !== day.dow));
                        }
                      } else {
                        setSelectedWeekdays([...selectedWeekdays, day.dow].sort((a, b) => a - b));
                      }
                    }}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-bold rounded-[12px] transition-all cursor-pointer spatial-press ${
                      isSelected
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] shadow-[var(--accent-glow)]'
                        : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)] border border-[var(--glass-border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Period Range */}
        {(() => {
          const periodOrder = [1, 2, 3, 4, 7, 5, 6];
          const sIdx = periodOrder.indexOf(startPeriod);
          const eIdx = periodOrder.indexOf(endPeriod);
          const effectiveEnd = eIdx >= sIdx ? endPeriod : startPeriod;

          return (
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                  <Clock className="w-3.5 h-3.5 inline mr-1 text-[var(--accent-primary)]" />
                  시작 교시 *
                </label>
                <GlassSelect
                  value={startPeriod}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setStartPeriod(val);
                    const newSIdx = periodOrder.indexOf(val);
                    const curEIdx = periodOrder.indexOf(endPeriod);
                    if (curEIdx < newSIdx) setEndPeriod(val);
                  }}
                  className="tabular-nums"
                >
                  {periods.map((p) => (
                    <option key={p.period} value={p.period}>
                      {p.label} ({p.startTime}~{p.endTime})
                    </option>
                  ))}
                </GlassSelect>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                  종료 교시 *
                </label>
                <GlassSelect
                  value={effectiveEnd}
                  onChange={(e) => setEndPeriod(Number(e.target.value))}
                  className="tabular-nums"
                >
                  {periods
                    .filter((p) => periodOrder.indexOf(p.period) >= sIdx)
                    .map((p) => (
                      <option key={p.period} value={p.period}>
                        {p.label} ({p.startTime}~{p.endTime})
                      </option>
                    ))}
                </GlassSelect>
              </div>
            </div>
          );
        })()}

        {/* Real-time Conflict Box */}
        <div
          className={`p-3.5 rounded-[16px] border text-xs ${
            validation.valid
              ? 'bg-[var(--semantic-success-bg)] border-[var(--semantic-success-border)] text-[var(--semantic-success-text)]'
              : 'bg-[var(--semantic-danger-bg)] border-[var(--semantic-danger-border)] text-[var(--semantic-danger-text)]'
          }`}
        >
          <div className="flex items-center justify-between font-bold gap-2">
            <span className="flex items-center gap-1.5">
              {validation.valid ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="tabular-nums">
                    예약 가능 ({targetDates.length}일 · 총{' '}
                    {targetDates.length * getPeriodsInRange(startPeriod, effectiveEndPeriod).length}회/시간)
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="tabular-nums">
                    시간 중복 발생 ({validation.conflicts.length}건)
                  </span>
                </>
              )}
            </span>
            <span className="tabular-nums font-mono-tabular shrink-0">
              {targetDates[0]}
              {targetDates.length > 1 ? ` ~ ${targetDates[targetDates.length - 1]}` : ''}
            </span>
          </div>

          {!validation.valid && (
            <div className="mt-2 space-y-1.5">
              {validation.conflicts.slice(0, 3).map((c, i) => (
                <div key={i} className="text-xs tabular-nums">
                  • {c.date} ({formatPeriodLabel(c.period, periods)}): {c.reason}
                </div>
              ))}
              {validation.alternatives.length > 0 && (
                <div className="pt-2 mt-2 border-t border-[var(--semantic-danger-border)]">
                  <div className="font-bold text-[var(--text-primary)] mb-1.5 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    비어 있는 다른 교시·특별실 (클릭 시 자동 선택):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {validation.alternatives.map((alt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleApplyAlternative(alt)}
                        className="px-2.5 py-1 text-xs font-semibold bg-[var(--glass-surface-elevated)] text-[var(--accent-primary)] border border-[var(--accent-soft-border)] rounded-[10px] hover:bg-[var(--accent-soft)] cursor-pointer transition-colors"
                      >
                        {alt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {errorText && (
          <div className="p-3 rounded-[14px] bg-[var(--semantic-danger-bg)] border border-[var(--semantic-danger-border)] text-xs text-[var(--semantic-danger-text)]">
            {errorText}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--glass-divider)]">
          <GlassButton type="button" variant="ghost" size="sm" onClick={onClose}>
            취소
          </GlassButton>
          <GlassButton
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting || !validation.valid}
          >
            {submitting
              ? '저장 중...'
              : viewMode === 'edit'
              ? '수정 완료'
              : '예약 확정'}
          </GlassButton>
        </div>
      </form>
    </GlassModal>
  );
};
