import React, { useState } from 'react';
import { ArrowLeft, Wrench } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { workOrderSchema } from '../../lib/validation/civicSchema';
import {
  CATEGORY_LABELS,
  MAINTENANCE_TEAMS,
  MUNICIPAL_DEPARTMENTS,
  STATUS_LABELS,
  type PriorityLevel,
  type ReportStatus,
} from '../../types/civic';
import { LeafletCityMap } from '../maps/LeafletCityMap';
import {
  EmptyState,
  formatShortDate,
  MetaLine,
  PriorityText,
  SafeEvidenceImage,
  StatusText,
} from '../ui/CivicPrimitives';

export function IncidentDetailPage() {
  const {
    incidents,
    reports,
    workOrders,
    auditLogs,
    duplicateGroups,
    selectedIncidentId,
    navigate,
    activeRole,
    isDemoMode,
    updateIncidentDecision,
    createWorkOrder,
    notify,
  } = useCivic();

  const incident = incidents.find((i) => i.incidentId === selectedIncidentId) || incidents[0] || null;
  const isStaff = activeRole === 'authority' || activeRole === 'administrator' || isDemoMode;

  const [statusChoice, setStatusChoice] = useState<ReportStatus>(incident?.status || 'human_review');
  const [priorityChoice, setPriorityChoice] = useState<Exclude<PriorityLevel, 'unassigned'>>(
    incident?.priority || 'medium'
  );
  const [deptChoice, setDeptChoice] = useState(
    incident?.assignedDepartment || incident?.aiRecommendedDepartment || MUNICIPAL_DEPARTMENTS[0].name
  );
  const [teamChoice, setTeamChoice] = useState(incident?.assignedTeam || '');
  const [decisionNote, setDecisionNote] = useState('');

  const [woTitle, setWoTitle] = useState(incident ? `Field action: ${incident.title}` : '');
  const [woInstructions, setWoInstructions] = useState(incident?.suggestedAction || '');
  const [woUrgency, setWoUrgency] = useState<Exclude<PriorityLevel, 'unassigned'>>(
    incident?.priority || 'medium'
  );

  if (!incident) {
    return (
      <EmptyState
        title="No incident selected"
        description="Return to the command center or city map to pick an incident."
        actionLabel="Open City Map"
        onAction={() => navigate('map')}
      />
    );
  }

  const linkedReports = reports.filter(
    (r) => r.incidentId === incident.incidentId || incident.linkedReportIds?.includes(r.reportId)
  );
  const relatedWorkOrders = workOrders.filter((w) => w.incidentId === incident.incidentId);
  const relatedLogs = auditLogs.filter((l) => l.targetId === incident.incidentId);
  const relatedDups = duplicateGroups.filter((g) =>
    linkedReports.some((r) => r.reportId === g.primaryReportId || g.relatedReportIds.includes(r.reportId))
  );

  const handleSaveDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateIncidentDecision({
      incidentId: incident.incidentId,
      updates: {
        status: statusChoice,
        priority: priorityChoice,
        assignedDepartment: deptChoice,
        assignedTeam: teamChoice,
      },
      note: decisionNote.trim() || `Updated status to ${statusChoice}, priority ${priorityChoice}, department ${deptChoice}.`,
    });
    setDecisionNote('');
  };

  const handleCreateWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const deptObj = MUNICIPAL_DEPARTMENTS.find((d) => d.name === deptChoice);
    const parsed = workOrderSchema.safeParse({
      incidentId: incident.incidentId,
      departmentId: deptObj?.departmentId || 'infrastructure',
      teamId: teamChoice,
      title: woTitle,
      instructions: woInstructions,
      urgency: woUrgency,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check work order fields.', 'error');
      return;
    }
    await createWorkOrder(parsed.data);
  };

  const breakdown = incident.priorityBreakdown;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate(isStaff ? 'authority_dashboard' : 'map')}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6 min-w-0">
          <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 sm:p-6 space-y-4">
            <MetaLine
              items={[
                incident.incidentId,
                CATEGORY_LABELS[incident.category],
                incident.areaName,
                `${incident.reportCount} linked report${incident.reportCount > 1 ? 's' : ''}`,
                incident.isDemo ? 'DEMO RECORD' : undefined,
              ]}
            />
            <h2 className="text-xl sm:text-2xl font-semibold text-white">{incident.title}</h2>
            <p className="text-sm text-slate-300 leading-relaxed">{incident.summary}</p>
            <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-[#1E2E4E]">
              <PriorityText priority={incident.priority} score={incident.priorityScore} />
              <StatusText status={incident.status} />
              <span className="text-xs text-slate-400">
                Dept: <span className="text-slate-200">{incident.assignedDepartment || 'Unassigned'}</span>
              </span>
            </div>
          </div>

          {incident.imageUrls && incident.imageUrls.length > 0 && (
            <SafeEvidenceImage
              src={incident.imageUrls[0]}
              alt={incident.title}
              className="w-full h-64 object-cover rounded-xl border border-[#1E2E4E]"
            />
          )}

          {/* Transparent Priority Explanation */}
          {breakdown && (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Priority Score Breakdown (Advisory AI)</h3>
                <span className="font-mono text-sm font-semibold text-cyan-400 tabular-nums">
                  {breakdown.total} / 100
                </span>
              </div>
              <p className="text-xs text-slate-400">{breakdown.explanation}</p>
              <div className="space-y-2.5 text-xs">
                {[
                  ['Safety Impact', breakdown.safetyImpact, 25],
                  ['Severity', breakdown.severity, 25],
                  ['Affected Citizens', breakdown.affectedCitizens, 20],
                  ['Infrastructure Importance', breakdown.infrastructureImportance, 15],
                  ['Time Unresolved', breakdown.timeUnresolved, 10],
                  ['Evidence Confidence', breakdown.evidenceConfidence, 5],
                ].map(([label, val, max]) => (
                  <div key={String(label)} className="space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>{label}</span>
                      <span className="font-mono tabular-nums">
                        {val} / {max}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#16223B] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full"
                        style={{ width: `${Math.min(100, (Number(val) / Number(max)) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Linked Citizen Reports */}
          <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Linked Citizen Reports ({linkedReports.length})</h3>
            {linkedReports.length === 0 ? (
              <p className="text-xs text-slate-400">
                Public-safe incident record. Private citizen report details require authority access.
              </p>
            ) : (
              <div className="divide-y divide-[#1E2E4E]">
                {linkedReports.map((r) => (
                  <div key={r.reportId} className="py-3 space-y-1">
                    <MetaLine items={[r.reportId, r.isAnonymous ? 'Anonymous' : 'Citizen', formatShortDate(r.createdAt)]} />
                    <p className="text-sm font-medium text-white">{r.title}</p>
                    <p className="text-xs text-slate-400">{r.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {relatedDups.length > 0 && (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">Duplicate Relationships</h3>
              {relatedDups.map((d) => (
                <div key={d.groupId} className="text-xs text-slate-300 space-y-1">
                  <MetaLine
                    items={[d.groupId, d.status, `${Math.round(d.similarityConfidence * 100)}% similarity`]}
                  />
                  <p>{d.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Operations Rail */}
        <div className="lg:col-span-5 space-y-6 min-w-0">
          <LeafletCityMap
            center={[incident.latitude, incident.longitude]}
            zoom={15}
            incidents={[incident]}
            heightClass="h-[240px]"
          />

          {isStaff && activeRole !== 'citizen' && (
            <>
              <form
                onSubmit={handleSaveDecision}
                className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4"
              >
                <h3 className="text-sm font-semibold text-white">Authority Review Decision</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">Status</label>
                    <select
                      value={statusChoice}
                      onChange={(e) => setStatusChoice(e.target.value as ReportStatus)}
                      className="w-full px-2.5 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                    >
                      {(Object.keys(STATUS_LABELS) as ReportStatus[]).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-400">Priority</label>
                    <select
                      value={priorityChoice}
                      onChange={(e) =>
                        setPriorityChoice(e.target.value as Exclude<PriorityLevel, 'unassigned'>)
                      }
                      className="w-full px-2.5 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">Assigned Department</label>
                  <select
                    value={deptChoice}
                    onChange={(e) => setDeptChoice(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                  >
                    {MUNICIPAL_DEPARTMENTS.map((d) => (
                      <option key={d.departmentId} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400">Maintenance Team</label>
                  <select
                    value={teamChoice}
                    onChange={(e) => setTeamChoice(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                  >
                    <option value="">Unassigned</option>
                    {MAINTENANCE_TEAMS.map((t) => (
                      <option key={t.teamId} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Optional audit note or resolution comment..."
                  className="w-full px-3 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500"
                />

                <button
                  type="submit"
                  className="w-full py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                >
                  Save Decision & Log Audit
                </button>
              </form>

              <form
                onSubmit={handleCreateWorkOrder}
                className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-cyan-400">
                  <Wrench className="w-4 h-4" />
                  <h3 className="text-sm font-semibold text-white">Create Work Order</h3>
                </div>
                <input
                  type="text"
                  value={woTitle}
                  onChange={(e) => setWoTitle(e.target.value)}
                  placeholder="Work order title"
                  className="w-full px-3 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                />
                <textarea
                  rows={3}
                  value={woInstructions}
                  onChange={(e) => setWoInstructions(e.target.value)}
                  placeholder="Field instructions..."
                  className="w-full px-3 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                />
                <select
                  value={woUrgency}
                  onChange={(e) => setWoUrgency(e.target.value as Exclude<PriorityLevel, 'unassigned'>)}
                  className="w-full px-2.5 py-2 text-xs bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white"
                >
                  <option value="critical">Critical Urgency</option>
                  <option value="high">High Urgency</option>
                  <option value="medium">Medium Urgency</option>
                  <option value="low">Low Urgency</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2 text-xs font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-white border border-[#1E2E4E] rounded-lg"
                >
                  Issue Work Order
                </button>
              </form>
            </>
          )}

          {relatedWorkOrders.length > 0 && (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">Work Orders</h3>
              {relatedWorkOrders.map((wo) => (
                <div key={wo.workOrderId} className="text-xs space-y-1 border-t border-[#1E2E4E] pt-2 first:border-t-0 first:pt-0">
                  <MetaLine items={[wo.workOrderId, wo.status, wo.urgency]} />
                  <p className="text-white font-medium">{wo.title}</p>
                  <p className="text-slate-400">{wo.instructions}</p>
                </div>
              ))}
            </div>
          )}

          {relatedLogs.length > 0 && (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-white">Audit History</h3>
              {relatedLogs.map((log) => (
                <div key={log.logId} className="text-xs space-y-0.5">
                  <span className="font-mono text-cyan-400 mr-2">{log.action}</span>
                  <span className="text-slate-300">{log.details}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
