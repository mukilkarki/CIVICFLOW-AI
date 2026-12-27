import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileSearch,
  Layers,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
  BarChart3,
} from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { DEMO_BANNER_LABEL, DEMO_IMAGES, DEMO_INCIDENTS } from '../../lib/demo/demoData';
import { CATEGORY_LABELS } from '../../types/civic';
import { MetaLine, PriorityText, SafeEvidenceImage, StatusText } from '../ui/CivicPrimitives';

const WORKFLOW_STEPS = [
  { step: '01', label: 'Citizen Report' },
  { step: '02', label: 'Vision & Text AI' },
  { step: '03', label: 'Duplicate Check' },
  { step: '04', label: 'Geo Intelligence' },
  { step: '05', label: 'Priority Score' },
  { step: '06', label: 'Dept. Recommendation' },
  { step: '07', label: 'Human Review' },
  { step: '08', label: 'Work Order' },
  { step: '09', label: 'Resolution' },
  { step: '10', label: 'Citizen Feedback' },
];

const AGENTS = [
  {
    num: '01',
    name: 'Vision Agent',
    icon: Eye,
    desc: 'Inspects attached photographs for visible infrastructure defects, estimated severity, and image clarity before human review.',
    span: 'lg:col-span-2',
  },
  {
    num: '02',
    name: 'Classification Agent',
    icon: FileSearch,
    desc: 'Normalizes unstructured descriptions into municipal issue categories and flags missing field details.',
    span: 'lg:col-span-1',
  },
  {
    num: '03',
    name: 'Duplicate Detection Agent',
    icon: Layers,
    desc: 'Cross-checks category, text overlap, timing, and GPS proximity while preserving every original citizen submission.',
    span: 'lg:col-span-1',
  },
  {
    num: '04',
    name: 'Geo Intelligence Agent',
    icon: MapPin,
    desc: 'Detects recurring issue corridors and neighborhood hotspots from actual submitted or labelled demo coordinates.',
    span: 'lg:col-span-1',
  },
  {
    num: '05',
    name: 'Priority Intelligence Agent',
    icon: SlidersHorizontal,
    desc: 'Computes a transparent weighted score across safety impact, severity, affected residents, asset importance, age, and evidence.',
    span: 'lg:col-span-1',
  },
  {
    num: '06',
    name: 'Action Planner Agent',
    icon: Wrench,
    desc: 'Suggests the responsible department, recommended mitigation step, and a draft work order for authority sign-off.',
    span: 'lg:col-span-1',
  },
  {
    num: '07',
    name: 'Civic Intelligence Agent',
    icon: BarChart3,
    desc: 'Answers operational queries and prepares daily briefings strictly from authorized Firestore records without fabricating metrics.',
    span: 'lg:col-span-2',
  },
];

export function LandingPage() {
  const { navigate, enterDemoMode, user } = useCivic();

  return (
    <div className="min-h-screen bg-[#060B16] text-slate-50 flex flex-col">
      {/* Strict 3-zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#060B16]/90 backdrop-blur-md border-b border-[#1E2E4E]/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display"
          >
            CIVICFLOW AI
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#platform" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#intelligence" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Intelligence
            </a>
            <a href="#transparency" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Transparency
            </a>
          </nav>

          <button
            type="button"
            onClick={() => (user ? navigate(user.role === 'citizen' ? 'citizen_dashboard' : 'authority_dashboard') : navigate('auth'))}
            className="px-4 py-2 text-xs sm:text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {user ? 'Open Workspace' : 'Open Platform'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#1E2E4E]">
          <div className="absolute inset-0">
            <img
              src={DEMO_IMAGES.hero}
              alt="Aerial twilight view of a modern metropolitan road and lighting grid"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060B16] via-[#060B16]/75 to-[#060B16]/60" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-32">
            <div className="max-w-3xl space-y-6">
              <p className="text-xs font-medium text-cyan-400 tracking-wide">
                HYPER HACKERS · HackSprint 3.0 · 2027
              </p>
              <h1 className="text-3xl sm:text-5xl lg:text-[56px] font-bold tracking-tight leading-[1.08] text-white font-display">
                Smarter Cities Begin With Every Citizen.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                An AI-powered civic intelligence platform that transforms citizen reports into
                prioritized, actionable infrastructure insights. Report. Understand. Prioritize. Act.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => (user ? navigate('report') : enterDemoMode('citizen'))}
                  className="px-5 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  Report an Issue
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => enterDemoMode('authority')}
                  className="px-5 py-2.5 text-sm font-medium bg-[#0C1425] hover:bg-[#16223B] text-slate-100 border border-[#1E2E4E] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Platform
                </button>
                <button
                  type="button"
                  onClick={() => navigate('auth')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-300 hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Authority Login
                </button>
              </div>
              <p className="text-xs text-slate-400 pt-1">
                Explore Platform opens an isolated fictional sandbox labelled with demo data notices.
              </p>
            </div>
          </div>
        </section>

        {/* Live-Style Product Preview (Clearly Labelled Demo Information) */}
        <section id="platform" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-cyan-400">{DEMO_BANNER_LABEL}</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Structured incidents, not scattered complaint threads
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Below is a fictional demonstration snapshot showing how CIVICFLOW AI groups nearby
                reports, breaks down transparent priority recommendations, and routes operational
                decisions to human municipal reviewers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => enterDemoMode('authority')}
              className="text-sm font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              Launch Demo Command Center
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {DEMO_INCIDENTS.slice(0, 3).map((inc) => (
              <div
                key={inc.incidentId}
                className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl overflow-hidden flex flex-col"
              >
                <SafeEvidenceImage
                  src={inc.imageUrls?.[0]}
                  alt={inc.title}
                  className="w-full h-44 object-cover"
                />
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <MetaLine
                    items={[
                      inc.incidentId,
                      CATEGORY_LABELS[inc.category],
                      `${inc.reportCount} report${inc.reportCount > 1 ? 's' : ''}`,
                    ]}
                  />
                  <h3 className="text-base font-semibold text-white leading-snug">{inc.title}</h3>
                  <p className="text-sm text-slate-400 line-clamp-2 flex-1">{inc.summary}</p>
                  <div className="pt-3 border-t border-[#1E2E4E] flex items-center justify-between gap-3">
                    <PriorityText priority={inc.priority} score={inc.priorityScore} />
                    <StatusText status={inc.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Problem & Solution */}
        <section className="border-y border-[#1E2E4E] bg-[#080E1C]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
            <div className="space-y-4">
              <p className="text-xs font-medium text-amber-400">The Problem</p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                Municipal teams lose hours sorting duplicate, unstructured complaints
              </h2>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                Citizens submit photos, partial descriptions, and vague street landmarks across
                fragmented channels. High-risk safety hazards get buried beside low-urgency notes,
                identical potholes generate separate work orders, and residents rarely see what
                happened after pressing submit.
              </p>
            </div>
            <div className="space-y-4">
              <p className="text-xs font-medium text-cyan-400">The CIVICFLOW AI Solution</p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                Collaborative AI agents assist triage while humans keep authority
              </h2>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                Every submission is persisted first in Cloud Firestore, then analyzed by specialized
                server-side Gemini agents that inspect visual evidence, detect potential duplicates,
                cluster coordinates, calculate a transparent priority score, and draft a department
                recommendation—ready for an authorized officer to approve, edit, or override.
              </p>
            </div>
          </div>
        </section>

        {/* 10-Stage Workflow */}
        <section id="workflow" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-10">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-cyan-400">End-to-End Pipeline</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white">
              From citizen photograph to verified field resolution
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-4 space-y-2"
              >
                <span className="font-mono text-xs text-cyan-400 tabular-nums">{item.step}</span>
                <p className="text-sm font-medium text-white leading-snug">{item.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Seven Specialized Agents Bento Grid */}
        <section id="intelligence" className="border-t border-[#1E2E4E] bg-[#080E1C]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-10">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-cyan-400">Multi-Agent Architecture</p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-white">
                Seven specialized agents coordinated on the server
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Each module maintains typed inputs, structured JSON validation, confidence metrics,
                error handling, and independent execution history.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {AGENTS.map((agent) => {
                const Icon = agent.icon;
                return (
                  <div
                    key={agent.num}
                    className={`bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-6 flex flex-col gap-3 ${agent.span}`}
                  >
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="font-mono text-xs text-cyan-400 tabular-nums">
                        {agent.num}. {agent.name}
                      </span>
                      <Icon className="w-4 h-4 text-blue-400 shrink-0" />
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed">{agent.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Impact, Transparency & Responsible AI */}
        <section id="transparency" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-5">
            <p className="text-xs font-medium text-cyan-400">Responsible AI Safeguards</p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white">
              Transparent recommendations, human-controlled operations
            </h2>
            <ul className="space-y-3 text-sm text-slate-300">
              {[
                'AI never officially verifies, rejects, or closes a civic incident.',
                'AI never authorizes municipal spending or independently dispatches emergency crews.',
                'Every duplicate suggestion preserves all original citizen reports.',
                'Every authority status update, reassignment, and work order creates an audit log entry.',
                'Demo records remain isolated from real Firestore citizen submissions.',
              ].map((rule) => (
                <li key={rule} className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 text-cyan-400">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-sm font-medium">Technology Architecture</span>
            </div>
            <dl className="divide-y divide-[#1E2E4E] text-sm">
              {[
                ['Frontend & UI', 'React, TypeScript, Tailwind CSS, Lucide Icons, Recharts'],
                ['Server & Orchestration', 'Express API routes, Zod validation, Rate Limiting'],
                ['Database & Auth', 'Firebase Authentication, Cloud Firestore, Security Rules'],
                ['AI Reasoning', 'Google Gemini Interactions API (server-side only)'],
                ['Geospatial Mapping', 'Leaflet, OpenStreetMap tiles, Clustering'],
              ].map(([k, v]) => (
                <div key={k} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <dt className="text-slate-400">{k}</dt>
                  <dd className="text-slate-100 font-medium sm:text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-[#1E2E4E] bg-[#080E1C]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold text-white">Ready to test the full workflow?</h2>
              <p className="text-sm text-slate-400">
                Sign in with Google for live Firestore persistence, or launch the fictional city demo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => enterDemoMode('citizen')}
                className="px-4 py-2.5 text-sm font-medium bg-[#0C1425] hover:bg-[#16223B] text-white border border-[#1E2E4E] rounded-lg transition-colors whitespace-nowrap"
              >
                Try Citizen Demo
              </button>
              <button
                type="button"
                onClick={() => enterDemoMode('authority')}
                className="px-4 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap"
              >
                Try Authority Demo
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1E2E4E] bg-[#060B16]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <span>CIVICFLOW AI · Report. Understand. Prioritize. Act.</span>
          <span>HYPER HACKERS · HackSprint 3.0 · 2027</span>
        </div>
      </footer>
    </div>
  );
}
