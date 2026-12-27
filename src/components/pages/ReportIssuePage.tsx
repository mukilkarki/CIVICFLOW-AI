import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, LocateFixed, MapPin, Upload } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { DEMO_CENTER } from '../../lib/demo/demoData';
import { uploadReportPhoto } from '../../lib/firebase/service';
import { reportSubmissionSchema } from '../../lib/validation/civicSchema';
import {
  CATEGORY_LABELS,
  type CitizenReport,
  type IssueCategory,
  type OrchestrationResult,
} from '../../types/civic';
import { LeafletCityMap } from '../maps/LeafletCityMap';
import { MetaLine, PriorityText } from '../ui/CivicPrimitives';

const CATEGORIES = Object.keys(CATEGORY_LABELS) as IssueCategory[];

export function ReportIssuePage() {
  const { submitReport, navigate, incidents, isDemoMode, user, notify } = useCivic();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('road_damage');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(DEMO_CENTER[0]);
  const [longitude, setLongitude] = useState<number>(DEMO_CENTER[1]);
  const [coordsSelected, setCoordsSelected] = useState<boolean>(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp' | undefined>();

  const [locating, setLocating] = useState(false);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [targetZoom, setTargetZoom] = useState<number | null>(null);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<
    Array<{ displayName: string; lat: number; lng: number; type: string }>
  >([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedResult, setSubmittedResult] = useState<{
    report: CitizenReport;
    orchestration: OrchestrationResult | null;
  } | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const refineTimerRef = useRef<number | null>(null);
  const skipAutoTrackRef = useRef(false);
  const bestFixRef = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);

  const stopGpsWatch = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (refineTimerRef.current !== null) {
      window.clearTimeout(refineTimerRef.current);
      refineTimerRef.current = null;
    }
    setLocating(false);
  };

  useEffect(() => {
    return () => {
      stopGpsWatch();
    };
  }, []);

  const reverseGeocodeAddress = async (lat: number, lng: number) => {
    try {
      const resp = await fetch(`/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
      if (!resp.ok) return;
      const data = (await resp.json()) as { displayName?: string };
      if (data.displayName) {
        skipAutoTrackRef.current = true;
        setAddress(data.displayName);
      }
    } catch {
      // keep coordinates even if reverse lookup fails
    }
  };

  // Auto-track map location while user enters Street Address or Landmark
  useEffect(() => {
    if (skipAutoTrackRef.current) {
      skipAutoTrackRef.current = false;
      return;
    }
    const q = address.trim();
    if (q.length < 3) {
      setAddressSuggestions([]);
      setSearchingAddress(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingAddress(true);
      try {
        const resp = await fetch(`/api/geocode/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          results?: Array<{ displayName: string; lat: number; lng: number; type: string }>;
        };
        const matches = data.results || [];
        setAddressSuggestions(matches);
        setShowSuggestions(matches.length > 0);
        if (matches.length > 0) {
          const top = matches[0];
          setLatitude(Number(top.lat.toFixed(6)));
          setLongitude(Number(top.lng.toFixed(6)));
          setAccuracyMeters(null);
          setCoordsSelected(true);
          setTargetZoom(17);
        }
      } catch {
        // aborted or network unavailable
      } finally {
        setSearchingAddress(false);
      }
    }, 550);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [address]);

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Please select a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Photograph size must be 5 MB or smaller.');
      return;
    }
    setErrorMsg('');
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx > -1) {
        setImageBase64(dataUrl.slice(commaIdx + 1));
        setImageMimeType(file.type as 'image/jpeg' | 'image/png' | 'image/webp');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      notify('Geolocation is not supported by your browser. Click the map or type an address.', 'error');
      return;
    }
    stopGpsWatch();
    bestFixRef.current = null;
    setLocating(true);
    setShowSuggestions(false);

    const finalizeBestFix = (silentIfMissing = false) => {
      const best = bestFixRef.current;
      stopGpsWatch();
      if (best) {
        reverseGeocodeAddress(best.lat, best.lng);
        notify(`Exact location locked (±${Math.round(best.accuracy)}m accuracy).`, 'success');
      } else if (!silentIfMissing) {
        notify('Could not acquire a high-accuracy GPS lock. Click the map or type an address.', 'info');
      }
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 999;

        if (!bestFixRef.current || acc < bestFixRef.current.accuracy) {
          bestFixRef.current = { lat, lng, accuracy: acc };
          setLatitude(lat);
          setLongitude(lng);
          setAccuracyMeters(Math.round(acc));
          setCoordsSelected(true);
          setTargetZoom(acc <= 25 ? 18 : acc <= 100 ? 17 : 15);
        }

        // Stop early once we have a crisp street-level fix
        if (acc <= 15) {
          finalizeBestFix();
        }
      },
      () => {
        stopGpsWatch();
        notify('Location access denied. Type the street address or click the exact spot on the map.', 'info');
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );

    // Refine GPS signal for up to 8 seconds, then keep the sharpest fix received
    refineTimerRef.current = window.setTimeout(() => {
      finalizeBestFix();
    }, 8000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isDemoMode && !user) {
      setErrorMsg('Please sign in first to submit a real complaint, or switch to Demo Mode.');
      return;
    }

    const validation = reportSubmissionSchema.safeParse({
      title,
      description,
      category,
      latitude,
      longitude,
      address,
      isAnonymous,
      contactEmail,
      contactPhone,
      imageUrls: [],
    });

    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || 'Check all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedUrls: string[] = [];
      if (!isDemoMode && imageFile) {
        const tempId = `UP-${Date.now().toString(36)}`;
        const url = await uploadReportPhoto(tempId, imageFile);
        if (url) uploadedUrls = [url];
      }

      const result = await submitReport({
        ...validation.data,
        imageUrls: uploadedUrls,
        imageBase64,
        imageMimeType,
      });

      setSubmittedResult(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    const { report, orchestration } = submittedResult;
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 text-emerald-400">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <div>
              <p className="text-xs font-medium text-emerald-400">Report Persisted</p>
              <h2 className="text-xl font-semibold text-white">Complaint ID: {report.reportId}</h2>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Your report has been saved safely{isDemoMode ? ' in the fictional demo sandbox.' : ' to Cloud Firestore.'}{' '}
            {orchestration?.mode === 'live_gemini'
              ? 'Server-side Gemini agents completed structured triage recommendations and queued the incident for human authority review.'
              : 'AI orchestration is unconfigured or unavailable right now, so your report was routed directly to manual human review without being discarded.'}
          </p>

          <div className="border-t border-[#1E2E4E] pt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Category</span>
              <span className="text-white">{CATEGORY_LABELS[report.category]}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">Coordinates</span>
              <span className="font-mono text-xs text-slate-200 tabular-nums">
                {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
              </span>
            </div>
            {orchestration?.mode === 'live_gemini' && (
              <>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">AI Priority Recommendation</span>
                  <PriorityText
                    priority={orchestration.recommendedPriority}
                    score={orchestration.priorityScore}
                  />
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-400">Recommended Department</span>
                  <span className="text-white">{orchestration.recommendedDepartment}</span>
                </div>
                <p className="text-xs text-slate-400 pt-2">
                  Note: AI outputs are recommendations only and require confirmation by municipal staff.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('tracking')}
              className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
            >
              Track Complaint
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmittedResult(null);
                setTitle('');
                setDescription('');
                setAddress('');
                setPreviewUrl('');
                setImageFile(null);
                setImageBase64(undefined);
              }}
              className="px-4 py-2 text-sm font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-white rounded-lg transition-colors"
            >
              Submit Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 max-w-2xl">
        <h2 className="text-xl sm:text-2xl font-semibold text-white">Submit a Civic Issue</h2>
        <p className="text-sm text-slate-400">
          Your complaint is saved first before AI analysis runs. Even if automated processing is unavailable, your report is never lost.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-5 bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 sm:p-6">
          <div className="space-y-1.5">
            <label htmlFor="rep-title" className="text-xs font-medium text-slate-300">
              Issue Title
            </label>
            <input
              id="rep-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Broken crosswalk streetlight near Main Square"
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="rep-cat" className="text-xs font-medium text-slate-300">
                Category
              </label>
              <select
                id="rep-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as IssueCategory)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white focus:border-blue-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 relative">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="rep-address" className="text-xs font-medium text-slate-300">
                  Street Address or Landmark
                </label>
                {searchingAddress && (
                  <span className="text-[11px] text-cyan-400">Locating on map...</span>
                )}
              </div>
              <input
                id="rep-address"
                type="text"
                required
                maxLength={240}
                autoComplete="off"
                value={address}
                onFocus={() => {
                  if (addressSuggestions.length > 0) setShowSuggestions(true);
                }}
                onBlur={() => {
                  window.setTimeout(() => setShowSuggestions(false), 180);
                }}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Type street, area, or landmark to auto-locate"
                className="w-full px-3.5 py-2.5 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              {showSuggestions && addressSuggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Matching addresses"
                  className="absolute left-0 right-0 top-full mt-1 z-30 bg-[#0C1425] border border-[#1E2E4E] rounded-lg shadow-xl divide-y divide-[#1E2E4E] max-h-56 overflow-y-auto"
                >
                  {addressSuggestions.map((item, idx) => (
                    <button
                      key={`${item.lat}-${item.lng}-${idx}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        skipAutoTrackRef.current = true;
                        setAddress(item.displayName);
                        setLatitude(Number(item.lat.toFixed(6)));
                        setLongitude(Number(item.lng.toFixed(6)));
                        setAccuracyMeters(null);
                        setCoordsSelected(true);
                        setTargetZoom(18);
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-3 py-2.5 text-xs text-slate-200 hover:bg-[#16223B] flex items-start gap-2 transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5 text-cyan-400 mt-0.5 shrink-0" />
                      <span className="leading-snug">{item.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="rep-desc" className="text-xs font-medium text-slate-300">
              Description
            </label>
            <textarea
              id="rep-desc"
              required
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe visible damage, safety risks, approximate duration, and nearby landmarks..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Photo upload & camera capture */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-300">Photograph Evidence (Optional, JPEG/PNG/WebP, max 5 MB)</span>
            <div className="flex flex-wrap gap-3">
              <label className="cursor-pointer px-4 py-2 text-xs font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-white border border-[#1E2E4E] rounded-lg inline-flex items-center gap-2">
                <Upload className="w-3.5 h-3.5" />
                Upload Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
              </label>
              <label className="cursor-pointer px-4 py-2 text-xs font-medium bg-[#060B16] hover:bg-[#16223B] text-slate-200 border border-[#1E2E4E] rounded-lg inline-flex items-center gap-2">
                <Camera className="w-3.5 h-3.5" />
                Take Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            {previewUrl && (
              <div className="pt-2 space-y-1.5">
                <img
                  src={previewUrl}
                  alt="Selected complaint evidence preview"
                  className="w-full max-h-56 object-cover rounded-lg border border-[#1E2E4E]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl('');
                    setImageFile(null);
                    setImageBase64(undefined);
                  }}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Remove photo
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#1E2E4E]">
            <div className="space-y-1.5">
              <label htmlFor="rep-email" className="text-xs font-medium text-slate-300">
                Optional Contact Email (Private)
              </label>
              <input
                id="rep-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Updates only for authorities"
                className="w-full px-3.5 py-2 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="rep-phone" className="text-xs font-medium text-slate-300">
                Optional Phone (Private)
              </label>
              <input
                id="rep-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Isolated from public map"
                className="w-full px-3.5 py-2 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="rounded border-[#1E2E4E] bg-[#060B16] text-blue-600"
            />
            Submit anonymously on public summaries
          </label>

          {errorMsg && (
            <p className="text-xs text-red-300 bg-red-950/40 border border-red-900/60 rounded-lg p-3">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-6 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg transition-colors"
          >
            {submitting ? 'Saving & Running AI Triage...' : 'Submit Civic Report'}
          </button>
        </div>

        {/* Location Picker Map Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Location Selection</h3>
              <button
                type="button"
                onClick={locating ? stopGpsWatch : handleUseGps}
                className="px-3 py-1.5 text-xs font-medium bg-[#16223B] hover:bg-[#1E2E4E] text-cyan-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-pulse' : ''}`} />
                {locating
                  ? accuracyMeters
                    ? `Refining (±${accuracyMeters}m)...`
                    : 'Acquiring GPS...'
                  : 'Use GPS'}
              </button>
            </div>

            <LeafletCityMap
              center={[latitude, longitude]}
              zoom={13}
              incidents={incidents}
              pickMode
              pickedCoords={coordsSelected ? [latitude, longitude] : null}
              pickedAccuracyMeters={accuracyMeters}
              pickedZoom={targetZoom}
              onPickCoords={(lat, lng) => {
                stopGpsWatch();
                setLatitude(lat);
                setLongitude(lng);
                setAccuracyMeters(null);
                setCoordsSelected(true);
                setTargetZoom(18);
                reverseGeocodeAddress(lat, lng);
              }}
              heightClass="h-[340px]"
            />

            <MetaLine
              items={[
                `Lat ${latitude.toFixed(6)}`,
                `Lng ${longitude.toFixed(6)}`,
                accuracyMeters !== null ? `GPS ±${accuracyMeters}m` : coordsSelected ? 'Exact pin confirmed' : 'Click map, type address, or use GPS',
              ]}
            />
            <p className="text-xs text-slate-500 leading-relaxed">
              Private citizen contact fields are stored in an isolated subcollection and never shown on the public city map.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
