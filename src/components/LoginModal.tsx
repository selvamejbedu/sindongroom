import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  LogIn,
  User,
  X,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  parseAuthError,
  signInWithGoogle,
  AuthErrorInfo,
} from '../firebase';
import { AppUser } from '../types';
import { syncUserProfile, saveUserProfileInfo } from '../services/firestoreService';
import { GlassButton, GlassInput, GlassModal } from './GlassUI';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: AppUser) => void;
  initialError?: AuthErrorInfo | null;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  initialError = null,
}) => {
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInfo | null>(initialError);
  const [copied, setCopied] = useState(false);

  // Quick teacher name and grade/class state
  const [customName, setCustomName] = useState(() => {
    try {
      const savedUser = localStorage.getItem('sindong_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed.displayName && !parsed.displayName.includes('@') && parsed.displayName !== 'admin') {
          return parsed.displayName;
        }
      }
    } catch {}
    return localStorage.getItem('sindong_teacher_name') || '';
  });
  const [customGradeClass, setCustomGradeClass] = useState(() => {
    return localStorage.getItem('sindong_class_label') || '';
  });

  useEffect(() => {
    if (isOpen) {
      try {
        const savedUser = localStorage.getItem('sindong_user');
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          if (parsed.displayName && !parsed.displayName.includes('@') && parsed.displayName !== 'admin') {
            setCustomName(parsed.displayName);
          }
          if (parsed.defaultClassLabel) {
            setCustomGradeClass(parsed.defaultClassLabel);
          }
        }
      } catch {}
      const savedName = localStorage.getItem('sindong_teacher_name');
      if (savedName && !savedName.includes('@')) {
        setCustomName(savedName);
      }
      const savedClass = localStorage.getItem('sindong_class_label');
      if (savedClass) {
        setCustomGradeClass(savedClass);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : '';
  const firebaseConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  const handleCopyDomain = () => {
    if (!currentHostname) return;
    navigator.clipboard.writeText(currentHostname);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleExecuteGoogleLogin = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const fbUser = await signInWithGoogle();
      const profile = await syncUserProfile(fbUser);
      const gradeClass = customGradeClass.trim() || localStorage.getItem('sindong_class_label') || '';
      const teacherName = customName.trim() || localStorage.getItem('sindong_teacher_name') || '';

      if (gradeClass) {
        profile.defaultClassLabel = gradeClass;
        try {
          localStorage.setItem('sindong_class_label', gradeClass);
        } catch {}
      }
      if (teacherName && (!profile.displayName || profile.displayName.includes('@') || profile.displayName === '특별실 관리자')) {
        profile.displayName = teacherName;
        try {
          localStorage.setItem('sindong_teacher_name', teacherName);
        } catch {}
      }

      if (fbUser.uid) {
        await saveUserProfileInfo(fbUser.uid, {
          ...(teacherName ? { displayName: teacherName } : {}),
          ...(gradeClass ? { defaultClassLabel: gradeClass } : {}),
        });
      }

      onLoginSuccess(profile);
      onClose();
    } catch (err) {
      console.error('Google Login error in modal:', err);
      const parsed = parseAuthError(err);
      setAuthError(parsed);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLoginCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim() || '신동초 선생님';
    const classLabel = customGradeClass.trim() || '5학년 2반';

    const teacherUser: AppUser = {
      uid: `teacher_${Date.now()}`,
      email: null,
      displayName: name,
      photoURL: null,
      role: 'admin',
      schoolId: 'jeonju-sindong',
      defaultClassLabel: classLabel,
    };

    try {
      localStorage.setItem('sindong_user', JSON.stringify(teacherUser));
      localStorage.setItem('sindong_teacher_name', name);
      localStorage.setItem('sindong_class_label', classLabel);
    } catch {}

    onLoginSuccess(teacherUser);
    onClose();
  };

  return (
    <GlassModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-lg">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-divider)]">
        <h3 className="text-base font-bold text-[var(--text-primary)]">
          전주신동초 교직원 로그인
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="p-2 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--glass-surface-subtle)] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* Main Google Login Button */}
        <div>
          <button
            type="button"
            disabled={loading}
            onClick={handleExecuteGoogleLogin}
            className="w-full py-3 px-4 min-h-[44px] bg-[var(--bg-surface-2)] hover:bg-[var(--glass-surface-hover)] border border-[var(--glass-border-strong)] hover:border-[var(--accent-primary)] rounded-[16px] text-sm font-bold text-[var(--text-primary)] flex items-center justify-center gap-3 transition-all shadow-[var(--glass-specular-subtle)] spatial-press cursor-pointer group disabled:opacity-50"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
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
            <span>{loading ? 'Google 로그인 창 연결 중...' : 'Google 계정으로 공식 로그인'}</span>
          </button>
          <p className="text-[11px] text-[var(--text-muted)] text-center mt-2">
            전북교육청(@ai.jbedu.kr) 또는 개인 Google 계정으로 로그인 가능합니다.
          </p>
        </div>

        {/* Diagnostic Error Notice */}
        {authError && (
          <div className="p-4 rounded-[16px] bg-[var(--semantic-warning-bg)] border border-[var(--semantic-warning-border)] space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[var(--semantic-warning-text)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-bold text-[var(--semantic-warning-text)]">
                  {authError.isDomainError
                    ? 'Firebase 승인 도메인 등록 안내 (auth/unauthorized-domain)'
                    : authError.friendlyMessage}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {authError.isDomainError ? (
                    <>
                      현재 Cloud Run 호스트 주소가 Firebase 콘솔의 <strong>Authorized Domains</strong>에 아직 등록되지 않았습니다.
                    </>
                  ) : (
                    authError.message
                  )}
                </div>
              </div>
            </div>

            {authError.isDomainError && (
              <div className="pt-2 border-t border-[var(--semantic-warning-border)] space-y-2.5">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  해결 방법 (30초 소요):
                </div>
                <div className="flex items-center gap-2 p-2 glass-panel-subtle text-xs">
                  <span className="font-mono text-[11px] text-[var(--text-primary)] truncate flex-1">
                    {currentHostname}
                  </span>
                  <GlassButton
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleCopyDomain}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-[var(--semantic-success-text)]" />
                        <span>복사됨!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>도메인 복사</span>
                      </>
                    )}
                  </GlassButton>
                </div>

                <a
                  href={firebaseConsoleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-[12px] text-xs font-bold transition-colors shadow-xs"
                >
                  <span>Firebase 콘솔 Authorized Domains 설정 바로가기</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  콘솔 이동 후 <strong>[도메인 추가]</strong>에 위 주소를 붙여넣고 저장하면 즉시 Google 로그인이 정상 작동합니다.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Quick Teacher Sign-in option */}
        <div className="pt-4 border-t border-[var(--glass-divider)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-muted)]">
              선생님 성함으로 간편 시작
            </span>
          </div>
          <form onSubmit={handleQuickLoginCustom} className="p-4 rounded-[18px] glass-panel-subtle space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-primary)] mb-1">
                  선생님 성함
                </label>
                <GlassInput
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="예: 김민수 선생님"
                  className="py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--text-primary)] mb-1">
                  담당 학급 (자동 입력)
                </label>
                <GlassInput
                  type="text"
                  value={customGradeClass}
                  onChange={(e) => setCustomGradeClass(e.target.value)}
                  placeholder="예: 5학년 2반, 과학동아리"
                  className="py-1.5 text-xs"
                />
              </div>
            </div>
            <GlassButton type="submit" variant="primary" size="md" className="w-full">
              <LogIn className="w-3.5 h-3.5" />
              <span>정보 저장 및 사용하기</span>
            </GlassButton>
          </form>
        </div>
      </div>
    </GlassModal>
  );
};
