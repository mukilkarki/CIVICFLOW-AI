import React, { useMemo, useState } from 'react';
import { Check, Search, Star } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { CATEGORY_LABELS, STATUS_LABELS, type ReportStatus } from '../../types/civic';
import {
  EmptyState,
  formatShortDate,
  MetaLine,
  PriorityText,
  SafeEvidenceImage,
  StatusText,
} from '../ui/CivicPrimitives';

const TIMELINE_STEPS: ReportStatus[] = [
  'submitted',
  'ai_processing',
  'human_review',
  'assigned',
  'in_progress',
  'resolved',
];

export function ComplaintTrackingPage() {
  const { reports, submitFeedback, addEvidence, evidenceList, navigate, isDemoMode, user, activeRole } =
    useCivic();

  const [queryText, setQueryText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');

  const scopedReports = useMemo(() => {
    const base =
      activeRole === 'authority' || activeRole === 'administrator' || isDemoMode
        ? reports
        : reports.filter((r) => r.userId === user?.uid);
    const q = queryText.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.reportId.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.address.toLowerCase().includes(q)
    );
  }, [activeRole, isDemoMode, queryText, reports, user?.uid]);

  const activeReport =
    scopedReports.find((r) => r.reportId === selectedId) || scopedReports[0] || null;

  const currentStepIndex = activeReport
    ? Math.max(
        0,
        TIMELINE_STEPS.indexOf(activeReport.status === 'rejected' ? 'human_review' : activeReport.status)
      )
    : 0;

  const attachedEvidence = activeReport
    ? evidenceList.filter((e) => e.reportId === activeReport.reportId)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">Complaint Tracking</h2>
          <p className="text-sm text-slate-400">
            Search by Complaint ID to inspect AI recommendations alongside official authority decisions.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by ID (e.g. CF-DEMO-1001)"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {scopedReports.length === 0 ? (
        <EmptyState
          title="No matching complaints"
          description="Try clearing your search filter or submit a new civic issue report."
          actionLabel="Report an Issue"
          onAction={() => navigate('report')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* List */}
          <div className="lg:col-span-5 bg-[#0C1425] border border-[#1E2E4E] rounded-xl divide-y divide-[#1E2E4E] max-h-[680px] overflow-y-auto">
            {scopedReports.map((r) => {
              const selected = activeReport?.reportId === r.reportId;
              return (
                <button
                  key={r.reportId}
                  type="button"
                  onClick={() => setSelectedId(r.reportId)}
                  className={`w-full text-left p-4 space-y-1.5 transition-colors ${
                    selected ? 'bg-[#16223B]' : 'hover:bg-[#111C32]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-cyan-400">{r.reportId}</span>
                    <StatusText status={r.status} />
                  </div>
                  <p className="text-sm font-medium text-white truncate">{r.title}</p>
                  <MetaLine items={[CATEGORY_LABELS[r.category], formatShortDate(r.createdAt)]} />
                </button>
              );
            })}
          </div>

          {/* Detail & Timeline */}
          {activeReport && (
            <div className="lg:col-span-7 bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 sm:p-6 space-y-6">
              <div className="space-y-2">
                <MetaLine
                  items={[
                    activeReport.reportId,
                    CATEGORY_LABELS[activeReport.category],
                    formatShortDate(activeReport.createdAt),
                    activeReport.isAnonymous ? 'Anonymous' : undefined,
                  ]}
                />
                <h3 className="text-lg sm:text-xl font-semibold text-white">{activeReport.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{activeReport.description}</p>
              </div>

              {/* 6-step Visual Timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-medium text-slate-400">Progress Timeline</h4>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const done = idx <= currentStepIndex;
                    return (
                      <div key={step} className="space-y-1.5">
                        <div
                          className={`h-1.5 rounded-full ${
                            done ? 'bg-blue-500' : 'bg-[#1E2E4E]'
                          }`}
                        />
                        <div className="flex items-center gap-1">
                          {done && <Check className="w-3 h-3 text-cyan-400 shrink-0" />}
                          <span className={`text-[11px] leading-tight ${done ? 'text-white' : 'text-slate-500'}`}>
                            {STATUS_LABELS[step]}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Clear Separation: AI Recommendation vs Official Decision */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#060B16] border border-[#1E2E4E] rounded-lg p-4 space-y-2">
                  <p className="text-xs font-medium text-cyan-400">AI Recommendation (Advisory Only)</p>
                  <PriorityText priority={activeReport.priority} score={activeReport.priorityScore} />
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeReport.aiSummary || 'No AI analysis summary recorded yet.'}
                  </p>
                </div>

                <div className="bg-[#060B16] border border-[#1E2E4E] rounded-lg p-4 space-y-2">
                  <p className="text-xs font-medium text-emerald-400">Official Authority Decision</p>
                  <StatusText status={activeReport.status} />
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Department: {activeReport.assignedDepartment || 'Awaiting human assignment'}
                    {activeReport.assignedTeam ? ` · ${activeReport.assignedTeam}` : ''}
                  </p>
                </div>
              </div>

              {activeReport.imageUrls.length > 0 && (
                <SafeEvidenceImage
                  src={activeReport.imageUrls[0]}
                  alt={activeReport.title}
                  className="w-full h-52 object-cover rounded-lg border border-[#1E2E4E]"
                />
              )}

              {/* Follow-up evidence */}
              <div className="border-t border-[#1E2E4E] pt-5 space-y-3">
                <h4 className="text-sm font-semibold text-white">Follow-up Evidence & Notes</h4>
                {attachedEvidence.length > 0 && (
                  <div className="space-y-2">
                    {attachedEvidence.map((ev) => (
                      <div key={ev.evidenceId} className="bg-[#060B16] border border-[#1E2E4E] rounded-lg p-3 text-xs space-y-1">
                        <MetaLine items={[ev.role, formatShortDate(ev.createdAt)]} />
                        <p className="text-slate-300">{ev.note}</p>
                      </div>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!evidenceNote.trim()) return;
                    await addEvidence(activeReport.reportId, evidenceNote);
                    setEvidenceNote('');
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                    placeholder="Add a follow-up update note..."
                    className="flex-1 px-3 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-white rounded-lg whitespace-nowrap"
                  >
                    Attach Update
                  </button>
                </form>
              </div>

              {/* Resolution Feedback */}
              {activeReport.status === 'resolved' && (
                <div className="border-t border-[#1E2E4E] pt-5 space-y-3">
                  <h4 className="text-sm font-semibold text-white">Citizen Resolution Feedback</h4>
                  {activeReport.feedbackRating ? (
                    <div className="bg-[#060B16] border border-[#1E2E4E] rounded-lg p-4 space-y-1">
                      <p className="text-xs font-medium text-emerald-400">
                        Submitted Rating: {activeReport.feedbackRating} / 5
                      </p>
                      {activeReport.feedbackComment && (
                        <p className="text-xs text-slate-300">{activeReport.feedbackComment}</p>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await submitFeedback(activeReport.reportId, feedbackRating, feedbackComment);
                        setFeedbackComment('');
                      }}
                      className="space-y-3"
                    >
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setFeedbackRating(n)}
                            aria-label={`Rate ${n} stars`}
                            className="p-1"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                n <= feedbackRating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        placeholder="Share feedback on how this issue was resolved..."
                        className="w-full px-3 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg"
                      >
                        Submit Feedback
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
