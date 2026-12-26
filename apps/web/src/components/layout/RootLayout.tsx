import React from 'react';
import { Outlet, useLocation } from 'react-router';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { TechBackdrop } from '../tech/TechBackdrop';
import { OnboardingGate } from '../auth/OnboardingGate';
import { cn } from '../../lib/utils';

/**
 * RootLayout: Minimalist, Centered, SRE Command Layout.
 * Features:
 * - Completely centered, uncluttered layout (sidebar removed).
 * - Dominating cream background (#FFF8F0) with skeuomorphic porcelain depth.
 * - Subtle ambient cobalt blue lighting.
 * - Consistent Montserrat (headings) and Poppins (body) typography applied across pages, preserving hero/navbar/footer brand styling.
 */
export const RootLayout: React.FC = () => {
  const location = useLocation();
  const isArchitect = location.pathname.startsWith('/architect');

  return (
    <OnboardingGate>
      <div className="horizon-root-layout min-h-screen flex flex-col bg-[#FFF8F0] text-[#1A1A1A] selection:bg-[#0047AB]/20 selection:text-[#0047AB] relative overflow-x-hidden">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <TechBackdrop />

        {/* Floating Porcelain Dock Navbar (Maintains Poppins / font-sans) */}
        <Navbar />

        {/* Centered Main Stage */}
        <main id="main" className="horizon-main-content flex-1 w-full relative z-10 flex flex-col items-center">
          <div
            className={cn('horizon-content-wrapper mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12', isArchitect && 'flex flex-1 flex-col py-4 sm:py-6')}
          >
            {/* No page fade: content shows at once. */}
            <div key={location.pathname} className="tech-scope min-h-[50vh] w-full">
              <Outlet />
            </div>
          </div>
        </main>
        {/* Antigravity-Style Monumental Footer (Maintains Poppins / font-sans) */}
        <Footer />
      </div>
    </OnboardingGate>
  );
};
