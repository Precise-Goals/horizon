import React from 'react';
import { Link } from 'react-router';
import { Activity, ArrowRight, Bot, ChevronDown, FileCheck, Network, RotateCcw, ScrollText, Terminal, UserCheck } from 'lucide-react';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';
import { PageArt } from '../components/tech/PageArt';
import { RecoveryExplorer } from '../components/tech/RecoveryExplorer';
import { TechBackdrop } from '../components/tech/TechBackdrop';
import { TechDivider } from '../components/tech/TechDivider';
import { FAQS } from '../lib/seo';

const STAGES = [
  { title: 'Detect', text: 'Three missed health checks in a row mark a service as down.', icon: Activity },
  { title: 'Map', text: 'The dependency map shows everything that goes down with it.', icon: Network },
  { title: 'Plan', text: 'Steps are sorted so nothing starts before what it needs.', icon: ScrollText },
  { title: 'Approve', text: 'High-risk steps wait for a named person.', icon: UserCheck },
  { title: 'Recover', text: 'Services come back one by one, in order.', icon: RotateCcw },
  { title: 'Record', text: 'Every action is hash-linked in the audit log.', icon: FileCheck },
];

const HERO_TRACES = [
  'M0 90H110L150 130H230',
  'M0 150H138L188 200H270V260',
  'M0 420H90L140 370H300',
  'M0 450H102L152 400H230V480L290 540H360',
  'M0 640H210L270 580',
  'M1440 80H1330L1290 120H1210',
  'M1440 130H1312L1262 180H1190V260',
  'M1440 380H1340L1290 430H1140',
  'M1440 410H1352L1302 460H1210V520L1150 580H1080',
  'M1440 660H1240L1180 600',
];
const HERO_CHIPS = [
  { label: 'PostgreSQL', className: 'left-[16%] top-[18%]' },
  { label: 'Redis', className: 'left-[20.5%] top-[49%]' },
  { label: 'Auth', className: 'left-[25%] top-[73%]' },
  { label: 'API gateway', className: 'right-[16%] top-[16.6%]' },
  { label: 'Payments', className: 'right-[21%] top-[57%]' },
  { label: 'Web app', className: 'right-[25%] top-[78%]' },
];

const primary =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0047AB] px-7 text-base font-semibold text-white hover:bg-[#003A8C]';
const secondary =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#1A1A1A] bg-[#FFF8F0] px-7 text-base font-semibold hover:bg-white';

export const LandingPage: React.FC = () => (
  <div className="horizon-landing relative min-h-screen overflow-x-hidden bg-[#FFF8F0] text-[#1A1A1A]">
    <a href="#main" className="skip-link">
      Skip to content
    </a>
    <TechBackdrop />
    <Navbar />

    <main id="main" className="relative z-10">
      <section className="horizon-hero relative flex min-h-[38rem] items-center justify-center px-5 pb-16 pt-24 text-center lg:min-h-[44rem]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
          <svg viewBox="0 0 1440 720" preserveAspectRatio="none" className="size-full">
            <g fill="none" stroke="#0047AB" strokeWidth="2">
              {HERO_TRACES.map((d) => (
                <path key={d} d={d} vectorEffect="non-scaling-stroke" strokeOpacity=".3" />
              ))}
              {HERO_TRACES.filter((_, i) => i % 2 === 0).map((d) => (
                <path key={d} d={d} vectorEffect="non-scaling-stroke" className="tech-flow" />
              ))}
            </g>
          </svg>
          {HERO_CHIPS.map((c) => (
            <span
              key={c.label}
              className={`absolute flex -translate-y-1/2 items-center gap-2 rounded-lg border-2 border-[#0047AB] bg-white px-3 py-1.5 font-mono text-sm font-medium ${c.className.startsWith('left') ? '-translate-x-1/2' : 'translate-x-1/2'} ${c.className}`}
            >
              <span className="size-2 rounded-full bg-[#0B7A45]" />
              {c.label}
            </span>
          ))}
        </div>

        <div className="relative max-w-3xl">
          <h1>
            <span className="titlehero block text-display select-none uppercase leading-none tracking-tight">Horizon</span>
            <span className="mx-auto mt-6 block max-w-xl text-balance text-2xl font-semibold leading-tight sm:text-3xl">
              Bring your services back in the right order
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-[#3F3730]">
            Horizon finds what failed, works out what depends on it, and recovers everything step by step. A person approves the
            risky parts.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/dashboard" className={primary}>
              Open the dashboard <ArrowRight className="size-5" />
            </Link>
            <a href="#try" className={secondary}>
              Break a service
            </a>
          </div>
        </div>
      </section>

      <section id="try" className="mx-auto max-w-6xl scroll-mt-28 px-4 sm:px-6">
        <div className="tech-band relative overflow-hidden rounded-[2rem] bg-[#0047AB] p-5 text-white sm:p-10">
          <h2 className="text-3xl font-semibold text-white">See what one failure takes down</h2>
          <p className="mb-8 mt-2 max-w-2xl text-base">
            This is the same engine the dashboard uses, on seven simulated services.
          </p>
          <RecoveryExplorer />
        </div>
      </section>

      <TechDivider className="my-14 sm:my-20" />

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="max-w-xl text-3xl font-semibold sm:text-4xl">From alert to recovered in six stages</h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-3xl border border-[#D9C8B5] bg-[#D9C8B5] sm:grid-cols-2 lg:grid-cols-3">
          {STAGES.map(({ title, text, icon: Icon }, i) => (
            <li key={title} className="relative overflow-hidden bg-white p-7">
              <span aria-hidden="true" className="absolute -right-2 -top-7 font-mono text-[7rem] font-semibold leading-none text-[#0047AB]/10">
                {i + 1}
              </span>
              <Icon className="size-7 text-[#0047AB]" aria-hidden="true" />
              <h3 className="mt-5 text-xl font-semibold">{title}</h3>
              <p className="mt-1.5 max-w-64 text-base text-[#4A3E34]">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-16 grid max-w-6xl gap-5 px-4 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <Link to="/architect" className="group relative min-h-72 overflow-hidden rounded-3xl bg-[#0A1B38] p-8 text-white">
          <Bot className="size-8" aria-hidden="true" />
          <h2 className="mt-5 max-w-sm text-2xl font-semibold text-white">Describe your system and get its dependency map</h2>
          <p className="mt-2 max-w-sm text-base">The AI agent drafts the services, links and recovery steps. You check and deploy it.</p>
          <span className="mt-6 inline-flex items-center gap-2 font-semibold group-hover:underline">
            Try the agent <ArrowRight className="size-4" />
          </span>
          <PageArt kind="graph" className="absolute -bottom-6 -right-6 hidden w-80 opacity-60 sm:block" />
        </Link>
        <Link to="/docs" className="group relative min-h-72 overflow-hidden rounded-3xl border-2 border-[#1A1A1A] bg-[#FFD166] p-8">
          <Terminal className="size-8" aria-hidden="true" />
          <h2 className="mt-5 max-w-xs text-2xl font-semibold">Works with your own AI tools</h2>
          <p className="mt-2 max-w-xs text-base">Horizon is also an MCP server, so other agents can check health and propose recoveries.</p>
          <span className="mt-6 inline-flex items-center gap-2 font-semibold group-hover:underline">
            Read the docs <ArrowRight className="size-4" />
          </span>
        </Link>
      </section>

      <TechDivider className="my-14 sm:my-20" />

      <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 sm:px-6 lg:grid-cols-[1fr_1.7fr]">
        <h2 className="text-3xl font-semibold sm:text-4xl">Questions</h2>
        <div className="divide-y divide-[#D9C8B5] rounded-3xl border border-[#D9C8B5] bg-white px-6">
          {FAQS.map((f) => (
            <details key={f.q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold">
                {f.q}
                <ChevronDown className="size-5 shrink-0 text-[#0047AB] group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="max-w-prose pb-5 text-base text-[#4A3E34]">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
    <Footer className="relative z-10" />
  </div>
);
