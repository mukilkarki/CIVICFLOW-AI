import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { DEMO_CENTER } from '../../lib/demo/demoData';
import { CATEGORY_LABELS, type CivicIncident, type IssueCategory, type PriorityLevel } from '../../types/civic';
import { LeafletCityMap } from '../maps/LeafletCityMap';
import { formatShortDate, MetaLine, PriorityText, SafeEvidenceImage, StatusText } from '../ui/CivicPrimitives';

export function CityMapPage() {
  const { incidents, hotspots, navigate, isDemoMode } = useCivic();

  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Exclude<PriorityLevel, 'unassigned'>>('all');
  const [showResolved, setShowResolved] = useState(true);
  const [showHotspots, setShowHotspots] = useState(true);
  const [preview, setPreview] = useState<CivicIncident | null>(null);

  const visibleIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (!showResolved && inc.status === 'resolved') return false;
      if (categoryFilter !== 'all' && inc.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && inc.priority !== priorityFilter) return false;
      return true;
    });
  }, [categoryFilter, incidents, priorityFilter, showResolved]);

  const mapCenter: [number, number] =
    visibleIncidents.length > 0
      ? [visibleIncidents[0].latitude, visibleIncidents[0].longitude]
      : DEMO_CENTER;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">Interactive City Map</h2>
          <p className="text-sm text-slate-400">
            {isDemoMode
              ? 'Displaying explicitly labelled fictional demo coordinates across Verdantia Metro District.'
              : 'Displaying public-safe coordinates from submitted civic incidents. Private citizen contact info is never exposed.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | IssueCategory)}
            className="px-3 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-slate-200"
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
            className="px-3 py-1.5 text-xs bg-[#0C1425] border border-[#1E2E4E] rounded-lg text-slate-200"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              showHotspots
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                : 'bg-[#0C1425] border-[#1E2E4E] text-slate-400'
            }`}
          >
            Hotspots
          </button>
          <button
            type="button"
            onClick={() => setShowResolved((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              showResolved
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#0C1425] border-[#1E2E4E] text-slate-400'
            }`}
          >
            Resolved
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 space-y-3">
          <LeafletCityMap
            center={mapCenter}
            zoom={13}
            incidents={visibleIncidents}
            hotspots={showHotspots ? hotspots : []}
            onSelectIncident={(inc) => setPreview(inc)}
            heightClass="h-[480px] sm:h-[560px]"
          />
          <MetaLine
            items={[
              `${visibleIncidents.length} mapped incident${visibleIncidents.length !== 1 ? 's' : ''}`,
              'Red: Critical',
              'Amber: High',
              'Sky: Medium',
              'Green: Resolved / Low',
            ]}
          />
        </div>

        <div className="xl:col-span-4 space-y-4">
          {preview ? (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl overflow-hidden flex flex-col">
              <SafeEvidenceImage
                src={preview.imageUrls?.[0]}
                alt={preview.title}
                className="w-full h-44 object-cover"
              />
              <div className="p-5 space-y-3">
                <MetaLine
                  items={[
                    preview.incidentId,
                    CATEGORY_LABELS[preview.category],
                    formatShortDate(preview.createdAt),
                  ]}
                />
                <h3 className="text-base font-semibold text-white">{preview.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{preview.summary}</p>
                <div className="flex items-center justify-between pt-2 border-t border-[#1E2E4E]">
                  <PriorityText priority={preview.priority} score={preview.priorityScore} />
                  <StatusText status={preview.status} />
                </div>
                <p className="text-xs text-slate-500">{preview.address}</p>
                <button
                  type="button"
                  onClick={() => navigate('incident_detail', preview.incidentId)}
                  className="w-full py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  Open Incident Dossier
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Incident Directory</h3>
              <p className="text-xs text-slate-400">Select a pin on the map or pick an incident below to inspect details.</p>
              <div className="divide-y divide-[#1E2E4E] max-h-[420px] overflow-y-auto">
                {visibleIncidents.map((inc) => (
                  <button
                    key={inc.incidentId}
                    type="button"
                    onClick={() => setPreview(inc)}
                    className="w-full text-left py-3 space-y-1 hover:text-cyan-300 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white truncate">{inc.title}</span>
                      <PriorityText priority={inc.priority} />
                    </div>
                    <MetaLine items={[inc.areaName, CATEGORY_LABELS[inc.category]]} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
