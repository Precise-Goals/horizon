import React from 'react';
import { PageHeader } from '../components/tech/PageHeader';

const SECTIONS = [
  {
    title: 'What we collect',
    points: [
      'When you sign in, Firebase Authentication handles your email address, name and password. Horizon never sees your password.',
      'Your browser keeps your profile and the last dependency map you deployed, so they are there when you come back. Clearing site data removes them.',
      'Our server uses your IP address to limit how many AI requests one client can send. It does not store it.',
    ],
  },
  {
    title: 'What goes to the AI model',
    points: [
      'Questions you ask the AI agent, and the details of the incident you ask about, are sent to our server and then to Sarvam AI to get an answer.',
      'When you start a run on the Pipeline page, our server stores your name, account ID, the text you enter and the result. It hides passwords, keys, emails and phone numbers it recognises first. Approvers can see every run.',
      'Do not paste passwords, keys or customer data into the agent.',
      'If the model is unavailable, Horizon answers from fixed rules and sends nothing.',
    ],
  },
  {
    title: 'What recovery does today',
    points: [
      'All services, failures and recoveries on this site are simulated. Horizon does not change your real infrastructure.',
      'A service counts as failed after three missed health checks in a row.',
      'The recovery order comes from the dependency map. The AI model cannot change it.',
    ],
  },
  {
    title: 'Approvals and the audit log',
    points: [
      'High-risk steps, such as a database failover, stay paused until a person approves them. The log keeps that name.',
      'Each audit record holds the hash of the one before it, so an edited, removed or reordered record shows up when the log is checked.',
      'The log in your browser covers the current session and starts again when you reload the page.',
    ],
  },
  {
    title: 'What we do not claim',
    points: [
      'Horizon holds no security or compliance certification.',
      'This is a working prototype with no uptime guarantee.',
    ],
  },
];

export const PoliciesPage: React.FC = () => (
  <div className="w-full space-y-10">
    <PageHeader
      title="Privacy and policies"
      description="What Horizon collects, what it sends to the AI model, and what it does and does not do today."
      art="chain"
    />
    <div className="divide-y divide-[#D9C8B5] rounded-3xl border border-[#D9C8B5] bg-white px-6 sm:px-10">
      {SECTIONS.map((s) => (
        <section key={s.title} className="grid gap-4 py-8 md:grid-cols-[1fr_2fr]">
          <h2 className="text-xl font-semibold">{s.title}</h2>
          <ul className="list-disc space-y-3 pl-5 text-base leading-relaxed text-[#3F3730] marker:text-[#0047AB]">
            {s.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
    <p className="text-sm text-[#5A4E44]">Last updated 27 December 2026.</p>
  </div>
);
