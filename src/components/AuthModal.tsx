import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Shield, X } from 'lucide-react';
import { PlatformSettings, StudyStage } from '../types';
import { DEPARTMENTS, STUDY_SEMESTERS } from '../utils/storage';

export type AuthMode = 'login' | 'register' | 'admin';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthMode;
  contextMessage?: string | null;
  hasAdmin: boolean;
  settings: PlatformSettings;
  onClose: () => void;
  onLogin: (payload: {
    email: string;
    password: string;
    requireRole?: 'admin';
  }) => Promise<void>;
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
  }) => Promise<void>;
  onSetupAdmin: (payload: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  contextMessage,
  hasAdmin,
  settings,
  onClose,
  onLogin,
  onRegister,
  onSetupAdmin,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [year, setYear] = useState(STUDY_SEMESTERS[1]);
  const [neighborhood, setNeighborhood] = useState('');
  const [city, setCity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError('');
    setPassword('');
    setShowPassword(false);
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAdminSetup = mode === 'admin' && !hasAdmin;
  const isAdminLogin = mode === 'admin' && hasAdmin;
  const allowedDomain = settings.allowedEmailDomain || 'bvrit.ac.in';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError('Please enter your college email and password.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (rollNumber.trim().length < 4) {
        setError('Please enter your college roll number.');
        return;
      }
      if (
        settings.enforceEmailDomain &&
        !trimmedEmail.endsWith(`@${allowedDomain.toLowerCase()}`)
      ) {
        setError(`Only students from the same college (@${allowedDomain}) can register.`);
        return;
      }
      if (password.length < 8) {
        setError('Choose a password with at least 8 characters.');
        return;
      }
    }

    if (isAdminSetup) {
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
        await onLogin({ email: trimmedEmail, password });
        onClose();
      } else if (isAdminSetup) {
        await onSetupAdmin({
          name: name.trim(),
          email: trimmedEmail,
          password,
        });
        onClose();
      } else if (isAdminLogin) {
        await onLogin({
          email: trimmedEmail,
          password,
          requireRole: 'admin',
        });
        onClose();
      } else {
        await onRegister({
          name: name.trim(),
          rollNumber: rollNumber.trim().toUpperCase(),
          email: trimmedEmail,
          password,
          department,
          year,
          studyStage: 'college_17_23',
          neighborhood: neighborhood.trim() || 'Main Campus',
          city: city.trim() || 'Hyderabad',
        });
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const title = isAdminSetup
    ? 'Set up Admin account'
    : isAdminLogin
    ? 'Admin login'
    : mode === 'register'
    ? 'Create student account'
    : 'Sign in to FolioLoop';

  const subtitle = isAdminSetup
    ? 'One-time setup restricted to the authorized platform owner email only.'
    : isAdminLogin
    ? 'Restricted to the authorized platform owner account. Other students cannot sign in here.'
    : contextMessage ||
      `${settings.collegeName} · Sign up with your official college email (@${allowedDomain}) and roll number.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-lg border border-line bg-surface p-6 shadow-xl sm:p-7"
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
            <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>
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

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mt-5 grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-1"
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
            Create account
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            onClick={() => {
              setMode('admin');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              mode === 'admin'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Shield className="h-3 w-3" aria-hidden="true" />
            Admin
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {(mode === 'register' || isAdminSetup) && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                {isAdminSetup ? 'Administrator name' : 'Full name'}
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  isAdminSetup ? 'e.g., Library Coordinator' : 'e.g., Arjun Rao'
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
                placeholder="e.g., 25211A0501"
                className="h-10 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm uppercase text-ink focus:border-forest focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              {mode === 'admin'
                ? 'Admin email'
                : `College email (@${allowedDomain})`}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                mode === 'admin'
                  ? 'Authorized owner email'
                  : `rollno@${allowedDomain}`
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
                autoComplete={
                  mode === 'login' || isAdminLogin
                    ? 'current-password'
                    : 'new-password'
                }
                required
                minLength={mode === 'login' || isAdminLogin ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'login' || isAdminLogin
                    ? 'Enter your password'
                    : 'Minimum 8 characters'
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
                  Hostel / campus block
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
              : isAdminSetup
              ? 'Create Admin Account'
              : isAdminLogin
              ? 'Sign in as Admin'
              : mode === 'register'
              ? 'Create account & sign in'
              : 'Sign in'}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-ink-subtle">
            {mode === 'admin'
              ? 'Only the authorized platform owner email can access Admin controls.'
              : mode === 'login'
              ? 'New student? Switch to “Create account” first with your college email and roll number.'
              : 'Verified college community — official email and roll number required.'}
          </p>
        </form>
      </div>
    </div>
  );
}
