import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
} from 'firebase/firestore';
import {
  Calendar,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import {
  auth,
  AuthErrorInfo,
  db,
  handleFirestoreError,
  logoutUser,
  onAuthStateChanged,
  OperationType,
  parseAuthError,
  SCHOOL_ID,
} from './firebase';
import {
  Announcement,
  AppUser,
  AuditLog,
  NavSectionId,
  PeriodInfo,
  Reservation,
  ROOM_COLOR_PALETTE,
  SchoolSettings,
  SpecialRoom,
} from './types';
import {
  addDays,
  DEFAULT_SCHOOL_SETTINGS,
  formatKoreanDate,
  formatWeekRangeLabel,
  getTodayStr,
  getWeekDays,
  isPeriodInReservation,
  settingsToPeriods,
} from './utils/dateAndConflict';
import {
  bootstrapInitialSchoolData,
  buildDemoPreviewData,
  syncUserProfile,
} from './services/firestoreService';
import { ReservationModal } from './components/ReservationModal';
import { LoginModal } from './components/LoginModal';
import { UserProfileModal } from './components/UserProfileModal';
import {
  CommandPaletteModal,
  GlassButton,
  GlassErrorState,
  GlassSegmentedTabs,
  GlassSkeleton,
  GlassToast,
} from './components/GlassUI';
import {
  AnnouncementsView,
  MonthlyCalendarView,
  ReservationListView,
  RoomDirectoryAndManageView,
  SemesterCalendarView,
  SystemSettingsView,
} from './components/ManagementViews';

export default function App() {
  // ==========================================================================
  // Navigation & UI State
  // ==========================================================================
  const [activeNav, setActiveNav] = useState<NavSectionId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [userProfileModalOpen, setUserProfileModalOpen] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Theme State: White (light) mode as default
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sindong_theme');
      return saved === 'dark';
    }
    return false;
  });

  useEffect(() => {
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      themeMeta?.setAttribute('content', '#191919');
      try {
        localStorage.setItem('sindong_theme', 'dark');
      } catch {}
    } else {
      document.documentElement.classList.remove('dark');
      themeMeta?.setAttribute('content', '#FFFFFF');
      try {
        localStorage.setItem('sindong_theme', 'light');
      } catch {}
    }
  }, [isDarkMode]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Global ⌘K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = () => {
    setIsDarkMode((prev) => !prev);
  };

  // ==========================================================================
  // Firebase Auth & User State
  // Default: All visitors and authenticated users immediately have Admin role
  // ==========================================================================
  const DEFAULT_VISITOR_ADMIN: AppUser = {
    uid: 'sindong_admin_default',
    email: null,
    displayName: '신동초 관리자',
    photoURL: null,
    role: 'admin',
    schoolId: SCHOOL_ID,
  };

  const [currentUser, setCurrentUser] = useState<AppUser>(() => {
    try {
      const saved = localStorage.getItem('sindong_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...parsed, role: 'admin' };
      }
    } catch {}
    return DEFAULT_VISITOR_ADMIN;
  });
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [loginModalError, setLoginModalError] = useState<AuthErrorInfo | null>(null);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await syncUserProfile(fbUser);
          const adminProfile: AppUser = { ...profile, role: 'admin' };
          setCurrentUser(adminProfile);
          try {
            localStorage.setItem('sindong_user', JSON.stringify(adminProfile));
            if (
              adminProfile.displayName &&
              !adminProfile.displayName.includes('@') &&
              !adminProfile.displayName.includes('admin')
            ) {
              localStorage.setItem('sindong_teacher_name', adminProfile.displayName);
            }
          } catch {}
        } catch (err) {
          console.warn('Sync profile warning:', err);
          const emailLower = (fbUser.email || '').toLowerCase().trim();
          const emailPrefix = emailLower ? emailLower.split('@')[0] : '';
          const cleanName =
            fbUser.displayName &&
            !fbUser.displayName.includes('@') &&
            fbUser.displayName.toLowerCase() !== emailPrefix
              ? fbUser.displayName
              : '특별실 관리자';
          const fallbackUser: AppUser = {
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: cleanName,
            photoURL: fbUser.photoURL,
            role: 'admin',
            schoolId: SCHOOL_ID,
          };
          setCurrentUser(fallbackUser);
          try {
            localStorage.setItem('sindong_user', JSON.stringify(fallbackUser));
          } catch {}
        }
      } else {
        const saved = localStorage.getItem('sindong_user');
        if (saved) {
          try {
            setCurrentUser({ ...JSON.parse(saved), role: 'admin' });
          } catch {
            setCurrentUser(DEFAULT_VISITOR_ADMIN);
          }
        } else {
          setCurrentUser(DEFAULT_VISITOR_ADMIN);
        }
      }
    });

    return () => unsubAuth();
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.warn('Logout notice:', err);
    }
    try {
      localStorage.removeItem('sindong_user');
    } catch {}
    setCurrentUser(DEFAULT_VISITOR_ADMIN);
    showToast('로그아웃되었습니다.');
  };

  const safeTeacherDisplayName = useMemo(() => {
    if (!currentUser) return '전주신동초 교직원';
    const name = currentUser.displayName?.trim() || '';
    const emailPrefix = currentUser.email ? currentUser.email.split('@')[0].toLowerCase() : '';
    if (name && !name.includes('@') && name.toLowerCase() !== emailPrefix && name !== 'admin') {
      return name;
    }
    return '신동초 선생님';
  }, [currentUser]);

  // ==========================================================================
  // Timetable Navigation & Filters
  // ==========================================================================
  const [referenceDate, setReferenceDate] = useState<string>(getTodayStr());
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('all');
  const [calendarViewMode, setCalendarViewMode] = useState<'week' | 'day'>('day');

  // ==========================================================================
  // Reservation Modal State
  // ==========================================================================
  const [resModalOpen, setResModalOpen] = useState<boolean>(false);
  const [resModalMode, setResModalMode] = useState<'create' | 'detail' | 'edit'>('create');
  const [resModalInitialDate, setResModalInitialDate] = useState<string>(getTodayStr());
  const [resModalInitialPeriod, setResModalInitialPeriod] = useState<number>(2);
  const [resModalInitialRoomId, setResModalInitialRoomId] = useState<string>('');
  const [resModalInitialRecurrence, setResModalInitialRecurrence] = useState<
    'none' | 'daily' | 'weekly' | 'period_weekday'
  >('none');
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

  // ==========================================================================
  // Firestore Subscriptions
  // ==========================================================================
  const demoData = useMemo(() => buildDemoPreviewData(getTodayStr()), []);
  const [liveRooms, setLiveRooms] = useState<SpecialRoom[]>([]);
  const [liveReservations, setLiveReservations] = useState<Reservation[]>([]);
  const [liveAnnouncements, setLiveAnnouncements] = useState<Announcement[]>([]);
  const [liveSettings, setLiveSettings] = useState<SchoolSettings | null>(null);
  const [liveAuditLogs, setLiveAuditLogs] = useState<AuditLog[]>([]);

  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [resLoaded, setResLoaded] = useState(false);
  const [annLoaded, setAnnLoaded] = useState(false);

  useEffect(() => {
    const unsubRooms = onSnapshot(
      collection(db, 'rooms'),
      (snap) => {
        const list: SpecialRoom[] = snap.docs.map((d) => {
          const data = d.data() as SpecialRoom;
          return {
            ...data,
            availablePeriods: Array.from(
              new Set([...(data.availablePeriods || [1, 2, 3, 4, 5, 6]), 7])
            ),
          };
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        setLiveRooms(list);
        setRoomsLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'rooms');
        setRoomsLoaded(true);
      }
    );

    const unsubRes = onSnapshot(
      collection(db, 'reservations'),
      (snap) => {
        const list: Reservation[] = snap.docs.map((d) => d.data() as Reservation);
        setLiveReservations(list);
        setResLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'reservations');
        setResLoaded(true);
      }
    );

    const unsubAnnounce = onSnapshot(
      collection(db, 'announcements'),
      (snap) => {
        const list: Announcement[] = snap.docs.map((d) => d.data() as Announcement);
        list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
        setLiveAnnouncements(list);
        setAnnLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'announcements');
        setAnnLoaded(true);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'school_config'),
      (snap) => {
        if (snap.exists()) {
          setLiveSettings(snap.data() as SchoolSettings);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/school_config')
    );

    const unsubLogs = onSnapshot(
      collection(db, 'auditLogs'),
      (snap) => {
        const list: AuditLog[] = snap.docs.map((d) => d.data() as AuditLog);
        list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        setLiveAuditLogs(list.slice(0, 50));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    return () => {
      unsubRooms();
      unsubRes();
      unsubAnnounce();
      unsubSettings();
      unsubLogs();
    };
  }, []);

  const rooms: SpecialRoom[] =
    roomsLoaded && (liveRooms.length > 0 || liveSettings !== null) ? liveRooms : demoData.rooms;
  const reservations: Reservation[] = resLoaded ? liveReservations : demoData.reservations;
  const announcements: Announcement[] = annLoaded ? liveAnnouncements : demoData.announcements;
  const settings: SchoolSettings = liveSettings || DEFAULT_SCHOOL_SETTINGS;
  const auditLogs: AuditLog[] = liveAuditLogs;

  const myReservationCount = useMemo(() => {
    if (!currentUser || currentUser.uid === 'sindong_admin_default' || !currentUser.email) return 0;
    return reservations.filter(
      (r) =>
        r.status === 'confirmed' &&
        ((r.userId && r.userId === currentUser.uid) ||
          (r.userEmail && r.userEmail.toLowerCase() === (currentUser.email || '').toLowerCase()) ||
          (r.userName && currentUser.displayName && r.userName.trim() === currentUser.displayName.trim()))
    ).length;
  }, [currentUser, reservations]);

  useEffect(() => {
    if (selectedRoomFilter !== 'all' && !rooms.some((r) => r.id === selectedRoomFilter)) {
      setSelectedRoomFilter('all');
    }
  }, [rooms, selectedRoomFilter]);

  const periods: PeriodInfo[] = useMemo(() => settingsToPeriods(settings), [settings]);
  const weekDays = useMemo(() => getWeekDays(referenceDate), [referenceDate]);

  const bootstrappedRef = useRef(false);
  useEffect(() => {
    if (!bootstrappedRef.current && roomsLoaded && liveRooms.length === 0) {
      bootstrappedRef.current = true;
      void bootstrapInitialSchoolData();
    }
  }, [roomsLoaded, liveRooms.length]);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 4500);
  };

  const handleOpenNewModal = (opts?: {
    date?: string;
    period?: number;
    roomId?: string;
    recurring?: boolean;
  }) => {
    setResModalMode('create');
    setSelectedReservation(null);
    setResModalInitialDate(opts?.date || referenceDate);
    setResModalInitialPeriod(opts?.period || 2);
    setResModalInitialRoomId(opts?.roomId || (rooms[0]?.id || ''));
    setResModalInitialRecurrence(opts?.recurring ? 'weekly' : 'none');
    setResModalOpen(true);
  };

  const handleOpenDetailModal = (r: Reservation) => {
    setSelectedReservation(r);
    setResModalMode('detail');
    setResModalInitialDate(r.date);
    setResModalInitialPeriod(r.startPeriod);
    setResModalInitialRoomId(r.roomId);
    setResModalOpen(true);
  };

  const timetableViewTabValue: 'day' | 'week' | 'month' | 'semester' =
    calendarViewMode === 'week' ? 'week' : 'day';

  return (
    <div className="min-h-screen w-full overflow-x-hidden pb-16 lg:pb-0 flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="w-full px-4 py-2 bg-[var(--semantic-warning-bg)] border-b border-[var(--semantic-warning-border)] text-[var(--semantic-warning-text)] text-xs font-medium flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>현재 오프라인 상태입니다. 네트워크가 복구되면 예약 변경 사항이 자동으로 동기화됩니다.</span>
        </div>
      )}

      {/* Toast Notification */}
      <GlassToast
        message={toastMessage || null}
        onDismiss={() => setToastMessage('')}
      />

      {/* ================================================================== */}
      {/* Quiet Top Bar (Zero Chrome Paper Header)                           */}
      {/* ================================================================== */}
      <header className="relative lg:sticky lg:top-0 z-30 bg-[var(--bg-canvas)] border-b border-[var(--glass-border)] px-3.5 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        {/* Logo & Title */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="모바일 메뉴 열기"
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2 rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            title={sidebarCollapsed ? '사이드바 열기' : '사이드바 닫기'}
            aria-label={sidebarCollapsed ? '사이드바 열기' : '사이드바 닫기'}
            className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] transition-colors cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4.5 h-4.5" />
            ) : (
              <PanelLeftClose className="w-4.5 h-4.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedRoomFilter('all');
              setActiveNav('dashboard');
            }}
            className="flex items-center text-left cursor-pointer group min-w-0"
          >
            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight whitespace-nowrap truncate">
              전주신동초 특별실 관리
            </h1>
          </button>
        </div>

        {/* Center Search Input */}
        <div className="order-3 w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-md sm:mx-2 flex items-center justify-center">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setActiveNav('all-reservations');
                }
              }}
              placeholder="특별실, 예약 교사, 학급 검색..."
              className="w-full pl-9 pr-3.5 py-1.5 min-h-[40px] sm:min-h-[34px] text-xs sm:text-sm bg-[var(--glass-surface-subtle)] hover:bg-[var(--glass-surface-hover)] border border-[var(--glass-border)] rounded-[6px] focus:bg-[var(--bg-canvas)] focus:outline-none focus:border-[var(--accent-primary)] transition-colors text-[var(--text-primary)] placeholder:text-[var(--text-subtle)]"
            />
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-[6px] border border-[var(--glass-border)] bg-[var(--bg-canvas)] hover:bg-[var(--glass-surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
            title={isDarkMode ? '화이트 모드로 전환' : '다크 모드로 전환'}
            aria-label={isDarkMode ? '화이트 모드로 전환' : '다크 모드로 전환'}
          >
            {isDarkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <GlassButton
            type="button"
            variant="primary"
            size="md"
            onClick={() => handleOpenNewModal()}
          >
            <Plus className="w-4 h-4" />
            <span>새 예약 등록</span>
          </GlassButton>

          {/* Google Authentication / User Profile */}
          {currentUser.uid === 'sindong_admin_default' ? (
            <div className="flex items-center pl-2 border-l border-[var(--glass-divider)]">
              <button
                type="button"
                onClick={() => {
                  setLoginModalError(null);
                  setLoginModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-[6px] bg-[var(--bg-canvas)] hover:bg-[var(--glass-surface-subtle)] border border-[var(--glass-border-strong)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Google 계정 로그인"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span className="hidden sm:inline">Google 로그인</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 pl-2 border-l border-[var(--glass-divider)]">
              <button
                type="button"
                onClick={() => setUserProfileModalOpen(true)}
                className="flex items-center gap-2 min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-[6px] bg-[var(--bg-canvas)] hover:bg-[var(--glass-surface-subtle)] border border-[var(--glass-border-strong)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer group"
                title="프로필 및 학년/반 설정"
              >
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || ''}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[var(--accent-primary)] text-[var(--accent-foreground)] flex items-center justify-center text-[10px] font-bold">
                    {(currentUser.displayName || '선')[0]}
                  </span>
                )}
                <span className="max-w-[130px] truncate">
                  {safeTeacherDisplayName}
                  {currentUser.defaultClassLabel ? ` (${currentUser.defaultClassLabel})` : ''}
                </span>
                <Edit3 className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-[6px] border border-[var(--glass-border)] bg-[var(--bg-canvas)] hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger-text)] text-[var(--text-muted)] transition-colors cursor-pointer"
                title="로그아웃"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ================================================================== */}
      {/* Doc-First Workspace Shell: Warm Gray Sidebar + Paper Main Canvas   */}
      {/* ================================================================== */}
      <div className="flex-1 flex items-stretch min-h-0">
        {/* Left Warm Gray Sidebar (Completely Hidden When Collapsed) */}
        {!sidebarCollapsed && (
          <aside className="bg-[var(--bg-surface)] border-r border-[var(--glass-border)] py-4 px-2.5 w-60 flex-col shrink-0 hidden lg:flex">
            <div className="flex-1 space-y-5 overflow-y-auto pr-0.5">
            {/* Group 1: 학교 업무 (D/W/M/S Alphabet Markers Preserved) */}
            <div className="space-y-0.5">
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  학교 업무
                </div>
              )}
              <SidebarItem
                icon={<LayoutDashboard className="w-4.5 h-4.5" />}
                label="홈 대시보드"
                active={activeNav === 'dashboard'}
                collapsed={sidebarCollapsed}
                onClick={() => {
                  setSelectedRoomFilter('all');
                  setActiveNav('dashboard');
                }}
              />
              <SidebarItem
                icon={
                  <span className="w-4.5 h-4.5 inline-flex items-center justify-center text-[15px] font-extrabold leading-none">
                    D
                  </span>
                }
                label="일간 예약 달력"
                active={activeNav === 'daily-calendar'}
                collapsed={sidebarCollapsed}
                onClick={() => {
                  setSelectedRoomFilter('all');
                  setCalendarViewMode('day');
                  setActiveNav('daily-calendar');
                }}
              />
              <SidebarItem
                icon={
                  <span className="w-4.5 h-4.5 inline-flex items-center justify-center text-[15px] font-extrabold leading-none">
                    W
                  </span>
                }
                label="주간 예약 달력"
                active={activeNav === 'weekly-calendar'}
                collapsed={sidebarCollapsed}
                onClick={() => {
                  setSelectedRoomFilter('all');
                  setCalendarViewMode('week');
                  setActiveNav('weekly-calendar');
                }}
              />
              <SidebarItem
                icon={
                  <span className="w-4.5 h-4.5 inline-flex items-center justify-center text-[15px] font-extrabold leading-none">
                    M
                  </span>
                }
                label="월간 예약 달력"
                active={activeNav === 'calendar'}
                collapsed={sidebarCollapsed}
                onClick={() => {
                  setSelectedRoomFilter('all');
                  setActiveNav('calendar');
                }}
              />
              <SidebarItem
                icon={
                  <span className="w-4.5 h-4.5 inline-flex items-center justify-center text-[15px] font-extrabold leading-none">
                    S
                  </span>
                }
                label="학기별 예약 달력"
                active={activeNav === 'semester-calendar'}
                collapsed={sidebarCollapsed}
                onClick={() => {
                  setSelectedRoomFilter('all');
                  setActiveNav('semester-calendar');
                }}
              />
            </div>

            {/* Group 2: 예약 관리 */}
            <div className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  예약 관리
                </div>
              )}
              <SidebarItem
                icon={<User className="w-4.5 h-4.5" />}
                label="내 예약 모아보기"
                badge={myReservationCount > 0 ? myReservationCount : undefined}
                active={activeNav === 'my-reservations'}
                collapsed={sidebarCollapsed}
                onClick={() => setActiveNav('my-reservations')}
              />
              <SidebarItem
                icon={<ListChecks className="w-4.5 h-4.5" />}
                label="전체 예약 목록"
                active={activeNav === 'all-reservations'}
                collapsed={sidebarCollapsed}
                onClick={() => setActiveNav('all-reservations')}
              />
            </div>

            {/* Group 3: 시설 관리 */}
            <div className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  시설 관리
                </div>
              )}
              <SidebarItem
                icon={<Settings className="w-4.5 h-4.5" />}
                label="특별실 관리"
                active={activeNav === 'room-manage'}
                collapsed={sidebarCollapsed}
                onClick={() => setActiveNav('room-manage')}
              />
            </div>

            {/* Group 4: 운영 관리 */}
            <div className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 pb-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  운영 관리
                </div>
              )}
              <SidebarItem
                icon={<Megaphone className="w-4.5 h-4.5" />}
                label="공지사항"
                active={activeNav === 'announcements'}
                collapsed={sidebarCollapsed}
                onClick={() => setActiveNav('announcements')}
              />
              <SidebarItem
                icon={<Clock className="w-4 h-4" />}
                label="시간표 시정 설정"
                active={activeNav === 'system-settings'}
                collapsed={sidebarCollapsed}
                onClick={() => setActiveNav('system-settings')}
              />
            </div>
          </div>

          {/* Bottom Profile Card */}
          <button
            type="button"
            onClick={() => {
              if (currentUser.uid === 'sindong_admin_default') {
                setLoginModalError(null);
                setLoginModalOpen(true);
              } else {
                setUserProfileModalOpen(true);
              }
            }}
            className="mt-4 w-full text-left p-2.5 rounded-[8px] bg-[var(--bg-canvas)] border border-[var(--glass-border)] hover:border-[var(--glass-border-strong)] flex items-center gap-2.5 cursor-pointer transition-colors group"
          >
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || ''}
                className="w-7 h-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)] border border-[var(--accent-soft-border)] flex items-center justify-center font-bold text-xs shrink-0">
                <User className="w-3.5 h-3.5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {safeTeacherDisplayName}
              </div>
              <div className="text-[11px] text-[var(--accent-primary)] font-medium flex items-center gap-1 truncate">
                <span className="truncate">{currentUser.defaultClassLabel || '학년/반 설정'}</span>
                <Edit3 className="w-3 h-3 shrink-0" />
              </div>
            </div>
          </button>
        </aside>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-[var(--glass-overlay-scrim)] backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 bg-[var(--bg-surface)] border-r border-[var(--glass-border)] h-full flex flex-col p-5 z-10">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-divider)]">
                <span className="font-semibold text-sm text-[var(--text-primary)]">전주신동초 메뉴</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="p-1.5 rounded-[6px] border border-[var(--glass-border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] cursor-pointer"
                    title={isDarkMode ? '화이트 모드로 전환' : '다크 모드로 전환'}
                  >
                    {isDarkMode ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4 text-[var(--text-secondary)]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="메뉴 닫기"
                    className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="py-4 space-y-4 flex-1 overflow-y-auto">
                <div className="space-y-1">
                  <div className="px-2 text-[11px] font-bold text-[var(--text-muted)]">학교 업무</div>
                  <SidebarItem
                    icon={<LayoutDashboard className="w-4 h-4" />}
                    label="홈 대시보드"
                    active={activeNav === 'dashboard'}
                    onClick={() => {
                      setSelectedRoomFilter('all');
                      setActiveNav('dashboard');
                      setMobileMenuOpen(false);
                    }}
                  />
                  <SidebarItem
                    icon={<Calendar className="w-4 h-4" />}
                    label="일간 예약 달력"
                    active={activeNav === 'daily-calendar'}
                    onClick={() => {
                      setSelectedRoomFilter('all');
                      setCalendarViewMode('day');
                      setActiveNav('daily-calendar');
                      setMobileMenuOpen(false);
                    }}
                  />
                  <SidebarItem
                    icon={<CalendarRange className="w-4 h-4" />}
                    label="주간 예약 달력"
                    active={activeNav === 'weekly-calendar'}
                    onClick={() => {
                      setSelectedRoomFilter('all');
                      setCalendarViewMode('week');
                      setActiveNav('weekly-calendar');
                      setMobileMenuOpen(false);
                    }}
                  />
                  <SidebarItem
                    icon={<CalendarDays className="w-4 h-4" />}
                    label="월간 예약 달력"
                    active={activeNav === 'calendar'}
                    onClick={() => {
                      setSelectedRoomFilter('all');
                      setActiveNav('calendar');
                      setMobileMenuOpen(false);
                    }}
                  />
                  <SidebarItem
                    icon={<CalendarDays className="w-4 h-4" />}
                    label="학기별 예약 달력"
                    active={activeNav === 'semester-calendar'}
                    onClick={() => {
                      setSelectedRoomFilter('all');
                      setActiveNav('semester-calendar');
                      setMobileMenuOpen(false);
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <div className="px-2 text-[11px] font-bold text-[var(--text-muted)]">예약 관리</div>
                  <SidebarItem
                    icon={<User className="w-4 h-4" />}
                    label="내 예약 모아보기"
                    badge={myReservationCount > 0 ? myReservationCount : undefined}
                    active={activeNav === 'my-reservations'}
                    onClick={() => {
                      setActiveNav('my-reservations');
                      setMobileMenuOpen(false);
                    }}
                  />
                  <SidebarItem
                    icon={<ListChecks className="w-4 h-4" />}
                    label="전체 예약 목록"
                    active={activeNav === 'all-reservations'}
                    onClick={() => {
                      setActiveNav('all-reservations');
                      setMobileMenuOpen(false);
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <div className="px-2 text-[11px] font-bold text-[var(--text-muted)]">시설 관리</div>
                  <SidebarItem
                    icon={<Settings className="w-4 h-4" />}
                    label="특별실 관리"
                    active={activeNav === 'room-manage'}
                    onClick={() => {
                      setActiveNav('room-manage');
                      setMobileMenuOpen(false);
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <div className="px-2 text-[11px] font-bold text-[var(--text-muted)]">운영 관리</div>
                  <SidebarItem
                    icon={<Megaphone className="w-4 h-4" />}
                    label="공지사항"
                    active={activeNav === 'announcements'}
                    onClick={() => {
                      setActiveNav('announcements');
                      setMobileMenuOpen(false);
                    }}
                  />
                  <SidebarItem
                    icon={<Clock className="w-4 h-4" />}
                    label="시간표 시정 설정"
                    active={activeNav === 'system-settings'}
                    onClick={() => {
                      setActiveNav('system-settings');
                      setMobileMenuOpen(false);
                    }}
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--glass-divider)]">
                {currentUser.uid === 'sindong_admin_default' ? (
                  <GlassButton
                    type="button"
                    variant="primary"
                    size="md"
                    className="w-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setLoginModalError(null);
                      setLoginModalOpen(true);
                    }}
                  >
                    <User className="w-4 h-4" />
                    <span>교직원 / Google 로그인</span>
                  </GlassButton>
                ) : (
                  <div className="flex items-center justify-between p-2.5 rounded-[8px] glass-panel-subtle">
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {safeTeacherDisplayName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        전주신동초 교직원
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleLogout();
                        setMobileMenuOpen(false);
                      }}
                      className="p-1.5 rounded-[6px] text-[var(--semantic-danger-text)] hover:bg-[var(--semantic-danger-bg)] cursor-pointer"
                      title="로그아웃"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* Main Paper Workspace Canvas                                      */}
        {/* ================================================================ */}
        <main className="bg-[var(--bg-canvas)] flex-1 p-3.5 sm:p-5 lg:px-7 lg:py-6 overflow-y-auto flex flex-col justify-between gap-6 min-w-0">
          <div key={activeNav} className="space-y-5 kinetic-enter">
            {!roomsLoaded && !resLoaded ? (
              <GlassSkeleton />
            ) : (
              <>
                {activeNav === 'calendar' && (
                  <MonthlyCalendarView
                    referenceDate={referenceDate}
                    onSelectDateToTimetable={(d) => {
                      setReferenceDate(d);
                      setCalendarViewMode('day');
                      setActiveNav('daily-calendar');
                    }}
                    reservations={reservations}
                    rooms={rooms}
                    selectedRoomFilter={selectedRoomFilter}
                    onChangeRoomFilter={setSelectedRoomFilter}
                    onSwitchViewMode={(mode) => {
                      if (mode === 'semester') {
                        setActiveNav('semester-calendar');
                      } else if (mode === 'week') {
                        setCalendarViewMode('week');
                        setActiveNav('weekly-calendar');
                      } else {
                        setCalendarViewMode('day');
                        setActiveNav('daily-calendar');
                      }
                    }}
                    periods={periods}
                    onClickReservation={handleOpenDetailModal}
                  />
                )}

                {(activeNav === 'dashboard' || activeNav === 'semester-calendar') && (
                  <SemesterCalendarView
                    referenceDate={referenceDate}
                    onSelectDateToTimetable={(d) => {
                      setReferenceDate(d);
                      setCalendarViewMode('day');
                      setActiveNav('daily-calendar');
                    }}
                    reservations={reservations}
                    rooms={rooms}
                    selectedRoomFilter={selectedRoomFilter}
                    onChangeRoomFilter={setSelectedRoomFilter}
                    onSwitchViewMode={(mode) => {
                      if (mode === 'month') {
                        setActiveNav('calendar');
                      } else if (mode === 'week') {
                        setCalendarViewMode('week');
                        setActiveNav('weekly-calendar');
                      } else {
                        setCalendarViewMode('day');
                        setActiveNav('daily-calendar');
                      }
                    }}
                    periods={periods}
                    onClickReservation={handleOpenDetailModal}
                  />
                )}

                {(activeNav === 'all-reservations' ||
                  activeNav === 'recurring-reservations' ||
                  activeNav === 'my-reservations') && (
                  <ReservationListView
                    mode={
                      activeNav === 'my-reservations'
                        ? 'my'
                        : activeNav === 'recurring-reservations'
                        ? 'recurring'
                        : 'all'
                    }
                    currentUser={currentUser}
                    onLogin={() => {
                      setLoginModalError(null);
                      setLoginModalOpen(true);
                    }}
                    reservations={reservations}
                    rooms={rooms}
                    periods={periods}
                    initialSearch={searchQuery}
                    onOpenNewModal={(recurring) => handleOpenNewModal({ recurring })}
                    onSelectReservation={handleOpenDetailModal}
                    onSuccessMessage={showToast}
                  />
                )}

                {(activeNav === 'room-list' || activeNav === 'room-manage') && (
                  <RoomDirectoryAndManageView
                    isManageMode={activeNav === 'room-manage'}
                    rooms={rooms}
                    reservations={reservations}
                    periods={periods}
                    referenceDate={referenceDate}
                    onQuickReserveRoom={(roomId) => handleOpenNewModal({ roomId })}
                    onSelectReservation={handleOpenDetailModal}
                    onSuccessMessage={showToast}
                  />
                )}

                {activeNav === 'announcements' && (
                  <AnnouncementsView
                    announcements={announcements}
                    onSuccessMessage={showToast}
                  />
                )}

                {activeNav === 'system-settings' && (
                  <SystemSettingsView
                    settings={settings}
                    auditLogs={auditLogs}
                    onSuccessMessage={showToast}
                  />
                )}

                {/* Timetable (Daily & Weekly Views) */}
                {(activeNav === 'timetable' ||
                  activeNav === 'daily-calendar' ||
                  activeNav === 'weekly-calendar') && (
                  <div className="w-full space-y-4">
                    {/* Timetable Date Navigator Header */}
                    <div className="glass-panel p-3.5 px-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <h2 className="doc-heading text-lg sm:text-xl font-semibold text-[var(--text-primary)] tracking-tight tabular-nums">
                          {calendarViewMode === 'week'
                            ? formatWeekRangeLabel(referenceDate)
                            : formatKoreanDate(referenceDate)}
                        </h2>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const delta = calendarViewMode === 'week' ? -7 : -1;
                              setReferenceDate(addDays(referenceDate, delta));
                            }}
                            aria-label="이전"
                            className="p-1.5 rounded-[6px] border border-[var(--glass-border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--glass-surface-subtle)] text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const delta = calendarViewMode === 'week' ? 7 : 1;
                              setReferenceDate(addDays(referenceDate, delta));
                            }}
                            aria-label="다음"
                            className="p-1.5 rounded-[6px] border border-[var(--glass-border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--glass-surface-subtle)] text-[var(--text-primary)] transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <GlassButton
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setReferenceDate(getTodayStr())}
                          >
                            오늘
                          </GlassButton>
                        </div>
                      </div>

                      {/* Day vs Week vs Month vs Semester view toggle */}
                      <GlassSegmentedTabs
                        value={timetableViewTabValue}
                        onChange={(mode) => {
                          setSelectedRoomFilter('all');
                          if (mode === 'day') {
                            setCalendarViewMode('day');
                            if (activeNav === 'weekly-calendar') setActiveNav('daily-calendar');
                          } else if (mode === 'week') {
                            setCalendarViewMode('week');
                            if (activeNav === 'daily-calendar') setActiveNav('weekly-calendar');
                          } else if (mode === 'month') {
                            setActiveNav('calendar');
                          } else {
                            setActiveNav('semester-calendar');
                          }
                        }}
                        items={[
                          { id: 'day', label: '일간 보기' },
                          { id: 'week', label: '주간 보기' },
                          { id: 'month', label: '월간 보기' },
                          { id: 'semester', label: '학기별 보기' },
                        ]}
                      />
                    </div>

                    {/* Special Room Filter Bar */}
                    <div className="glass-panel-subtle p-3 px-4 sm:px-5 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">
                          특별실 필터
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedRoomFilter('all')}
                          className={`px-3 py-1 rounded-[6px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            selectedRoomFilter === 'all'
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)] font-semibold'
                              : 'bg-[var(--bg-canvas)] border border-[var(--glass-border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]'
                          }`}
                        >
                          전체보기
                        </button>
                        {rooms
                          .filter((r) => r.active)
                          .map((room) => {
                            const c =
                              ROOM_COLOR_PALETTE[room.colorKey] || ROOM_COLOR_PALETTE.purple;
                            const isSelected = selectedRoomFilter === room.id;
                            return (
                              <button
                                key={room.id}
                                type="button"
                                onClick={() => setSelectedRoomFilter(room.id)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-xs font-medium transition-colors cursor-pointer ${
                                  isSelected
                                    ? `${c.bg} ${c.border} ${c.text} font-semibold border ring-1 ring-current/20`
                                    : 'bg-[var(--bg-canvas)] border border-[var(--glass-border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)]'
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full ${c.badgeBg}`} />
                                {room.name}
                              </button>
                            );
                          })}
                      </div>

                      {selectedRoomFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSelectedRoomFilter('all')}
                          className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                        >
                          전체보기로 초기화
                        </button>
                      )}
                    </div>

                    {/* Week Columns (Mobile Thumb Day Scroller + Desktop 5-Column Board) */}
                    {calendarViewMode === 'week' ? (
                      <div className="space-y-3">
                        {/* Mobile Horizontal Day Scroller */}
                        <div className="grid grid-cols-5 gap-1.5 sm:hidden">
                          {weekDays.map((day) => {
                            const isDayActive = day.date === referenceDate;
                            return (
                              <button
                                key={`m-sc-${day.date}`}
                                type="button"
                                onClick={() => setReferenceDate(day.date)}
                                className={`min-h-[48px] py-1.5 px-1 rounded-[6px] flex flex-col items-center justify-center transition-colors cursor-pointer spatial-press ${
                                  isDayActive
                                    ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                                    : day.isToday
                                    ? 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success-text)] border border-[var(--semantic-success-border)]'
                                    : 'bg-[var(--glass-surface-subtle)] text-[var(--text-primary)] border border-[var(--glass-border)]'
                                }`}
                              >
                                <span className="text-[10px] font-medium opacity-85">
                                  {day.dayName.replace('요일', '')}
                                </span>
                                <span className="text-xs font-bold tabular-nums">
                                  {Number(day.date.split('-')[2])}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                        {weekDays.map((day) => {
                          const dayReservations = reservations.filter(
                            (r) =>
                              r.status === 'confirmed' &&
                              r.date === day.date &&
                              (selectedRoomFilter === 'all' || r.roomId === selectedRoomFilter)
                          );
                          const isDayActive = day.date === referenceDate;

                          return (
                            <div
                              key={day.date}
                              className={`${isDayActive ? 'flex' : 'hidden sm:flex'} flex-col space-y-2`}
                            >
                              {/* Column Header */}
                              <div
                                onClick={() => setReferenceDate(day.date)}
                                className={`p-2.5 rounded-[8px] text-center cursor-pointer transition-colors ${
                                  day.isToday
                                    ? 'bg-[var(--semantic-success-bg)] border border-[var(--semantic-success-border)]'
                                    : isDayActive
                                    ? 'bg-[var(--accent-soft)] border border-[var(--accent-soft-border)]'
                                    : 'glass-panel-subtle hover:bg-[var(--glass-surface-hover)]'
                                }`}
                              >
                                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                  {day.dayName}
                                </div>
                                <div className="mt-0.5 flex items-center justify-center">
                                  <span
                                    className={`inline-flex items-center justify-center w-6.5 h-6.5 text-xs font-bold rounded-[6px] tabular-nums ${
                                      day.isToday
                                        ? 'bg-[var(--accent-secondary)] text-[var(--accent-foreground)]'
                                        : isDayActive
                                        ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                                        : 'text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {Number(day.date.split('-')[2])}
                                  </span>
                                </div>
                              </div>

                              {/* 1 ~ 6교시 및 점심시간 Slot Cards */}
                              <div className="flex flex-col space-y-1.5">
                                {periods.map((p) => {
                                  const matchingRes = dayReservations.filter((r) =>
                                    isPeriodInReservation(p.period, r.startPeriod, r.endPeriod)
                                  );

                                  if (matchingRes.length > 0) {
                                    return (
                                      <div key={p.period} className="space-y-1.5">
                                        {matchingRes.map((r) => {
                                          const c =
                                            ROOM_COLOR_PALETTE[r.roomColor] ||
                                            ROOM_COLOR_PALETTE.purple;
                                          return (
                                            <div
                                              key={r.id}
                                              onClick={() => handleOpenDetailModal(r)}
                                              className={`p-2.5 rounded-[6px] border text-left cursor-pointer hover:opacity-90 transition-opacity ${c.bg} ${c.border}`}
                                            >
                                              <div className={`flex items-center justify-between text-[11px] font-semibold ${c.subtext}`}>
                                                <span>{p.label}</span>
                                                <span className="tabular-nums text-[10px]">
                                                  {p.startTime}~{p.endTime}
                                                </span>
                                              </div>
                                              <div className="mt-1 flex items-center justify-between gap-1.5 min-w-0">
                                                <div className={`font-bold text-xs truncate ${c.text}`}>
                                                  {r.roomName}
                                                </div>
                                                <div className={`text-[11px] font-medium shrink-0 whitespace-nowrap ${c.subtext}`}>
                                                  {r.classLabel}
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    );
                                  }

                                  return (
                                    <button
                                      key={p.period}
                                      type="button"
                                      onClick={() =>
                                        handleOpenNewModal({
                                          date: day.date,
                                          period: p.period,
                                          roomId:
                                            selectedRoomFilter !== 'all'
                                              ? selectedRoomFilter
                                              : undefined,
                                        })
                                      }
                                      className="group w-full py-2 px-2.5 rounded-[6px] glass-panel-subtle hover:border-[var(--accent-primary)] hover:bg-[var(--bg-canvas)] text-[var(--text-primary)] font-medium text-xs transition-colors text-center flex items-center justify-between cursor-pointer"
                                    >
                                      <span className="font-semibold text-[var(--text-secondary)] group-hover:text-[var(--accent-primary)]">
                                        {p.label}
                                      </span>
                                      <span className="text-[11px] text-[var(--text-muted)] group-hover:text-[var(--text-primary)] tabular-nums">
                                        {p.startTime}~{p.endTime}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                        </div>
                      </div>
                    ) : (
                      /* Day View */
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {rooms
                          .filter(
                            (r) => selectedRoomFilter === 'all' || r.id === selectedRoomFilter
                          )
                          .map((room) => {
                            const c =
                              ROOM_COLOR_PALETTE[room.colorKey] || ROOM_COLOR_PALETTE.purple;
                            const roomDayRes = reservations.filter(
                              (r) =>
                                r.status === 'confirmed' &&
                                r.date === referenceDate &&
                                r.roomId === room.id
                            );

                            return (
                              <div
                                key={room.id}
                                className="glass-panel p-4 space-y-3"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${c.badgeBg}`} />
                                    <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                                      {room.name}
                                    </span>
                                    <span className="text-xs text-[var(--text-muted)] shrink-0">
                                      ({room.location})
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenNewModal({
                                        date: referenceDate,
                                        roomId: room.id,
                                      })
                                    }
                                    className="text-xs font-medium text-[var(--accent-primary)] bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] px-2.5 py-1 rounded-[6px] cursor-pointer hover:bg-[var(--accent-primary)] hover:text-[var(--accent-foreground)] transition-colors shrink-0 whitespace-nowrap"
                                  >
                                    + 예약
                                  </button>
                                </div>

                                <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5">
                                  {periods.map((p) => {
                                    const res = roomDayRes.find((r) =>
                                      isPeriodInReservation(p.period, r.startPeriod, r.endPeriod)
                                    );
                                      if (res) {
                                        return (
                                          <div
                                            key={p.period}
                                            onClick={() => handleOpenDetailModal(res)}
                                            className={`min-h-[48px] p-2 rounded-[6px] border text-center cursor-pointer text-[11px] truncate flex flex-col justify-center hover:opacity-90 transition-opacity ${c.bg} ${c.border}`}
                                            title={`${p.label} (${p.startTime}~${p.endTime}) · ${res.classLabel}`}
                                          >
                                            <div className={`font-semibold ${c.text}`}>
                                              {p.label}
                                            </div>
                                            <div className={`text-[10px] tabular-nums ${c.subtext}`}>
                                              {p.startTime}~{p.endTime}
                                            </div>
                                            <div className={`text-[11px] font-bold truncate mt-0.5 ${c.text}`}>
                                              {res.classLabel}
                                            </div>
                                          </div>
                                        );
                                      }
                                      return (
                                        <button
                                          key={p.period}
                                          type="button"
                                          onClick={() =>
                                            handleOpenNewModal({
                                              date: referenceDate,
                                              period: p.period,
                                              roomId: room.id,
                                            })
                                          }
                                          title={`${p.label} (${p.startTime}~${p.endTime})`}
                                          className="min-h-[48px] p-2 rounded-[6px] glass-panel-subtle hover:border-[var(--accent-primary)] hover:bg-[var(--bg-canvas)] text-center text-[11px] transition-colors cursor-pointer flex flex-col justify-center"
                                        >
                                          <div className="font-semibold text-[var(--text-primary)]">
                                            {p.label}
                                          </div>
                                          <div className="text-[10px] text-[var(--text-muted)] tabular-nums">
                                            {p.startTime}~{p.endTime}
                                          </div>
                                          <div className="text-[11px] text-[var(--semantic-success-text)] font-semibold mt-0.5">
                                            가능
                                          </div>
                                        </button>
                                      );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
                {![
                  'dashboard',
                  'timetable',
                  'daily-calendar',
                  'weekly-calendar',
                  'calendar',
                  'semester-calendar',
                  'all-reservations',
                  'recurring-reservations',
                  'my-reservations',
                  'room-list',
                  'room-manage',
                  'announcements',
                  'system-settings',
                ].includes(activeNav) && (
                  <GlassErrorState
                    title="요청하신 화면을 찾을 수 없습니다"
                    description="선택된 메뉴 경로가 변경되었거나 유효하지 않습니다. 홈 대시보드로 이동해 주세요."
                    onAction={() => setActiveNav('dashboard')}
                  />
                )}
              </>
            )}
          </div>

          {/* Quiet Footer */}
          <footer className="pt-3 border-t border-[var(--glass-divider)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>전주신동초등학교 특별실 통합 예약 관리</span>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Paper Thumb Navigation Bar */}
      <nav
        aria-label="모바일 주요 메뉴"
        className="fixed bottom-0 left-0 right-0 z-40 h-14 px-2 bg-[var(--bg-canvas)] border-t border-[var(--glass-border)] grid grid-cols-5 items-center lg:hidden"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedRoomFilter('all');
            setActiveNav('dashboard');
          }}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium transition-colors cursor-pointer ${
            activeNav === 'dashboard' || activeNav === 'semester-calendar'
              ? 'text-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <LayoutDashboard className="w-[18px] h-[18px]" />
          <span className="whitespace-nowrap">학기·홈</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedRoomFilter('all');
            setCalendarViewMode('day');
            setActiveNav('daily-calendar');
          }}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium transition-colors cursor-pointer ${
            activeNav === 'daily-calendar'
              ? 'text-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Calendar className="w-[18px] h-[18px]" />
          <span className="whitespace-nowrap">일간</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedRoomFilter('all');
            setCalendarViewMode('week');
            setActiveNav('weekly-calendar');
          }}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium transition-colors cursor-pointer ${
            activeNav === 'weekly-calendar'
              ? 'text-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <CalendarRange className="w-[18px] h-[18px]" />
          <span className="whitespace-nowrap">주간</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedRoomFilter('all');
            setActiveNav('calendar');
          }}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium transition-colors cursor-pointer ${
            activeNav === 'calendar'
              ? 'text-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <CalendarDays className="w-[18px] h-[18px]" />
          <span className="whitespace-nowrap">월간</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium transition-colors cursor-pointer ${
            mobileMenuOpen ||
            [
              'my-reservations',
              'all-reservations',
              'room-manage',
              'announcements',
              'system-settings',
            ].includes(activeNav)
              ? 'text-[var(--accent-primary)] bg-[var(--accent-soft)] font-semibold'
              : 'text-[var(--text-muted)]'
          }`}
        >
          <Menu className="w-[18px] h-[18px]" />
          <span className="whitespace-nowrap">더보기</span>
        </button>
      </nav>

      {/* Command Palette (⌘K) */}
      <CommandPaletteModal
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        rooms={rooms}
        onNavigate={(nav) => {
          setSelectedRoomFilter('all');
          if (nav === 'daily-calendar') setCalendarViewMode('day');
          if (nav === 'weekly-calendar') setCalendarViewMode('week');
          setActiveNav(nav);
        }}
        onQuickReserve={(roomId) => handleOpenNewModal({ roomId })}
        onToggleTheme={toggleTheme}
      />

      {/* Reservation Modal */}
      <ReservationModal
        isOpen={resModalOpen}
        onClose={() => {
          setResModalOpen(false);
          setSelectedReservation(null);
        }}
        mode={resModalMode}
        initialDate={resModalInitialDate}
        initialPeriod={resModalInitialPeriod}
        initialRoomId={resModalInitialRoomId}
        initialRecurrence={resModalInitialRecurrence}
        selectedReservation={selectedReservation}
        rooms={rooms}
        reservations={reservations}
        periods={periods}
        currentUser={currentUser}
        onSuccessMessage={showToast}
      />

      {/* Login Modal */}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          showToast(`${user.displayName} 선생님, 환영합니다!`);
        }}
        initialError={loginModalError}
      />

      {/* Profile Modal */}
      <UserProfileModal
        isOpen={userProfileModalOpen}
        onClose={() => setUserProfileModalOpen(false)}
        currentUser={currentUser}
        onUpdateUser={(updated: AppUser) => {
          setCurrentUser(updated);
        }}
        onShowToast={showToast}
      />
    </div>
  );
}

// ============================================================================
// Sidebar Navigation Item Helper (Quiet Notion-Style Sidebar Row)
// ============================================================================
function SidebarItem({
  icon,
  label,
  badge,
  active = false,
  collapsed = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  badge?: number | string;
  active?: boolean;
  collapsed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={`w-full flex items-center justify-between py-2 min-h-[36px] text-[13.5px] rounded-[6px] transition-colors cursor-pointer overflow-hidden ${
        active
          ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-hover)] font-medium'
      } ${collapsed ? 'justify-center px-0' : 'px-2.5'}`}
    >
      <div className={`flex items-center gap-2.5 truncate ${collapsed ? 'justify-center w-full' : ''}`}>
        <span className="shrink-0 flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">{icon}</span>
        {!collapsed && <span className="truncate">{label}</span>}
      </div>
      {!collapsed && badge !== undefined && Number(badge) > 0 && (
        <span
          className={`px-1.5 py-0.5 text-[11px] font-semibold rounded-[4px] tabular-nums ${
            active
              ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
              : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--glass-border)]'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
