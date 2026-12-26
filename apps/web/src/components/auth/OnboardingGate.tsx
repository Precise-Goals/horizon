import React from 'react';
import { Loader2 } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../context/useAuth';
import { needsSignIn } from '../../lib/seo';
import { TechBackdrop } from '../tech/TechBackdrop';
import { SignInForm } from './SignInForm';

export const OnboardingGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const { user, isLoading } = useAuth();

  const isPublic = !needsSignIn(location.pathname);

  if (isPublic || user) {
    return <>{children}</>;
  }

  // Prevent flash of login/onboarding screen while auth state is resolving
  if (isLoading) {
    return (
      <div className="horizon-onboarding-loading min-h-screen w-full bg-[#FFF8F0] flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#0047AB]" />
        <span className="text-xs font-mono font-medium text-[#6E6258] mt-3">
          Checking your sign-in...
        </span>
      </div>
    );
  }

  return (
    <div className="horizon-onboarding-container min-h-screen w-full bg-[#FFF8F0] text-[#1A1A1A] flex flex-col items-center justify-center p-4 relative overflow-hidden selection:bg-[#0047AB]/20 selection:text-[#0047AB]">
      <TechBackdrop />

      {/* Return to Homepage & Public Policy Links */}
      <div className="horizon-onboarding-nav relative z-10 w-full max-w-md mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555555] hover:text-[#0047AB] transition-colors bg-[#FAF3EA] hover:bg-[#F2E7D8] px-3.5 py-1.5 rounded-full border border-black/10 shadow-xs"
        >
          <span>&larr; Return to Homepage</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            to="/patents"
            className="text-xs font-medium text-[#555555] hover:text-[#0047AB] transition-colors underline-offset-4 hover:underline"
          >
            Research
          </Link>
          <span className="text-[#6E6258] text-xs">&bull;</span>
          <Link
            to="/policies"
            className="text-xs font-medium text-[#555555] hover:text-[#0047AB] transition-colors underline-offset-4 hover:underline"
          >
            Privacy and policies
          </Link>
        </div>
      </div>

      <main className="relative z-10 w-full max-w-md rounded-2xl border border-[#E5D7C5] bg-white p-6 shadow-lg sm:p-8">
        <h1 className="text-2xl font-semibold">Sign in to Horizon</h1>
        <p className="mb-6 mt-1 text-sm text-[#5A4E44]">
          You need an account to see services and approve recoveries.
        </p>
        <SignInForm />
      </main>
    </div>
  );
};
