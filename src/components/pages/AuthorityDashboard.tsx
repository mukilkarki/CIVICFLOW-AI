import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Layers, ShieldCheck, XCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import {
  CATEGORY_LABELS,
  MUNICIPAL_DEPARTMENTS,
  STATUS_LABELS,
  type IssueCategory,
  type PriorityLevel,
  type ReportStatus,
} from '../../types/civic';
import {
  EmptyState,
  formatShortDate,
  KpiCard,
  LoadingRows,
  MetaLine,
  PriorityText,
  StatusText,
} from '../ui/CivicPrimitives';

const PRIORITY_COLORS: Record<string, string> = {
  Critical: '#EF4444',
  High: '#F59E0B',
  Medium: '#38BDF8',
  Low: '#22C55E',
};

export function AuthorityDashboard() {
  const {
    incidents,
    duplicateGroups,
    auditLogs,
    workOrders,
    loadingData,
    navigate,
    reviewDuplicateGroup,
    updateIncidentDecision,
    activeRole,
    isDemoMode,
  } = useCivic();

  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Exclude<PriorityLevel, 'unassigned'>>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState('');

  const filteredIncidents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (categoryFilter !== 'all' && inc.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && inc.priority !== priorityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (deptFilter !== 'all' && (inc.assignedDepartment || inc.aiRecommendedDepartment) !== deptFilter) {
        return false;
      }
      if (q) {
        return (
          inc.incidentId.toLowerCase().includes(q) ||
          inc.title.toLowerCase().includes(q) ||
          inc.areaName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [categoryFilter, deptFilter, incidents, priorityFilter, searchText, statusFilter]);

  const totalCount = incidents.length;
  const pendingCount = incidents.filter((i) => i.status === 'submitted' || i.status === 'human_review').length;
  const criticalCount = incidents.filter((i) => i.priority === 'critical' && i.status !== 'resolved').length;
  const inProgressCount = incidents.filter((i) => i.status === 'assigned' || i.status === 'in_progress').length;
  const resolvedCount = incidents.filter((i) => i.status === 'resolved').length;

  const priorityData = useMemo(
    () =>
      (['critical', 'high', 'medium', 'low'] as const).map((p) => ({
        name: p.charAt(0).toUpperCase() + p.slice(1),
        count: incidents.filter((i) => i.priority === p).length,
      })),
    [incidents]
  );

  const deptWorkloadData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of MUNICIPAL_DEPARTMENTS) counts[d.name] = 0;
    for (const inc of incidents) {
      if (inc.status === 'resolved') continue;
      const key = inc.assignedDepartment || inc.aiRecommendedDepartment || 'Unassigned';
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([name, count]) => ({
        name: name.split('&')[0].trim(),
        full: name,
        open: count,
      }));
  }, [incidents]);

  const pendingDuplicates = duplicateGroups.filter((g) => g.status === 'pending');

  if (activeRole === 'citizen' && !isDemoMode) {
    return (
      <EmptyState
        title="Authority Access Required"
        description="The Municipal Command Center is restricted to verified Authority and Administrator accounts. Sign in with an authorized account or switch to Demo Mode."
        actionLabel="Go to Citizen Dashboard"
        onAction={() => navigate('citizen_dashboard')}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">Municipal Command Center</h2>
          <p className="text-sm text-slate-400">
            Review AI recommendations, resolve duplicate groups, assign departments, and record audited decisions.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-cyan-400" />
          <span>Role: {activeRole} · {workOrders.length} work orders</span>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard label="Total Incidents" value={totalCount} detail={isDemoMode ? 'Demo dataset' : 'Live Firestore'} />
        <KpiCard label="Pending Review" value={pendingCount} detail="Needs decision" accentClass="text-amber-300" />
        <KpiCard label="Critical Active" value={criticalCount} detail="Unresolved critical" accentClass="text-red-400" />
        <KpiCard label="In Progress" value={inProgressCount} detail="Dispatched / active" accentClass="text-blue-400" />
        <KpiCard label="Resolved" value={resolvedCount} detail="Closed incidents" accentClass="text-emerald-400" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4 min-w-0">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-white">Priority Distribution</h3>
            <p className="text-xs text-slate-400">Active and historical incident count by priority tier</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2E4E" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(59,130,246,0.08)' }}
                  contentStyle={{ backgroundColor: '#0C1425', borderColor: '#1E2E4E', borderRadius: 8, fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {priorityData.map((entry) => (
                    <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name] || '#3B82F6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4 min-w-0">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-white">Department Open Workload</h3>
            <p className="text-xs text-slate-400">Unresolved incidents grouped by assigned or recommended department</p>
          </div>
          <div className="h-56 w-full">
            {deptWorkloadData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No open department assignments
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptWorkloadData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2E4E" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(34,211,238,0.08)' }}
                    contentStyle={{ backgroundColor: '#0C1425', borderColor: '#1E2E4E', borderRadius: 8, fontSize: 12 }}
                  />
                  <Bar dataKey="open" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Duplicate Review Queue */}
      {pendingDuplicates.length > 0 && (
        <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              Suggested Duplicate Groups Pending Human Review ({pendingDuplicates.length})
            </h3>
          </div>
          <div className="divide-y divide-[#1E2E4E]">
            {pendingDuplicates.map((grp) => (
              <div key={grp.groupId} className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <MetaLine
                    items={[
                      grp.groupId,
                      `Primary ${grp.primaryReportId}`,
                      `Linked ${grp.relatedReportIds.join(', ')}`,
                      `${Math.round(grp.similarityConfidence * 100)}% similarity`,
                    ]}
                  />
                  <p className="text-sm text-slate-300">{grp.reason}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => reviewDuplicateGroup(grp.groupId, 'approved')}
                    className="px-3.5 py-2 text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-700/50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Group
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewDuplicateGroup(grp.groupId, 'rejected')}
                    className="px-3.5 py-2 text-xs font-medium bg-red-600/15 hover:bg-red-600/25 text-red-300 border border-red-800/50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Incident Management Table */}
      <div className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-white">Incident Queue ({filteredIncidents.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search ID, title, area..."
              className="px-3 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 w-48"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | IssueCategory)}
              className="px-2.5 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-slate-200"
            >
              <option value="all">All Categories</option>
              {(Object.keys(CATEGORY_LABELS) as IssueCategory[]).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as 'all' | Exclude<PriorityLevel, 'unassigned'>)
              }
              className="px-2.5 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-slate-200"
            >
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ReportStatus)}
              className="px-2.5 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-slate-200"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(STATUS_LABELS) as ReportStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-slate-200"
            >
              <option value="all">All Departments</option>
              {MUNICIPAL_DEPARTMENTS.map((d) => (
                <option key={d.departmentId} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadingData ? (
          <LoadingRows count={5} />
        ) : filteredIncidents.length === 0 ? (
          <EmptyState
            title="No incidents match current filters"
            description="Adjust filter criteria or submit a new citizen report to populate the queue."
          />
        ) : (
          <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="border-b border-[#1E2E4E] text-slate-400 font-medium">
                <tr>
                  <th className="py-3 px-4">Incident</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Area</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2E4E]">
                {filteredIncidents.map((inc) => (
                  <tr key={inc.incidentId} className="hover:bg-[#111C32]/60 transition-colors">
                    <td className="py-3 px-4 max-w-[260px]">
                      <div className="font-mono text-[11px] text-cyan-400">{inc.incidentId}</div>
                      <div className="text-slate-100 font-medium truncate">{inc.title}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {CATEGORY_LABELS[inc.category]}
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{inc.areaName}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <PriorityText priority={inc.priority} score={inc.priorityScore} />
                    </td>
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {inc.assignedDepartment || inc.aiRecommendedDepartment || 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusText status={inc.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {inc.status === 'human_review' && (
                        <button
                          type="button"
                          onClick={() =>
                            updateIncidentDecision({
                              incidentId: inc.incidentId,
                              updates: {
                                status: 'assigned',
                                assignedDepartment: inc.assignedDepartment || inc.aiRecommendedDepartment || 'Civic Infrastructure',
                              },
                              note: 'Confirmed AI department suggestion and moved to assigned.',
                            })
                          }
                          className="text-emerald-400 hover:text-emerald-300 font-medium"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('incident_detail', inc.incidentId)}
                        className="text-blue-400 hover:text-blue-300 font-medium"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Log Trail */}
      <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-white">Recent Audit Log</h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-400">No audit entries recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#1E2E4E]">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.logId} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="space-y-0.5">
                  <span className="font-mono text-cyan-400 mr-2">{log.action}</span>
                  <span className="text-slate-300">{log.details}</span>
                </div>
                <MetaLine items={[log.targetId, log.actorRole, formatShortDate(log.createdAt)]} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
