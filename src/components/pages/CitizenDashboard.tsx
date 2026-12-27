import React from 'react';
import { ArrowRight, Bell, CheckCircle2, MapPin, PlusCircle } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { CATEGORY_LABELS } from '../../types/civic';
import {
  EmptyState,
  formatShortDate,
  KpiCard,
  LoadingRows,
  MetaLine,
  PriorityText,
  StatusText,
} from '../ui/CivicPrimitives';

export function CitizenDashboard() {
  const {
    reports,
    incidents,
    notifications,
    loadingData,
    navigate,
    markRead,
    isDemoMode,
    user,
  } = useCivic();

  const myReports = isDemoMode
    ? reports.filter((r) => r.userId === 'demo-citizen-01' || r.isAnonymous)
    : reports.filter((r) => r.userId === user?.uid);

  const submittedCount = myReports.length;
  const underReviewCount = myReports.filter(
    (r) => r.status === 'submitted' || r.status === 'ai_processing' || r.status === 'human_review'
  ).length;
  const inProgressCount = myReports.filter(
    (r) => r.status === 'assigned' || r.status === 'in_progress'
  ).length;
  const resolvedCount = myReports.filter((r) => r.status === 'resolved').length;

  const nearbyIssues = incidents.filter((i) => i.status !== 'resolved').slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">
            {isDemoMode ? 'Citizen Portal (Demo View)' : `Welcome back, ${user?.displayName || 'Citizen'}`}
          </h2>
          <p className="text-sm text-slate-400">
            Track your submitted civic complaints, review department updates, and monitor nearby infrastructure reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('report')}
          className="px-4 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          Report an Issue
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Submitted" value={submittedCount} detail={isDemoMode ? 'Demo citizen records' : 'Your persisted reports'} />
        <KpiCard label="Under Review" value={underReviewCount} detail="Awaiting triage" accentClass="text-amber-400" />
        <KpiCard label="In Progress" value={inProgressCount} detail="Assigned to crews" accentClass="text-blue-400" />
        <KpiCard label="Resolved" value={resolvedCount} detail="Completed fixes" accentClass="text-emerald-400" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Reports */}
        <div className="xl:col-span-2 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">Recent Reports</h3>
            <button
              type="button"
              onClick={() => navigate('tracking')}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
            >
              Track all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loadingData ? (
            <LoadingRows count={4} />
          ) : myReports.length === 0 ? (
            <EmptyState
              title="No reports submitted yet"
              description="Submit your first civic infrastructure issue with a photograph and GPS coordinates to start tracking."
              actionLabel="Report an Issue"
              onAction={() => navigate('report')}
            />
          ) : (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl divide-y divide-[#1E2E4E]">
              {myReports.slice(0, 6).map((report) => (
                <div
                  key={report.reportId}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#111C32]/60 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <MetaLine
                      items={[
                        report.reportId,
                        CATEGORY_LABELS[report.category],
                        formatShortDate(report.createdAt),
                      ]}
                    />
                    <p className="text-sm font-medium text-white truncate">{report.title}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {report.assignedDepartment
                        ? `Dept: ${report.assignedDepartment}`
                        : report.aiSummary || 'Pending human authority review'}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <StatusText status={report.status} />
                    <PriorityText priority={report.priority} score={report.priorityScore} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications & Nearby Issues */}
        <div className="space-y-6 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-cyan-400" />
              <h3 className="text-base font-semibold text-white">Notifications</h3>
            </div>
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl divide-y divide-[#1E2E4E]">
              {notifications.length === 0 ? (
                <p className="p-4 text-xs text-slate-400">No notifications yet.</p>
              ) : (
                notifications.slice(0, 4).map((n) => (
                  <div key={n.notificationId} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs font-medium ${n.read ? 'text-slate-300' : 'text-white'}`}>
                        {n.title}
                      </p>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => markRead(n.notificationId)}
                          className="text-[11px] text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{n.message}</p>
                    <p className="text-[11px] text-slate-500">{formatShortDate(n.createdAt)}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-400" />
                <h3 className="text-base font-semibold text-white">Nearby Active Issues</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('map')}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                Map
              </button>
            </div>
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl divide-y divide-[#1E2E4E]">
              {nearbyIssues.length === 0 ? (
                <p className="p-4 text-xs text-slate-400">No active public incidents in view.</p>
              ) : (
                nearbyIssues.map((inc) => (
                  <button
                    key={inc.incidentId}
                    type="button"
                    onClick={() => navigate('incident_detail', inc.incidentId)}
                    className="w-full text-left p-4 hover:bg-[#111C32]/60 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white truncate">{inc.title}</span>
                      <PriorityText priority={inc.priority} />
                    </div>
                    <MetaLine items={[inc.areaName, `${inc.reportCount} report${inc.reportCount > 1 ? 's' : ''}`]} />
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-4 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
            <div className="text-xs text-slate-400 leading-relaxed">
              <span className="text-slate-200 font-medium">Community Impact:</span>{' '}
              {incidents.filter((i) => i.status === 'resolved').length} of {incidents.length} tracked public incidents resolved
              {isDemoMode ? ' (fictional demo records).' : ' in Firestore.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
