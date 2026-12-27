import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  auth,
  formatFriendlyError,
  googleProvider,
  testConnection,
} from '../lib/firebase/client';
import {
  addResolutionEvidence,
  authorityCreateWorkOrder,
  authorityReviewDuplicate,
  authorityUpdateIncident,
  createCitizenReport,
  fetchAgentAnalyses,
  fetchAllReportsForAuthority,
  fetchAuditLogs,
  fetchDuplicateGroups,
  fetchMyReports,
  fetchNotifications,
  fetchPublicIncidents,
  fetchWorkOrders,
  generateId,
  markNotificationRead,
  persistOrchestrationOutput,
  submitCitizenFeedback,
  updateUserPreferences,
  upsertUserProfile,
} from '../lib/firebase/service';
import {
  DEMO_AGENT_ANALYSES,
  DEMO_AUDIT_LOGS,
  DEMO_DUPLICATE_GROUPS,
  DEMO_EVIDENCE,
  DEMO_HOTSPOTS,
  DEMO_INCIDENTS,
  DEMO_NOTIFICATIONS,
  DEMO_REPORTS,
  DEMO_WORK_ORDERS,
} from '../lib/demo/demoData';
import type {
  AgentAnalysisRecord,
  AuditLog,
  CitizenReport,
  CivicIncident,
  DuplicateGroup,
  GeographicHotspot,
  IssueCategory,
  NotificationRecord,
  OrchestrationResult,
  PriorityLevel,
  ReportStatus,
  ResolutionEvidence,
  UserProfile,
  UserRole,
  WorkOrder,
} from '../types/civic';

export type AppView =
  | 'landing'
  | 'auth'
  | 'citizen_dashboard'
  | 'report'
  | 'tracking'
  | 'authority_dashboard'
  | 'map'
  | 'intelligence'
  | 'incident_detail'
  | 'analytics'
  | 'settings';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'error';
  message: string;
}

interface CivicContextValue {
  view: AppView;
  navigate: (view: AppView, incidentId?: string) => void;
  selectedIncidentId: string | null;
  setSelectedIncidentId: (id: string | null) => void;

  authReady: boolean;
  user: UserProfile | null;
  activeRole: UserRole;
  isDemoMode: boolean;
  loadingData: boolean;
  geminiConfigured: boolean | null;

  reports: CitizenReport[];
  incidents: CivicIncident[];
  duplicateGroups: DuplicateGroup[];
  workOrders: WorkOrder[];
  agentAnalyses: AgentAnalysisRecord[];
  notifications: NotificationRecord[];
  auditLogs: AuditLog[];
  evidenceList: ResolutionEvidence[];
  hotspots: GeographicHotspot[];

  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  // Auth & Mode actions
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  enterDemoMode: (role: UserRole) => void;
  switchDemoRole: (role: UserRole) => void;
  exitDemoMode: () => void;
  refreshData: () => Promise<void>;

  // Core workflows
  submitReport: (params: {
    title: string;
    description: string;
    category: IssueCategory;
    imageUrls: string[];
    imageBase64?: string;
    imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    latitude: number;
    longitude: number;
    address: string;
    isAnonymous: boolean;
    contactEmail?: string;
    contactPhone?: string;
  }) => Promise<{ report: CitizenReport; orchestration: OrchestrationResult | null }>;

  runAiForReport: (report: CitizenReport, imageBase64?: string, imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp') => Promise<OrchestrationResult>;

  updateIncidentDecision: (params: {
    incidentId: string;
    updates: Partial<{
      status: ReportStatus;
      priority: Exclude<PriorityLevel, 'unassigned'>;
      priorityScore: number;
      assignedDepartment: string;
      assignedTeam: string;
    }>;
    note: string;
  }) => Promise<void>;

  createWorkOrder: (params: {
    incidentId: string;
    departmentId: string;
    teamId?: string;
    title: string;
    instructions: string;
    urgency: Exclude<PriorityLevel, 'unassigned'>;
  }) => Promise<void>;

  reviewDuplicateGroup: (groupId: string, decision: 'approved' | 'rejected') => Promise<void>;
  submitFeedback: (reportId: string, rating: number, comment: string) => Promise<void>;
  addEvidence: (reportId: string, note: string, imageUrl?: string) => Promise<void>;
  markRead: (notificationId: string) => Promise<void>;
  savePreferences: (prefs: {
    displayName: string;
    notifyStatusUpdates: boolean;
    notifyNearbyAlerts: boolean;
  }) => Promise<void>;
}

const CivicContext = createContext<CivicContextValue | null>(null);

export function CivicProvider({ children }: { children: React.ReactNode }) {
  const [view, setView] = useState<AppView>('landing');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoRole, setDemoRole] = useState<UserRole>('authority');
  const [loadingData, setLoadingData] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  const [reports, setReports] = useState<CitizenReport[]>([]);
  const [incidents, setIncidents] = useState<CivicIncident[]>([]);
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [agentAnalyses, setAgentAnalyses] = useState<AgentAnalysisRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [evidenceList, setEvidenceList] = useState<ResolutionEvidence[]>([]);
  const [hotspots, setHotspots] = useState<GeographicHotspot[]>([]);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((nextView: AppView, incidentId?: string) => {
    if (incidentId) setSelectedIncidentId(incidentId);
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const activeRole: UserRole = isDemoMode ? demoRole : user?.role || 'citizen';

  // Check backend AI configuration health once
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => setGeminiConfigured(Boolean(data.geminiConfigured)))
      .catch(() => setGeminiConfigured(false));
    testConnection().catch(() => undefined);
  }, []);

  const loadLiveData = useCallback(async (profile: UserProfile) => {
    setLoadingData(true);
    try {
      const isAuthRole = profile.role === 'authority' || profile.role === 'administrator';
      const [pubInc, myOrAllReports, notifs] = await Promise.all([
        fetchPublicIncidents().catch(() => [] as CivicIncident[]),
        isAuthRole
          ? fetchAllReportsForAuthority().catch(() => [] as CitizenReport[])
          : fetchMyReports(profile.uid).catch(() => [] as CitizenReport[]),
        fetchNotifications(profile.uid).catch(() => [] as NotificationRecord[]),
      ]);

      setIncidents(pubInc);
      setReports(myOrAllReports);
      setNotifications(notifs);
      setHotspots([]);
      setEvidenceList([]);

      if (isAuthRole) {
        const [dups, wos, logs, analyses] = await Promise.all([
          fetchDuplicateGroups().catch(() => [] as DuplicateGroup[]),
          fetchWorkOrders().catch(() => [] as WorkOrder[]),
          fetchAuditLogs().catch(() => [] as AuditLog[]),
          fetchAgentAnalyses().catch(() => [] as AgentAnalysisRecord[]),
        ]);
        setDuplicateGroups(dups);
        setWorkOrders(wos);
        setAuditLogs(logs);
        setAgentAnalyses(analyses);
      } else {
        setDuplicateGroups([]);
        setWorkOrders([]);
        setAuditLogs([]);
        setAgentAnalyses([]);
      }
    } catch (err) {
      notify(formatFriendlyError(err), 'error');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  const hydrateDemoData = useCallback(() => {
    setReports(DEMO_REPORTS);
    setIncidents(DEMO_INCIDENTS);
    setDuplicateGroups(DEMO_DUPLICATE_GROUPS);
    setWorkOrders(DEMO_WORK_ORDERS);
    setAgentAnalyses(DEMO_AGENT_ANALYSES);
    setNotifications(DEMO_NOTIFICATIONS);
    setAuditLogs(DEMO_AUDIT_LOGS);
    setEvidenceList(DEMO_EVIDENCE);
    setHotspots(DEMO_HOTSPOTS);
  }, []);

  // Firebase auth observer
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await upsertUserProfile({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Citizen',
            emailVerified: fbUser.emailVerified,
          });
          setUser(profile);
          setIsDemoMode(false);
          await loadLiveData(profile);
        } catch (err) {
          notify(formatFriendlyError(err), 'error');
        }
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadLiveData, notify]);

  const refreshData = useCallback(async () => {
    if (isDemoMode) return;
    if (user) {
      await loadLiveData(user);
    }
  }, [isDemoMode, loadLiveData, user]);

  const enterDemoMode = useCallback(
    (role: UserRole) => {
      setDemoRole(role);
      setIsDemoMode(true);
      hydrateDemoData();
      notify(`Opened fictional demo workspace as ${role}. No real database records are mixed.`, 'info');
      navigate(role === 'citizen' ? 'citizen_dashboard' : 'authority_dashboard');
    },
    [hydrateDemoData, navigate, notify]
  );

  const switchDemoRole = useCallback(
    (role: UserRole) => {
      setDemoRole(role);
      notify(`Switched demo view to ${role}.`, 'info');
      navigate(role === 'citizen' ? 'citizen_dashboard' : 'authority_dashboard');
    },
    [navigate, notify]
  );

  const exitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    setReports([]);
    setIncidents([]);
    setDuplicateGroups([]);
    setWorkOrders([]);
    setAgentAnalyses([]);
    setNotifications([]);
    setAuditLogs([]);
    setEvidenceList([]);
    setHotspots([]);
    navigate('landing');
  }, [navigate]);

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await upsertUserProfile({
        uid: cred.user.uid,
        email: cred.user.email || '',
        displayName: cred.user.displayName || 'Citizen',
        emailVerified: cred.user.emailVerified,
      });
      setUser(profile);
      setIsDemoMode(false);
      await loadLiveData(profile);
      notify(`Signed in as ${profile.displayName} (${profile.role}).`, 'success');
      navigate(profile.role === 'citizen' ? 'citizen_dashboard' : 'authority_dashboard');
    } catch (err) {
      notify(formatFriendlyError(err), 'error');
      throw err;
    }
  }, [loadLiveData, navigate, notify]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const profile = await upsertUserProfile({
          uid: cred.user.uid,
          email: cred.user.email || email,
          displayName: cred.user.displayName || email.split('@')[0],
          emailVerified: cred.user.emailVerified,
        });
        setUser(profile);
        setIsDemoMode(false);
        await loadLiveData(profile);
        notify('Signed in successfully.', 'success');
        navigate(profile.role === 'citizen' ? 'citizen_dashboard' : 'authority_dashboard');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
        throw err;
      }
    },
    [loadLiveData, navigate, notify]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name.trim() });
        const profile = await upsertUserProfile({
          uid: cred.user.uid,
          email: cred.user.email || email,
          displayName: name.trim(),
          emailVerified: cred.user.emailVerified,
        });
        setUser(profile);
        setIsDemoMode(false);
        await loadLiveData(profile);
        notify('Account created with citizen role.', 'success');
        navigate('citizen_dashboard');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
        throw err;
      }
    },
    [loadLiveData, navigate, notify]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      try {
        await sendPasswordResetEmail(auth, email);
        notify('Password reset email dispatched if an account matches.', 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
        throw err;
      }
    },
    [notify]
  );

  const logout = useCallback(async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    try {
      await signOut(auth);
      setUser(null);
      setReports([]);
      setIncidents([]);
      setDuplicateGroups([]);
      setWorkOrders([]);
      setAuditLogs([]);
      setNotifications([]);
      notify('Signed out.', 'info');
      navigate('landing');
    } catch (err) {
      notify(formatFriendlyError(err), 'error');
    }
  }, [exitDemoMode, isDemoMode, navigate, notify]);

  const runAiForReport = useCallback(
    async (
      report: CitizenReport,
      imageBase64?: string,
      imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp'
    ): Promise<OrchestrationResult> => {
      const response = await fetch('/api/agents/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId: report.reportId,
          title: report.title,
          description: report.description,
          category: report.category,
          latitude: report.latitude,
          longitude: report.longitude,
          address: report.address,
          createdAt: report.createdAt,
          imageBase64,
          imageMimeType,
          existingReports: reports
            .filter((r) => r.reportId !== report.reportId)
            .slice(0, 40)
            .map((r) => ({
              reportId: r.reportId,
              title: r.title,
              description: r.description,
              category: r.category,
              latitude: r.latitude,
              longitude: r.longitude,
              createdAt: r.createdAt,
            })),
        }),
      });
      const data = (await response.json()) as OrchestrationResult;
      if (!response.ok) {
        throw new Error(data.error || 'AI orchestration failed.');
      }
      return data;
    },
    [reports]
  );

  const submitReport: CivicContextValue['submitReport'] = useCallback(
    async (params) => {
      const now = new Date().toISOString();

      if (isDemoMode) {
        const reportId = generateId('CF-DEMO');
        const draftReport: CitizenReport = {
          reportId,
          userId: 'demo-citizen-01',
          isAnonymous: params.isAnonymous,
          title: params.title,
          description: params.description,
          category: params.category,
          imageUrls: params.imageUrls,
          latitude: params.latitude,
          longitude: params.longitude,
          address: params.address,
          areaName: params.address.split(',').slice(-1)[0]?.trim() || 'Verdantia Demo',
          priority: 'unassigned',
          priorityScore: 0,
          status: 'submitted',
          aiStatus: 'pending',
          isDemo: true,
          createdAt: now,
          updatedAt: now,
          statusHistory: [{ status: 'submitted', note: 'Demo complaint logged', at: now, actor: 'Citizen (Demo)' }],
        };
        setReports((prev) => [draftReport, ...prev]);

        let orchestration: OrchestrationResult | null = null;
        try {
          orchestration = await runAiForReport(draftReport, params.imageBase64, params.imageMimeType);
          const aiOk = orchestration.mode === 'live_gemini';
          const updated: CitizenReport = {
            ...draftReport,
            status: 'human_review',
            aiStatus: aiOk ? 'completed' : 'manual_review',
            aiSummary: aiOk
              ? orchestration.overallSummary
              : orchestration.error || 'AI unconfigured — routed for human review.',
            priority: aiOk ? orchestration.recommendedPriority : 'unassigned',
            priorityScore: aiOk ? orchestration.priorityScore : 0,
            priorityBreakdown: aiOk ? orchestration.priorityBreakdown : undefined,
            confidenceScore: aiOk ? orchestration.confidenceScore : undefined,
            assignedDepartment: aiOk ? orchestration.recommendedDepartment : undefined,
            incidentId: aiOk ? generateId('INC-DEMO') : undefined,
            updatedAt: new Date().toISOString(),
            statusHistory: [
              ...(draftReport.statusHistory || []),
              {
                status: 'human_review',
                note: aiOk ? 'Live Gemini agents completed recommendation' : 'Routed to manual review',
                at: new Date().toISOString(),
                actor: aiOk ? 'AI Pipeline' : 'System',
              },
            ],
          };
          setReports((prev) => prev.map((r) => (r.reportId === reportId ? updated : r)));

          if (aiOk && updated.incidentId) {
            const newInc: CivicIncident = {
              incidentId: updated.incidentId,
              title: updated.title,
              summary: orchestration.overallSummary,
              category: orchestration.recommendedCategory,
              priority: orchestration.recommendedPriority,
              priorityScore: orchestration.priorityScore,
              priorityBreakdown: orchestration.priorityBreakdown,
              status: 'human_review',
              latitude: updated.latitude,
              longitude: updated.longitude,
              areaName: orchestration.geoInsight.areaLabel,
              address: updated.address,
              reportCount: 1,
              linkedReportIds: [reportId],
              imageUrls: updated.imageUrls,
              assignedDepartment: orchestration.recommendedDepartment,
              aiRecommendedDepartment: orchestration.recommendedDepartment,
              suggestedAction: orchestration.suggestedAction,
              isPublicSafe: true,
              isDemo: true,
              createdAt: now,
              updatedAt: now,
            };
            setIncidents((prev) => [newInc, ...prev]);
            setAgentAnalyses((prev) => [
              ...orchestration!.agents.map((a) => ({ ...a, isDemo: true })),
              ...prev,
            ]);
            if (orchestration.duplicateMatches.length > 0) {
              const top = orchestration.duplicateMatches[0];
              setDuplicateGroups((prev) => [
                {
                  groupId: generateId('DUP-DEMO'),
                  primaryReportId: top.reportId,
                  relatedReportIds: [reportId],
                  category: orchestration!.recommendedCategory,
                  similarityConfidence: top.similarity,
                  reason: top.reason,
                  status: 'pending',
                  isDemo: true,
                  createdAt: now,
                  updatedAt: now,
                },
                ...prev,
              ]);
            }
          }
          notify(`Demo report ${reportId} saved.`, 'success');
          return { report: updated, orchestration };
        } catch (err) {
          notify(`Report ${reportId} saved. AI processing failed and queued for manual review.`, 'info');
          setReports((prev) =>
            prev.map((r) =>
              r.reportId === reportId
                ? { ...r, aiStatus: 'failed', status: 'human_review', aiSummary: formatFriendlyError(err) }
                : r
            )
          );
          return { report: draftReport, orchestration: null };
        }
      }

      if (!user) {
        throw new Error('Sign in required to submit a live report.');
      }

      // Live Firestore submission (never discarded if AI fails)
      const created = await createCitizenReport({
        userId: user.uid,
        title: params.title,
        description: params.description,
        category: params.category,
        imageUrls: params.imageUrls,
        latitude: params.latitude,
        longitude: params.longitude,
        address: params.address,
        isAnonymous: params.isAnonymous,
        contactEmail: params.contactEmail,
        contactPhone: params.contactPhone,
      });

      let orchestration: OrchestrationResult | null = null;
      try {
        orchestration = await runAiForReport(created, params.imageBase64, params.imageMimeType);
        await persistOrchestrationOutput(created, orchestration);
        notify(`Report ${created.reportId} persisted to Firestore.`, 'success');
      } catch (err) {
        notify(`Report ${created.reportId} saved safely. AI step routed to human review: ${formatFriendlyError(err)}`, 'info');
      }

      await loadLiveData(user);
      return { report: created, orchestration };
    },
    [isDemoMode, loadLiveData, notify, runAiForReport, user]
  );

  const updateIncidentDecision: CivicContextValue['updateIncidentDecision'] = useCallback(
    async ({ incidentId, updates, note }) => {
      if (activeRole === 'citizen') {
        notify('Only authorized municipal staff can update incidents.', 'error');
        return;
      }
      const now = new Date().toISOString();
      if (isDemoMode) {
        setIncidents((prev) =>
          prev.map((i) => (i.incidentId === incidentId ? { ...i, ...updates, updatedAt: now } : i))
        );
        setReports((prev) =>
          prev.map((r) =>
            r.incidentId === incidentId
              ? {
                  ...r,
                  ...(updates.status ? { status: updates.status } : {}),
                  ...(updates.priority ? { priority: updates.priority } : {}),
                  ...(updates.priorityScore !== undefined ? { priorityScore: updates.priorityScore } : {}),
                  ...(updates.assignedDepartment ? { assignedDepartment: updates.assignedDepartment } : {}),
                  ...(updates.assignedTeam ? { assignedTeam: updates.assignedTeam } : {}),
                  updatedAt: now,
                  statusHistory: [
                    ...(r.statusHistory || []),
                    {
                      status: updates.status || r.status,
                      note,
                      at: now,
                      actor: `Authority (${activeRole})`,
                    },
                  ],
                }
              : r
          )
        );
        setAuditLogs((prev) => [
          {
            logId: generateId('AUD-DEMO'),
            actorUid: 'demo-authority',
            actorEmail: 'authority-demo@civicflow.example',
            actorRole: activeRole === 'administrator' ? 'administrator' : 'authority',
            action: 'UPDATE_INCIDENT',
            targetType: 'incident',
            targetId: incidentId,
            details: note,
            isDemo: true,
            createdAt: now,
          },
          ...prev,
        ]);
        notify(`Updated ${incidentId} and recorded audit log.`, 'success');
        return;
      }

      try {
        await authorityUpdateIncident({
          incidentId,
          updates,
          actorRole: activeRole === 'administrator' ? 'administrator' : 'authority',
          note,
        });
        if (user) await loadLiveData(user);
        notify(`Updated ${incidentId} in Firestore with audit entry.`, 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [activeRole, isDemoMode, loadLiveData, notify, user]
  );

  const createWorkOrder: CivicContextValue['createWorkOrder'] = useCallback(
    async (params) => {
      if (activeRole === 'citizen') {
        notify('Only authorized municipal staff can issue work orders.', 'error');
        return;
      }
      const now = new Date().toISOString();
      if (isDemoMode) {
        const wo: WorkOrder = {
          workOrderId: generateId('WO-DEMO'),
          incidentId: params.incidentId,
          departmentId: params.departmentId,
          teamId: params.teamId,
          title: params.title,
          instructions: params.instructions,
          urgency: params.urgency,
          status: 'dispatched',
          createdBy: 'demo-authority',
          isDemo: true,
          createdAt: now,
          updatedAt: now,
        };
        setWorkOrders((prev) => [wo, ...prev]);
        setAuditLogs((prev) => [
          {
            logId: generateId('AUD-DEMO'),
            actorUid: 'demo-authority',
            actorRole: activeRole === 'administrator' ? 'administrator' : 'authority',
            action: 'CREATE_WORK_ORDER',
            targetType: 'work_order',
            targetId: wo.workOrderId,
            details: `Issued for ${params.incidentId} (${params.departmentId}).`,
            isDemo: true,
            createdAt: now,
          },
          ...prev,
        ]);
        notify(`Work order ${wo.workOrderId} created (Demo).`, 'success');
        return;
      }

      try {
        await authorityCreateWorkOrder({
          ...params,
          actorRole: activeRole === 'administrator' ? 'administrator' : 'authority',
        });
        if (user) await loadLiveData(user);
        notify('Work order saved to Firestore.', 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [activeRole, isDemoMode, loadLiveData, notify, user]
  );

  const reviewDuplicateGroup = useCallback(
    async (groupId: string, decision: 'approved' | 'rejected') => {
      if (activeRole === 'citizen') {
        notify('Only authorized staff can approve or reject duplicate clusters.', 'error');
        return;
      }
      const now = new Date().toISOString();
      if (isDemoMode) {
        setDuplicateGroups((prev) =>
          prev.map((g) => (g.groupId === groupId ? { ...g, status: decision, reviewedBy: 'demo-authority', updatedAt: now } : g))
        );
        setAuditLogs((prev) => [
          {
            logId: generateId('AUD-DEMO'),
            actorUid: 'demo-authority',
            actorRole: activeRole === 'administrator' ? 'administrator' : 'authority',
            action: decision === 'approved' ? 'APPROVE_DUPLICATE_GROUP' : 'REJECT_DUPLICATE_GROUP',
            targetType: 'duplicate_group',
            targetId: groupId,
            details: `Marked ${decision}. Both original citizen reports remain preserved.`,
            isDemo: true,
            createdAt: now,
          },
          ...prev,
        ]);
        notify(`Duplicate group ${decision}. Original reports preserved.`, 'success');
        return;
      }
      try {
        await authorityReviewDuplicate({
          groupId,
          decision,
          actorRole: activeRole === 'administrator' ? 'administrator' : 'authority',
        });
        if (user) await loadLiveData(user);
        notify(`Duplicate group ${decision} in Firestore.`, 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [activeRole, isDemoMode, loadLiveData, notify, user]
  );

  const submitFeedback = useCallback(
    async (reportId: string, rating: number, comment: string) => {
      if (isDemoMode) {
        setReports((prev) =>
          prev.map((r) =>
            r.reportId === reportId
              ? { ...r, feedbackRating: rating, feedbackComment: comment, updatedAt: new Date().toISOString() }
              : r
          )
        );
        notify('Resolution feedback recorded (Demo).', 'success');
        return;
      }
      try {
        await submitCitizenFeedback(reportId, rating, comment);
        if (user) await loadLiveData(user);
        notify('Thank you — feedback saved.', 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [isDemoMode, loadLiveData, notify, user]
  );

  const addEvidence = useCallback(
    async (reportId: string, note: string, imageUrl?: string) => {
      if (isDemoMode) {
        setEvidenceList((prev) => [
          {
            evidenceId: generateId('EV-DEMO'),
            reportId,
            uploadedBy: 'demo-user',
            note,
            imageUrl,
            role: activeRole,
            isDemo: true,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        notify('Follow-up evidence attached (Demo).', 'success');
        return;
      }
      try {
        const ev = await addResolutionEvidence({ reportId, note, imageUrl, role: activeRole });
        setEvidenceList((prev) => [ev, ...prev]);
        notify('Follow-up evidence saved.', 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [activeRole, isDemoMode, notify]
  );

  const markRead = useCallback(
    async (notificationId: string) => {
      if (isDemoMode) {
        setNotifications((prev) =>
          prev.map((n) => (n.notificationId === notificationId ? { ...n, read: true } : n))
        );
        return;
      }
      try {
        await markNotificationRead(notificationId);
        setNotifications((prev) =>
          prev.map((n) => (n.notificationId === notificationId ? { ...n, read: true } : n))
        );
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [isDemoMode, notify]
  );

  const savePreferences = useCallback(
    async (prefs: {
      displayName: string;
      notifyStatusUpdates: boolean;
      notifyNearbyAlerts: boolean;
    }) => {
      if (isDemoMode) {
        notify('Demo preferences updated for this session.', 'success');
        return;
      }
      if (!user) return;
      try {
        await updateUserPreferences(user.uid, prefs);
        setUser((prev) => (prev ? { ...prev, ...prefs } : prev));
        notify('Profile preferences saved.', 'success');
      } catch (err) {
        notify(formatFriendlyError(err), 'error');
      }
    },
    [isDemoMode, notify, user]
  );

  return (
    <CivicContext.Provider
      value={{
        view,
        navigate,
        selectedIncidentId,
        setSelectedIncidentId,
        authReady,
        user,
        activeRole,
        isDemoMode,
        loadingData,
        geminiConfigured,
        reports,
        incidents,
        duplicateGroups,
        workOrders,
        agentAnalyses,
        notifications,
        auditLogs,
        evidenceList,
        hotspots,
        toasts,
        notify,
        dismissToast,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        logout,
        enterDemoMode,
        switchDemoRole,
        exitDemoMode,
        refreshData,
        submitReport,
        runAiForReport,
        updateIncidentDecision,
        createWorkOrder,
        reviewDuplicateGroup,
        submitFeedback,
        addEvidence,
        markRead,
        savePreferences,
      }}
    >
      {children}
    </CivicContext.Provider>
  );
}

export function useCivic() {
  const ctx = useContext(CivicContext);
  if (!ctx) {
    throw new Error('useCivic must be used inside CivicProvider.');
  }
  return ctx;
}
