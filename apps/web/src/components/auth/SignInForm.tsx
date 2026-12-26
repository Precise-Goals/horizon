import React, { useId, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { env } from '../../env';
import { cn } from '../../lib/utils';
import { Button } from '../common/Button';

interface SignInFormProps {
  onDone?: () => void;
  className?: string;
}

const inputClass =
  'w-full min-h-11 rounded-xl border border-black/25 bg-white px-3.5 text-base text-[#1A1A1A] focus:border-[#0047AB] focus:outline-none focus:ring-2 focus:ring-[#0047AB]/30';

export const SignInForm: React.FC<SignInFormProps> = ({ onDone, className }) => {
  const { login, register, loginWithGoogle, errorMessage, clearError } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const id = useId();
  const offline = env.VITE_OFFLINE_SIGN_IN;

  const run = async (signIn: () => Promise<void>) => {
    clearError();
    setBusy(true);
    try {
      await signIn();
      onDone?.();
    } catch {
      // the auth context already holds the message shown below
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className={cn('space-y-4', className)}
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => (isRegister ? register(email, password) : login(email, password)));
      }}
    >
      {errorMessage && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      )}

      <div>
        <label htmlFor={`${id}-email`} className="mb-1.5 block text-sm font-semibold">
          {offline ? 'Name' : 'Email'}
        </label>
        <input
          id={`${id}-email`}
          type={offline ? 'text' : 'email'}
          autoComplete={offline ? 'username' : 'email'}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor={`${id}-password`} className="mb-1.5 block text-sm font-semibold">
          Password
        </label>
        <input
          id={`${id}-password`}
          type="password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
      </div>

      <Button type="submit" disabled={busy} className="min-h-11 w-full">
        {busy && <Loader2 className="size-4 animate-spin" />}
        {isRegister ? 'Create account' : 'Sign in'}
      </Button>

      {!offline && (
        <>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => run(loginWithGoogle)} className="min-h-11 w-full">
            <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            Continue with Google
          </Button>

          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              clearError();
            }}
            className="min-h-11 w-full cursor-pointer text-sm font-semibold text-[#0047AB] hover:underline"
          >
            {isRegister ? 'Have an account? Sign in' : 'New here? Create an account'}
          </button>
        </>
      )}
    </form>
  );
};
