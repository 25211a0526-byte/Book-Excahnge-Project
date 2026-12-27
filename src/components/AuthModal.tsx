import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, MailCheck, Shield, X } from 'lucide-react';
import { PlatformSettings, StudyStage } from '../types';
import {
  DEPARTMENTS,
  STUDY_SEMESTERS,
  STUDY_STAGE_OPTIONS,
} from '../utils/storage';

type AuthMode = 'login' | 'register' | 'verify_otp' | 'setup_admin';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthMode;
  contextMessage?: string | null;
  hasAdmin: boolean;
  settings: PlatformSettings;
  pendingOtpPreview?: string | null;
  onClose: () => void;
  onLogin: (payload: { email: string; password: string }) => Promise<void>;
  onRegister: (payload: {
    name: string;
    rollNumber: string;
    email: string;
    password: string;
    department: string;
    year: string;
    studyStage: StudyStage;
    neighborhood: string;
    city: string;
  }) => Promise<{ verificationOtpPreview?: string }>;
  onSetupAdmin: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onVerifyEmail: (otp: string) => Promise<void>;
  onResendOtp: () => Promise<{ verificationOtpPreview?: string }>;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  contextMessage,
  hasAdmin,
  settings,
  pendingOtpPreview,
  onClose,
  onLogin,
  onRegister,
  onSetupAdmin,
  onVerifyEmail,
  onResendOtp,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [year, setYear] = useState(STUDY_SEMESTERS[1]);
  const [studyStage, setStudyStage] = useState<StudyStage>('undergrad_19_21');
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpPreview, setOtpPreview] = useState<string | null>(
    pendingOtpPreview ?? null
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError('');
    setInfo('');
    setPassword('');
    setOtpInput('');
    setOtpPreview(pendingOtpPreview ?? null);
    setShowPassword(false);
  }, [isOpen, initialMode, pendingOtpPreview]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mode === 'verify_otp') {
      const cleaned = otpInput.replace(/\D/g, '');
      if (cleaned.length !== 6) {
        setError('Enter the 6-digit email verification code.');
        return;
      }
      setSubmitting(true);
      try {
        await onVerifyEmail(cleaned);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid verification code.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (!rollNumber.trim() || rollNumber.trim().length < 3) {
        setError('Please enter your college roll number.');
        return;
      }
      if (
        settings.enforceEmailDomain &&
        !email.trim().toLowerCase().endsWith(`@${settings.allowedEmailDomain.toLowerCase()}`)
      ) {
        setError(`Use your official @${settings.allowedEmailDomain} college email.`);
        return;
      }
      if (password.length < 8) {
        setError('Choose a password with at least 8 characters.');
        return;
      }
    }

    if (mode === 'setup_admin') {
      if (name.trim().length < 2) {
        setError('Enter the administrator name.');
        return;
      }
      if (password.length < 8) {
        setError('Admin password must be at least 8 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin({ email: email.trim(), password });
        onClose();
      } else if (mode === 'setup_admin') {
        await onSetupAdmin({ name: name.trim(), email: email.trim(), password });
        onClose();
      } else {
        const res = await onRegister({
          name: name.trim(),
          rollNumber: rollNumber.trim().toUpperCase(),
          email: email.trim(),
          password,
          department,
          year,
          studyStage,
          neighborhood: neighborhood.trim() || 'Main Campus',
          city: city.trim() || 'Hyderabad',
        });
        setOtpPreview(res.verificationOtpPreview ?? null);
        setOtpInput('');
        setMode('verify_otp');
        setInfo('Account created! Enter the 6-digit OTP to verify your college email.');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfo('');
    try {
      const res = await onResendOtp();
      setOtpPreview(res.verificationOtpPreview ?? null);
      setInfo('A new 6-digit OTP has been sent to your email log.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP.');
    }
  };

  const title =
    mode === 'verify_otp'
      ? 'Verify college email'
      : mode === 'setup_admin'
      ? 'Set up Admin account'
      : mode === 'register'
      ? 'Create student account'
      : 'Sign in to FolioLoop';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-[480px] overflow-y-auto rounded-lg border border-line bg-surface p-6 shadow-xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-2xl font-normal tracking-[-0.02em] text-ink"
            >
              {title}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              {mode === 'verify_otp'
                ? `Confirm your official @${settings.allowedEmailDomain} address.`
                : mode === 'setup_admin'
                ? 'One-time setup for the college library administrator.'
                : contextMessage ||
                  `${settings.collegeName} · Connect, borrow, exchange & track returns.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted cursor-pointer hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode !== 'verify_otp' && (
          <div
            role="tablist"
            aria-label="Authentication mode"
            className={`mt-5 grid ${!hasAdmin ? 'grid-cols-3' : 'grid-cols-2'} gap-1 rounded-lg bg-surface-muted p-1`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Register
            </button>
            {!hasAdmin && (
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'setup_admin'}
                onClick={() => {
                  setMode('setup_admin');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'setup_admin'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Shield className="h-3 w-3" />
                Admin Setup
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'verify_otp' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-md border border-forest/30 bg-forest-soft px-4 py-3 text-xs text-ink">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <div>
                  <p className="font-semibold text-forest">
                    Simulated Email OTP Preview
                  </p>
                  <p className="mt-0.5 text-ink-muted">
                    No external SMTP server is configured in this environment. Check your in-app Notification Bell &rarr; Email Log
                    {otpPreview ? (
                      <>
                        {' '}or use code{' '}
                        <strong className="font-mono text-sm tracking-widest text-ink">
                          {otpPreview}
                        </strong>
                        .
                      </>
                    ) : (
                      '.'
                    )}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-otp"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  6-digit verification OTP
                </label>
                <input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-center font-mono text-lg tracking-[0.35em] text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResend}
                  className="font-medium text-forest hover:underline cursor-pointer"
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  Verify later from My Shelf
                </button>
              </div>
            </div>
          ) : (
            <>
              {(mode === 'register' || mode === 'setup_admin') && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1.5 block text-xs font-medium text-ink"
                  >
                    {mode === 'setup_admin' ? 'Administrator name' : 'Full name'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      mode === 'setup_admin' ? 'e.g., Library Coordinator' : 'e.g., Arjun Rao'
                    }
                    className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                  />
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-roll"
                    className="mb-1.5 block text-xs font-medium text-ink"
                  >
                    College roll number
                  </label>
                  <input
                    id="auth-roll"
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value.toUpperCase())}
                    placeholder="e.g., 22CS104"
                    className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm uppercase text-ink focus:border-forest focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  {mode === 'register' && settings.enforceEmailDomain
                    ? `College email (@${settings.allowedEmailDomain})`
                    : mode === 'setup_admin'
                    ? 'Administrator email'
                    : 'College email'}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    mode === 'register'
                      ? `rollno@${settings.allowedEmailDomain}`
                      : mode === 'setup_admin'
                      ? `admin@${settings.allowedEmailDomain}`
                      : `name@${settings.allowedEmailDomain}`
                  }
                  className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={mode === 'login' ? 1 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'login' ? 'Enter your password' : 'Minimum 8 characters'
                    }
                    className="h-10 w-full rounded-md border border-line bg-surface pl-3 pr-10 text-sm text-ink focus:border-forest focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="auth-stage"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Student age / study stage
                    </label>
                    <select
                      id="auth-stage"
                      value={studyStage}
                      onChange={(e) => setStudyStage(e.target.value as StudyStage)}
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    >
                      {STUDY_STAGE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="auth-department"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Department
                    </label>
                    <select
                      id="auth-department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="auth-year"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Year / semester
                    </label>
                    <select
                      id="auth-year"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    >
                      {STUDY_SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="auth-neighborhood"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Hostel / area
                    </label>
                    <input
                      id="auth-neighborhood"
                      type="text"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="North Campus Hostel"
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-city"
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      City
                    </label>
                    <input
                      id="auth-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Hyderabad"
                      className="h-10 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-forest focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {info && (
            <p className="text-xs font-medium text-forest">{info}</p>
          )}
          {error && (
            <p className="text-xs font-medium text-crimson" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-md bg-forest px-4 text-sm font-medium text-white cursor-pointer transition-colors hover:bg-forest-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? 'Please wait…'
              : mode === 'verify_otp'
              ? 'Verify Email'
              : mode === 'setup_admin'
              ? 'Create Admin Account'
              : mode === 'register'
              ? 'Register & Send OTP'
              : 'Sign in'}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-ink-subtle">
            Passwords use salted scrypt hashing on the server. Session tokens remain strictly in memory.
          </p>
        </form>
      </div>
    </div>
  );
}
