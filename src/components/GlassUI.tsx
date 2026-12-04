import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CornerDownLeft,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { NavSectionId, SpecialRoom } from '../types';

/* -------------------------------------------------------------------------- */
/* GlassButton                                                                */
/* -------------------------------------------------------------------------- */
export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const sizeCls =
    size === 'sm'
      ? 'px-3 py-1.5 min-h-[36px] sm:min-h-[32px] text-xs rounded-[12px] gap-1.5'
      : 'px-4 py-2 min-h-[44px] sm:min-h-[38px] text-xs sm:text-sm rounded-[14px] gap-2';

  const variantCls =
    variant === 'primary'
      ? 'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-foreground)] font-semibold border border-white/25 shadow-[var(--accent-glow)]'
      : variant === 'danger'
      ? 'bg-[var(--semantic-danger-bg)] hover:bg-red-500/20 text-[var(--semantic-danger-text)] font-semibold border border-[var(--semantic-danger-border)]'
      : variant === 'ghost'
      ? 'bg-transparent hover:bg-[var(--glass-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium border border-transparent'
      : 'bg-[var(--bg-surface-2)] hover:bg-[var(--glass-surface-hover)] text-[var(--text-primary)] font-semibold border border-[var(--glass-border-strong)] shadow-[var(--glass-specular-subtle)]';

  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center whitespace-nowrap shrink-0 spatial-press cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-all ${sizeCls} ${variantCls} ${className}`}
    >
      {children}
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* Form Controls: GlassInput / GlassSelect / GlassTextarea                    */
/* -------------------------------------------------------------------------- */
const controlBaseClass =
  'w-full px-3.5 py-2 min-h-[42px] sm:min-h-[38px] text-sm bg-[var(--bg-surface-2)] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] border border-[var(--glass-border-strong)] rounded-[14px] shadow-[var(--glass-specular-subtle)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-all';

export const GlassInput: React.FC<
  React.InputHTMLAttributes<HTMLInputElement>
> = ({ className = '', ...rest }) => (
  <input {...rest} className={`${controlBaseClass} ${className}`} />
);

export const GlassSelect: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement>
> = ({ className = '', children, ...rest }) => (
  <select {...rest} className={`${controlBaseClass} ${className}`}>
    {children}
  </select>
);

export const GlassTextarea: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
> = ({ className = '', ...rest }) => (
  <textarea {...rest} className={`${controlBaseClass} min-h-[96px] ${className}`} />
);

/* -------------------------------------------------------------------------- */
/* GlassPanel / GlassCard                                                     */
/* -------------------------------------------------------------------------- */
export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
}

export const GlassPanel: React.FC<GlassPanelProps> = ({
  elevated = false,
  interactive = false,
  className = '',
  children,
  ...rest
}) => (
  <div
    {...rest}
    className={`${elevated ? 'glass-panel-elevated' : 'glass-panel'} ${
      interactive ? 'spatial-hover' : ''
    } ${className}`}
  >
    {children}
  </div>
);

/* -------------------------------------------------------------------------- */
/* GlassSegmentedTabs                                                         */
/* -------------------------------------------------------------------------- */
export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
}

export function GlassSegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  className = '',
}: {
  items: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (val: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center p-1 rounded-[16px] bg-[var(--glass-surface-subtle)] border border-[var(--glass-border)] shadow-[var(--glass-specular-subtle)] gap-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-[12px] transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              active
                ? 'bg-[var(--bg-surface-2)] text-[var(--accent-primary)] shadow-[var(--shadow-glass)] border border-[var(--glass-border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* GlassModal                                                                 */
/* -------------------------------------------------------------------------- */
export const GlassModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ isOpen, onClose, maxWidthClass = 'max-w-lg', children }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-[var(--glass-overlay-scrim)] backdrop-blur-md"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} glass-panel-elevated overflow-hidden my-auto kinetic-enter`}
      >
        {children}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* GlassEmptyState                                                            */
/* -------------------------------------------------------------------------- */
export const GlassEmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, description, actionLabel, onAction }) => (
  <div className="glass-panel-subtle p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-3 rounded-[24px]">
    {icon && (
      <div className="w-12 h-12 rounded-[16px] bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] flex items-center justify-center text-[var(--accent-primary)]">
        {icon}
      </div>
    )}
    <div className="space-y-1 max-w-md">
      <h4 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
        {title}
      </h4>
      {description && (
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {actionLabel && onAction && (
      <GlassButton variant="primary" size="sm" onClick={onAction} className="mt-1">
        <Plus className="w-3.5 h-3.5" />
        <span>{actionLabel}</span>
      </GlassButton>
    )}
  </div>
);

/* -------------------------------------------------------------------------- */
/* GlassErrorState (404 / Exception Recovery State)                           */
/* -------------------------------------------------------------------------- */
export const GlassErrorState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel = '홈으로 돌아가기', onAction }) => (
  <div className="glass-panel p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-3.5 kinetic-enter">
    <div className="w-12 h-12 rounded-[16px] bg-[var(--semantic-warning-bg)] border border-[var(--semantic-warning-border)] flex items-center justify-center text-[var(--semantic-warning-text)]">
      <AlertTriangle className="w-6 h-6" />
    </div>
    <div className="space-y-1 max-w-md">
      <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
      <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
        {description}
      </p>
    </div>
    {onAction && (
      <GlassButton variant="primary" size="sm" onClick={onAction}>
        <RotateCcw className="w-3.5 h-3.5" />
        <span>{actionLabel}</span>
      </GlassButton>
    )}
  </div>
);

/* -------------------------------------------------------------------------- */
/* GlassSkeleton                                                              */
/* -------------------------------------------------------------------------- */
export const GlassSkeleton: React.FC = () => (
  <div className="space-y-4 animate-pulse">
    <div className="glass-panel p-5 space-y-3">
      <div className="h-5 w-48 rounded-lg bg-[var(--glass-border-strong)] opacity-45" />
      <div className="h-3.5 w-72 rounded-lg bg-[var(--glass-border-strong)] opacity-30" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="glass-panel p-5 space-y-3">
          <div className="h-4 w-32 rounded-lg bg-[var(--glass-border-strong)] opacity-40" />
          <div className="h-28 w-full rounded-[14px] bg-[var(--glass-border-strong)] opacity-25" />
        </div>
      ))}
    </div>
  </div>
);

/* -------------------------------------------------------------------------- */
/* GlassToast (with optional Undo action)                                     */
/* -------------------------------------------------------------------------- */
export const GlassToast: React.FC<{
  message: string | null;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss: () => void;
}> = ({ message, undoLabel = '실행취소', onUndo, onDismiss }) => {
  if (!message) return null;
  return (
    <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 glass-panel-elevated rounded-full flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] border border-[var(--accent-soft-border)] shadow-[var(--shadow-dock)] kinetic-enter max-w-[92vw]">
      <CheckCircle2 className="w-4 h-4 text-[var(--accent-secondary)] shrink-0" />
      <span className="truncate">{message}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-foreground)] transition-colors cursor-pointer shrink-0 font-bold"
        >
          <Undo2 className="w-3 h-3" />
          <span>{undoLabel}</span>
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="알림 닫기"
        className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* CommandPaletteModal (⌘K / Ctrl+K)                                          */
/* -------------------------------------------------------------------------- */
export interface CommandActionItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  keywords?: string;
  onSelect: () => void;
}

export const CommandPaletteModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  rooms: SpecialRoom[];
  onNavigate: (nav: NavSectionId) => void;
  onQuickReserve: (roomId?: string) => void;
  onToggleTheme: () => void;
}> = ({ isOpen, onClose, rooms, onNavigate, onQuickReserve, onToggleTheme }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const items = useMemo<CommandActionItem[]>(() => {
    const base: CommandActionItem[] = [
      {
        id: 'new-res',
        group: '빠른 작업',
        label: '새 특별실 예약 등록',
        hint: '예약 창 열기',
        keywords: '예약 등록 신청 추가',
        onSelect: () => onQuickReserve(),
      },
      {
        id: 'nav-dashboard',
        group: '화면 이동',
        label: '홈 대시보드 (학기별 보기)',
        hint: 'D / 홈',
        keywords: '홈 대시보드 학기',
        onSelect: () => onNavigate('dashboard'),
      },
      {
        id: 'nav-daily',
        group: '화면 이동',
        label: '일간 예약 달력 (D)',
        hint: 'Daily',
        keywords: '일간 오늘 시간표',
        onSelect: () => onNavigate('daily-calendar'),
      },
      {
        id: 'nav-weekly',
        group: '화면 이동',
        label: '주간 예약 달력 (W)',
        hint: 'Weekly',
        keywords: '주간 이번주 시간표',
        onSelect: () => onNavigate('weekly-calendar'),
      },
      {
        id: 'nav-monthly',
        group: '화면 이동',
        label: '월간 예약 달력 (M)',
        hint: 'Monthly',
        keywords: '월간 달력 캘린더',
        onSelect: () => onNavigate('calendar'),
      },
      {
        id: 'nav-semester',
        group: '화면 이동',
        label: '학기별 예약 달력 (S)',
        hint: 'Semester',
        keywords: '학기 1학기 2학기',
        onSelect: () => onNavigate('semester-calendar'),
      },
      {
        id: 'nav-my',
        group: '화면 이동',
        label: '내 예약 모아보기',
        keywords: '내 예약 본인',
        onSelect: () => onNavigate('my-reservations'),
      },
      {
        id: 'nav-all',
        group: '화면 이동',
        label: '전체 예약 목록',
        keywords: '전체 목록 내역',
        onSelect: () => onNavigate('all-reservations'),
      },
      {
        id: 'nav-rooms',
        group: '화면 이동',
        label: '특별실 관리',
        keywords: '특별실 교실 목록 관리',
        onSelect: () => onNavigate('room-manage'),
      },
      {
        id: 'nav-notices',
        group: '화면 이동',
        label: '공지사항 및 운영 안내',
        keywords: '공지사항 안내',
        onSelect: () => onNavigate('announcements'),
      },
      {
        id: 'nav-settings',
        group: '화면 이동',
        label: '시간표 시정 설정',
        keywords: '설정 시간표 교시',
        onSelect: () => onNavigate('system-settings'),
      },
      {
        id: 'toggle-theme',
        group: '빠른 작업',
        label: '화이트 / 다크 테마 전환',
        hint: '테마 변경',
        keywords: '다크모드 화이트모드 테마',
        onSelect: onToggleTheme,
      },
    ];

    const roomActions: CommandActionItem[] = rooms
      .filter((r) => r.active)
      .map((r) => ({
        id: `room-${r.id}`,
        group: '특별실 바로 예약',
        label: `${r.name} 바로 예약`,
        hint: `${r.location} · ${r.category}`,
        keywords: `${r.name} ${r.category} ${r.location}`,
        onSelect: () => onQuickReserve(r.id),
      }));

    const all = [...base, ...roomActions];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords || '').toLowerCase().includes(q) ||
        (item.hint || '').toLowerCase().includes(q)
    );
  }, [query, rooms, onNavigate, onQuickReserve, onToggleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
      onClose();
    }
  };

  return (
    <GlassModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-xl">
      <div onKeyDown={handleKeyDown}>
        <div className="flex items-center gap-3 px-5 py-3.5 border-b border-[var(--glass-divider)]">
          <Search className="w-4.5 h-4.5 text-[var(--accent-primary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="화면 이동, 특별실 바로 예약, 테마 전환 검색..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none"
          />
          <kbd className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[var(--glass-surface-subtle)] border border-[var(--glass-border-strong)] text-[var(--text-muted)] tabular-nums">
            ESC
          </kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2.5 space-y-1">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              검색 결과와 일치하는 명령이 없습니다.
            </div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-[14px] flex items-center justify-between text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] border border-[var(--accent-soft-border)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {item.group}
                        {item.hint ? ` · ${item.hint}` : ''}
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <CornerDownLeft className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </GlassModal>
  );
};
