import React, { useEffect, useState } from 'react';
import { Landmark, Trophy, Wind, Leaf, Flame, IndianRupee, Search } from 'lucide-react';

interface AnalyticsData {
  kpis: {
    totalAcresSaved: number;
    totalDivertedTonnes: number;
    totalCbgKg: number;
    totalFarmerIncomeInr: number;
    totalCo2SavedTonnes: number;
  };
  leaderboard: {
    village: string;
    mandal: string;
    acresSaved: number;
    tonnes: number;
    score: number;
  }[];
}

export default function PanchayatWorkspace() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setData(res);
      });
  }, []);

  if (!data) {
    return (
      <div className="space-y-6 pb-16">
        <div className="h-28 rounded-2xl bg-stone-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-stone-200/70 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const districts = ['ALL', ...Array.from(new Set(data.leaderboard.map((row) => row.mandal)))];
  const filteredLeaderboard = data.leaderboard.filter((row) => {
    const matchesDistrict = districtFilter === 'ALL' || row.mandal === districtFilter;
    const matchesQuery =
      searchQuery.trim() === '' ||
      row.village.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.mandal.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesDistrict && matchesQuery;
  });

  return (
    <div className="space-y-8 pb-16">
      <section className="bg-emerald-900 text-white rounded-2xl p-6 sm:p-7">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
            <Landmark className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              గ్రామ పంచాయతీ &amp; Swarna Andhra Vision @2047 Monitor
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100 mt-1">
              Real-Time Mandal Impact · Konaseema, Kakinada, East Godavari, Guntur &amp; Krishna Deltas
            </p>
          </div>
        </div>
      </section>

      {/* Mandal-Level Impact Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <Leaf className="w-5 h-5 text-emerald-700 mb-2" />
          <p className="text-xs text-slate-500 font-semibold">Acres Saved from Burning</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">
            {data.kpis.totalAcresSaved.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <Flame className="w-5 h-5 text-amber-600 mb-2" />
          <p className="text-xs text-slate-500 font-semibold">Biomass Diverted</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1 font-mono tabular-nums">
            {data.kpis.totalDivertedTonnes} T
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <Wind className="w-5 h-5 text-teal-700 mb-2" />
          <p className="text-xs text-slate-500 font-semibold">Clean CBG Produced</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono tabular-nums">
            {data.kpis.totalCbgKg.toLocaleString('en-IN')} kg
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200">
          <IndianRupee className="w-5 h-5 text-amber-600 mb-2" />
          <p className="text-xs text-slate-500 font-semibold">Extra Farmer Income</p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 font-mono tabular-nums">
            ₹{(data.kpis.totalFarmerIncomeInr / 100000).toFixed(2)} L
          </p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-emerald-200">
          <Trophy className="w-5 h-5 text-emerald-700 mb-2" />
          <p className="text-xs text-emerald-800 font-semibold">CO₂ Prevented</p>
          <p className="text-2xl font-extrabold text-emerald-900 mt-1 font-mono tabular-nums">
            {data.kpis.totalCo2SavedTonnes} T
          </p>
        </div>
      </div>

      {/* Zero-Burn Green Villages Leaderboard */}
      <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600 shrink-0" />
            <span>Andhra Pradesh Zero-Burn Green Villages Leaderboard</span>
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search village..."
                aria-label="Search village"
                className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-stone-300 bg-[#FAFAF8] focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg">
              {districts.map((dist) => (
                <button
                  key={dist}
                  type="button"
                  onClick={() => setDistrictFilter(dist)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    districtFilter === dist
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {dist === 'ALL' ? 'All Districts' : dist}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-xs text-slate-500 font-semibold">
                <th className="py-3 pr-4">Rank</th>
                <th className="py-3 px-4">Village / Panchayat</th>
                <th className="py-3 px-4">District</th>
                <th className="py-3 px-4 text-right">Zero-Burn Acres</th>
                <th className="py-3 px-4 text-right">Biomass Diverted</th>
                <th className="py-3 pl-4 text-right">Zero-Burn Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredLeaderboard.map((row, idx) => (
                <tr key={row.village} className="hover:bg-stone-50/80 transition-colors">
                  <td className="py-3.5 pr-4 font-mono font-bold text-slate-700 tabular-nums">
                    #{idx + 1}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900">{row.village}</td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">{row.mandal}</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                    {row.acresSaved.toLocaleString('en-IN')} ac
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-amber-800">
                    {row.tonnes.toLocaleString('en-IN')} T
                  </td>
                  <td className="py-3.5 pl-4 text-right font-mono tabular-nums font-extrabold text-slate-900">
                    {row.score}/100
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
