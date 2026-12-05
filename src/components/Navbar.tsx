import React from 'react';
import { useBioGrid } from '../context/BioGridContext.tsx';
import { t } from '../lib/i18n.ts';
import type { UserRole } from '../types/biogrid.ts';
import { Cpu, Languages, MessageSquareText } from 'lucide-react';

const ROLES: UserRole[] = ['FARMER', 'DRIVER', 'PLANT_MANAGER', 'ADMIN'];

export default function Navbar() {
  const { lang, setLang, role, setRole, xrayMode, setXrayMode, smsOpen, setSmsOpen, smsLog } =
    useBioGrid();
  const copy = t(lang);

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
      {/* Primary Top Bar — 3-Zone Contract */}
      <header className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setRole('FARMER')}
          className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 rounded"
        >
          {copy.brand}
        </button>

        {/* Zone 2: 4 Clean Single-Line Role Navigation Links */}
        <nav
          aria-label="Workspace roles"
          className="hidden md:flex items-center gap-7 text-sm font-semibold"
        >
          {ROLES.map((key) => {
            const active = role === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setRole(key)}
                className={`relative py-5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${
                  active
                    ? 'text-emerald-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.roles[key]}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setXrayMode(!xrayMode)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${
              xrayMode
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <Cpu className="w-4 h-4 shrink-0" />
            <span>{copy.xrayToggle}</span>
          </button>
        </div>
      </header>

      {/* Mobile Role Bar */}
      <nav
        aria-label="Mobile workspace roles"
        className="flex md:hidden items-center gap-1 px-4 py-2 border-t border-stone-100 overflow-x-auto bg-stone-50"
      >
        {ROLES.map((key) => {
          const active = role === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setRole(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {copy.roles[key]}
            </button>
          );
        })}
      </nav>

      {/* Secondary Context & Utility Bar */}
      <div className="border-t border-stone-100 bg-[#FAFAF8]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-slate-600">{copy.subtitle}</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setLang(lang === 'te' ? 'en' : 'te')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:text-amber-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-600 rounded"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'te' ? 'Switch to English' : 'తెలుగులోకి మార్చండి'}</span>
            </button>

            <span aria-hidden="true" className="text-stone-300">
              /
            </span>

            <button
              type="button"
              onClick={() => setSmsOpen(!smsOpen)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-600 rounded tabular-nums"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>
                {copy.smsBtn} ({smsLog.length})
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
