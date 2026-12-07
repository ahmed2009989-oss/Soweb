import React, { useState } from 'react';
import { Lock, Mail, User as UserIcon, Calendar, X } from 'lucide-react';
import { loginWithEmail, registerWithProfile } from '../firebase';
import type { Gender, UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  reasonMessage?: string;
  allowDismiss: boolean;
  onClose: () => void;
  onSuccess: (profile?: UserProfile) => void;
}

type AuthTab = 'login' | 'register';

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل؛ يمكنك تسجيل الدخول مباشرة.';
    case 'auth/weak-password':
      return 'كلمة المرور يجب أن تكون ٦ أحرف على الأقل.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/operation-not-allowed':
      return 'يرجى تفعيل تسجيل الدخول بالبريد وكلمة المرور من لوحة Firebase Console (Authentication -> Sign-in method -> Email/Password).';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالشبكة، تأكد من اتصال الإنترنت ثم حاول مجددًا.';
    default:
      return 'حدث خطأ أثناء العملية، يرجى المحاولة مرة أخرى.';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  reasonMessage,
  allowDismiss,
  onClose,
  onSuccess,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    if (tab === 'register') {
      if (name.trim().length < 2) {
        setErrorMsg('يرجى إدخال الاسم الكامل (حرفان على الأقل).');
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
        setErrorMsg('يرجى تحديد تاريخ الميلاد.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('كلمة المرور يجب أن تكون ٦ أحرف على الأقل.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await loginWithEmail(email, password);
        onSuccess();
      } else {
        const profile = await registerWithProfile({
          name,
          email,
          password,
          birthDate,
          gender,
        });
        onSuccess(profile);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#132A24]/55 p-3 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-5 sm:p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-modal-title"
              className="text-xl font-extrabold text-[#132A24]"
            >
              {tab === 'login' ? 'تسجيل الدخول إلى صوّب' : 'إنشاء حساب جديد'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52655E]">
              {reasonMessage ??
                'احفظ تقدمك عبر المستويات العشرين والمحطات الفرعية'}
            </p>
          </div>

          {allowDismiss && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52655E] hover:bg-[#FAF7F0]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Mode Switch Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors ${
              tab === 'login'
                ? 'bg-[#0F6B50] text-white'
                : 'text-[#3D524B] hover:text-[#132A24]'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setErrorMsg(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors ${
              tab === 'register'
                ? 'bg-[#0F6B50] text-white'
                : 'text-[#3D524B] hover:text-[#132A24]'
            }`}
          >
            حساب جديد
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-bold text-[#3D524B] mb-1"
              >
                الاسم
              </label>
              <div className="relative">
                <UserIcon
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52655E]"
                  aria-hidden="true"
                />
                <input
                  id="auth-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أحمد محمد"
                  className="w-full min-h-[44px] rounded-xl border border-[#DFD6C3] bg-[#FAF7F0] pr-10 pl-3 text-sm text-[#132A24] focus:border-[#0F6B50] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-bold text-[#3D524B] mb-1"
            >
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52655E]"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                required
                maxLength={120}
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[44px] rounded-xl border border-[#DFD6C3] bg-[#FAF7F0] pr-10 pl-3 text-left text-sm text-[#132A24] focus:border-[#0F6B50] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-bold text-[#3D524B] mb-1"
            >
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52655E]"
                aria-hidden="true"
              />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="٦ أحرف على الأقل"
                className="w-full min-h-[44px] rounded-xl border border-[#DFD6C3] bg-[#FAF7F0] pr-10 pl-3 text-sm text-[#132A24] focus:border-[#0F6B50] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {tab === 'register' && (
            <>
              <div>
                <label
                  htmlFor="auth-birthdate"
                  className="block text-xs font-bold text-[#3D524B] mb-1"
                >
                  تاريخ الميلاد
                </label>
                <div className="relative">
                  <Calendar
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52655E]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-birthdate"
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#DFD6C3] bg-[#FAF7F0] pr-10 pl-3 text-sm text-[#132A24] focus:border-[#0F6B50] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-[#3D524B] mb-1">
                  الجنس
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                      gender === 'male'
                        ? 'border-[#0F6B50] bg-[#ECFDF5] text-[#0F6B50]'
                        : 'border-[#DFD6C3] bg-[#FAF7F0] text-[#3D524B]'
                    }`}
                  >
                    ذكر
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                      gender === 'female'
                        ? 'border-[#0F6B50] bg-[#ECFDF5] text-[#0F6B50]'
                        : 'border-[#DFD6C3] bg-[#FAF7F0] text-[#3D524B]'
                    }`}
                  >
                    أنثى
                  </button>
                </div>
              </div>
            </>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#0F6B50] px-5 py-3 text-sm sm:text-base font-bold text-white transition-colors hover:bg-[#0B5640] disabled:opacity-60"
          >
            {submitting
              ? 'جاري المعالجة...'
              : tab === 'login'
              ? 'تسجيل الدخول والمتابعة'
              : 'إنشاء الحساب والمتابعة'}
          </button>
        </form>
      </div>
    </div>
  );
};
