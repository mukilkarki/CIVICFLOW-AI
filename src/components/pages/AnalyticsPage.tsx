import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { DEMO_WEEKLY_TREND } from '../../lib/demo/demoData';
import { sanitizeCsvCell } from '../../lib/validation/civicSchema';
import { CATEGORY_LABELS, type IssueCategory } from '../../types/civic';
import { KpiCard } from '../ui/CivicPrimitives';

export function AnalyticsPage() {
  const { incidents, reports, isDemoMode, notify } = useCivic();

  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const inc of incidents) {
      counts[inc.category] = (counts[inc.category] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([cat, count]) => ({
        name: CATEGORY_LABELS[cat as IssueCategory] || cat,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [incidents]);

  const areaData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const inc of incidents) {
      counts[inc.areaName] = (counts[inc.areaName] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count);
  }, [incidents]);

  const weeklyTrend = useMemo(() => {
    if (isDemoMode) return DEMO_WEEKLY_TREND;
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const map: Record<string, { day: string; reported: number; resolved: number }> = {};
    days.forEach((d) => (map[d] = { day: d, reported: 0, resolved: 0 }));
    for (const inc of incidents) {
      const d = days[new Date(inc.createdAt).getDay()] || 'Mon';
      map[d].reported += 1;
      if (inc.status === 'resolved') map[d].resolved += 1;
    }
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => map[d]);
  }, [incidents, isDemoMode]);

  const handleExportCsv = () => {
    const headers = [
      'incident_id',
      'title',
      'category',
      'priority',
      'priority_score',
      'status',
      'area',
      'department',
      'report_count',
      'latitude',
      'longitude',
      'created_at',
      'data_source',
    ];
    const rows = incidents.map((i) =>
      [
        i.incidentId,
        i.title,
        CATEGORY_LABELS[i.category],
        i.priority,
        i.priorityScore,
        i.status,
        i.areaName,
        i.assignedDepartment || i.aiRecommendedDepartment || 'Unassigned',
        i.reportCount,
        i.latitude,
        i.longitude,
        i.createdAt,
        i.isDemo ? 'DEMO_FICTIONAL' : 'FIRESTORE_LIVE',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isDemoMode ? 'civicflow-demo-incidents.csv' : 'civicflow-incidents.csv';
    link.click();
    URL.revokeObjectURL(url);
    notify('Exported sanitized CSV report.', 'success');
  };

  const resolutionRate =
    incidents.length > 0
      ? Math.round((incidents.filter((i) => i.status === 'resolved').length / incidents.length) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">Analytics & Reports</h2>
          <p className="text-sm text-slate-400">
            {isDemoMode
              ? 'Aggregated metrics calculated strictly from fictional Verdantia demo records.'
              : 'Aggregated metrics calculated strictly from live Cloud Firestore records.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-white border border-[#1E2E4E] rounded-lg inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Incidents Tracked" value={incidents.length} />
        <KpiCard label="Citizen Reports" value={reports.length} />
        <KpiCard label="Resolution Rate" value={`${resolutionRate}%`} accentClass="text-emerald-400" />
        <KpiCard
          label="Recurring Areas"
          value={areaData.filter((a) => a.count > 1).length}
          detail="Areas with 2+ incidents"
          accentClass="text-cyan-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-white">Weekly Intake vs Resolution</h3>
            <p className="text-xs text-slate-400">
              {isDemoMode ? 'Observed fictional demo week pattern' : 'Calculated from persisted timestamps'}
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2E4E" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0C1425', borderColor: '#1E2E4E', borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="reported" stroke="#3B82F6" fill="#3B82F6" fillOpacity={0.18} />
                <Area type="monotone" dataKey="resolved" stroke="#22C55E" fill="#22C55E" fillOpacity={0.16} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-white">Category Breakdown</h3>
            <p className="text-xs text-slate-400">Distribution of tracked incidents by category</p>
          </div>
          <div className="h-64 w-full">
            {categoryData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">No data yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2E4E" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#CBD5E1', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#0C1425', borderColor: '#1E2E4E', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="count" fill="#22D3EE" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Area-wise Summary */}
      <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">Geographic Concentration by Area</h3>
        {areaData.length === 0 ? (
          <p className="text-xs text-slate-400">No incidents mapped yet.</p>
        ) : (
          <div className="divide-y divide-[#1E2E4E]">
            {areaData.map((row) => (
              <div key={row.area} className="py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-200">{row.area}</span>
                <span className="font-mono text-cyan-400 tabular-nums">
                  {row.count} incident{row.count > 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
