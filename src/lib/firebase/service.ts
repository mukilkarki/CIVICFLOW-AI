import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from './client';
import type {
  AgentAnalysisRecord,
  AuditLog,
  CitizenReport,
  CivicIncident,
  DuplicateGroup,
  IssueCategory,
  NotificationRecord,
  OrchestrationResult,
  PriorityLevel,
  ReportStatus,
  ResolutionEvidence,
  UserProfile,
  UserRole,
  WorkOrder,
} from '../../types/civic';

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function generateId(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${timePart}${randomPart}`;
}

export async function resolveUserRole(uid: string, email: string | null, emailVerified: boolean): Promise<UserRole> {
  if (emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL) {
    return 'administrator';
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) return 'administrator';
  } catch {
    // ignore if absent
  }
  try {
    const authSnap = await getDoc(doc(db, 'authorities', uid));
    if (authSnap.exists()) return 'authority';
  } catch {
    // ignore if absent
  }
  return 'citizen';
}

export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const refDoc = doc(db, 'users', params.uid);
  try {
    const existingSnap = await getDoc(refDoc);
    const derivedRole = await resolveUserRole(params.uid, params.email, params.emailVerified);
    if (existingSnap.exists()) {
      const data = existingSnap.data();
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        role: derivedRole === 'administrator' ? 'administrator' : (data.role as UserRole) || derivedRole,
        departmentId: data.departmentId,
        notifyStatusUpdates: Boolean(data.notifyStatusUpdates),
        notifyNearbyAlerts: Boolean(data.notifyNearbyAlerts),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    }

    const safeDisplay = (params.displayName || params.email.split('@')[0] || 'Citizen').slice(0, 120);
    const initialRole: UserRole =
      params.emailVerified && params.email === BOOTSTRAPPED_ADMIN_EMAIL ? 'administrator' : 'citizen';

    await setDoc(refDoc, {
      uid: params.uid,
      email: params.email.slice(0, 180),
      displayName: safeDisplay,
      role: initialRole,
      notifyStatusUpdates: true,
      notifyNearbyAlerts: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = new Date().toISOString();
    return {
      uid: params.uid,
      email: params.email,
      displayName: safeDisplay,
      role: initialRole,
      notifyStatusUpdates: true,
      notifyNearbyAlerts: true,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: { displayName: string; notifyStatusUpdates: boolean; notifyNearbyAlerts: boolean }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, 120) || 'Citizen',
      notifyStatusUpdates: updates.notifyStatusUpdates,
      notifyNearbyAlerts: updates.notifyNearbyAlerts,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadReportPhoto(reportId: string, file: File): Promise<string | null> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP photographs are supported.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Photograph must be 5 MB or smaller.');
  }
  try {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48);
    const storageRef = ref(storage, `evidence/${reportId}/${Date.now()}_${cleanName}`);
    await uploadBytes(storageRef, file, { contentType: file.type });
    const url = await getDownloadURL(storageRef);
    return url.slice(0, 2000);
  } catch (err) {
    console.warn('Storage upload unavailable, proceeding with report persistence:', err);
    return null;
  }
}

export async function createCitizenReport(params: {
  userId: string;
  title: string;
  description: string;
  category: IssueCategory;
  imageUrls: string[];
  latitude: number;
  longitude: number;
  address: string;
  isAnonymous: boolean;
  contactEmail?: string;
  contactPhone?: string;
}): Promise<CitizenReport> {
  const reportId = generateId('CF');
  const path = `citizen_reports/${reportId}`;
  const cleanUrls = params.imageUrls.filter((u) => /^https?:\/\//.test(u)).slice(0, 3);

  try {
    await setDoc(doc(db, 'citizen_reports', reportId), {
      reportId,
      userId: params.userId,
      isAnonymous: params.isAnonymous,
      title: params.title.trim().slice(0, 140),
      description: params.description.trim().slice(0, 2000),
      category: params.category,
      imageUrls: cleanUrls,
      latitude: params.latitude,
      longitude: params.longitude,
      address: params.address.trim().slice(0, 240),
      priority: 'unassigned',
      priorityScore: 0,
      status: 'submitted',
      aiStatus: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (params.contactEmail || params.contactPhone) {
      await setDoc(doc(db, 'citizen_reports', reportId, 'private', 'contact'), {
        userId: params.userId,
        contactEmail: (params.contactEmail || '').trim().slice(0, 180),
        contactPhone: (params.contactPhone || '').trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    }

    const now = new Date().toISOString();
    return {
      reportId,
      userId: params.userId,
      isAnonymous: params.isAnonymous,
      title: params.title.trim(),
      description: params.description.trim(),
      category: params.category,
      imageUrls: cleanUrls,
      latitude: params.latitude,
      longitude: params.longitude,
      address: params.address.trim(),
      priority: 'unassigned',
      priorityScore: 0,
      status: 'submitted',
      aiStatus: 'pending',
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function persistOrchestrationOutput(
  report: CitizenReport,
  result: OrchestrationResult
): Promise<void> {
  const reportRef = doc(db, 'citizen_reports', report.reportId);
  try {
    if (result.mode !== 'live_gemini') {
      await updateDoc(reportRef, {
        aiStatus: 'manual_review',
        status: 'human_review',
        aiSummary: (result.error || 'AI service unconfigured — routed for manual human review.').slice(0, 1200),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const incidentId = generateId('INC');
    await setDoc(doc(db, 'incidents', incidentId), {
      incidentId,
      title: report.title.slice(0, 160),
      summary: result.overallSummary.slice(0, 1200),
      category: result.recommendedCategory,
      priority: result.recommendedPriority,
      priorityScore: Math.min(100, Math.max(0, Math.round(result.priorityScore))),
      status: 'human_review',
      latitude: report.latitude,
      longitude: report.longitude,
      areaName: result.geoInsight.areaLabel.slice(0, 120),
      address: report.address.slice(0, 240),
      reportCount: 1,
      aiRecommendedDepartment: result.recommendedDepartment.slice(0, 100),
      suggestedAction: result.suggestedAction.slice(0, 600),
      isPublicSafe: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(reportRef, {
      aiStatus: 'completed',
      status: 'human_review',
      priority: result.recommendedPriority,
      priorityScore: Math.min(100, Math.max(0, Math.round(result.priorityScore))),
      confidenceScore: Math.min(1, Math.max(0, result.confidenceScore)),
      aiSummary: result.overallSummary.slice(0, 1200),
      incidentId,
      assignedDepartment: result.recommendedDepartment.slice(0, 100),
      updatedAt: serverTimestamp(),
    });

    for (const agent of result.agents) {
      const analysisId = generateId('AG');
      await setDoc(doc(db, 'agent_analyses', analysisId), {
        analysisId,
        reportId: report.reportId,
        agentName: agent.agentName,
        status: agent.status,
        confidence: Math.min(1, Math.max(0, agent.confidence)),
        summary: agent.summary.slice(0, 1000),
        errorMessage: (agent.errorMessage || '').slice(0, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (result.duplicateMatches.length > 0) {
      const groupId = generateId('DUP');
      const top = result.duplicateMatches[0];
      await setDoc(doc(db, 'duplicate_groups', groupId), {
        groupId,
        primaryReportId: top.reportId,
        relatedReportIds: [report.reportId],
        category: result.recommendedCategory,
        similarityConfidence: Math.min(1, Math.max(0, top.similarity)),
        reason: top.reason.slice(0, 600),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const notificationId = generateId('NOT');
    await setDoc(doc(db, 'notifications', notificationId), {
      notificationId,
      userId: report.userId,
      title: `Analysis complete for ${report.reportId}`,
      message: `Recommended priority: ${result.recommendedPriority}. Routed to human authority review.`,
      reportId: report.reportId,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `citizen_reports/${report.reportId}`);
  }
}

export async function fetchMyReports(uid: string): Promise<CitizenReport[]> {
  try {
    const q = query(
      collection(db, 'citizen_reports'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReport(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'citizen_reports');
  }
}

export async function fetchAllReportsForAuthority(): Promise<CitizenReport[]> {
  try {
    const q = query(collection(db, 'citizen_reports'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReport(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'citizen_reports');
  }
}

export async function fetchPublicIncidents(): Promise<CivicIncident[]> {
  try {
    const q = query(
      collection(db, 'incidents'),
      where('isPublicSafe', '==', true),
      orderBy('priorityScore', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        incidentId: data.incidentId,
        title: data.title,
        summary: data.summary || '',
        category: (data.category as IssueCategory) || 'other',
        priority: (data.priority as Exclude<PriorityLevel, 'unassigned'>) || 'medium',
        priorityScore: Number(data.priorityScore ?? 0),
        status: (data.status as ReportStatus) || 'human_review',
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        areaName: data.areaName || 'Metro Zone',
        address: data.address || '',
        reportCount: Number(data.reportCount ?? 1),
        assignedDepartment: data.assignedDepartment,
        assignedTeam: data.assignedTeam,
        aiRecommendedDepartment: data.aiRecommendedDepartment,
        suggestedAction: data.suggestedAction,
        isPublicSafe: Boolean(data.isPublicSafe),
        isDemo: false,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'incidents');
  }
}

export async function fetchDuplicateGroups(): Promise<DuplicateGroup[]> {
  try {
    const q = query(collection(db, 'duplicate_groups'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        groupId: data.groupId,
        primaryReportId: data.primaryReportId,
        relatedReportIds: Array.isArray(data.relatedReportIds) ? data.relatedReportIds : [],
        category: (data.category as IssueCategory) || 'other',
        similarityConfidence: Number(data.similarityConfidence ?? 0),
        reason: data.reason || '',
        status: data.status || 'pending',
        reviewedBy: data.reviewedBy,
        isDemo: false,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'duplicate_groups');
  }
}

export async function fetchWorkOrders(): Promise<WorkOrder[]> {
  try {
    const q = query(collection(db, 'work_orders'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        workOrderId: data.workOrderId,
        incidentId: data.incidentId,
        departmentId: data.departmentId,
        teamId: data.teamId,
        title: data.title,
        instructions: data.instructions || '',
        urgency: data.urgency,
        status: data.status,
        createdBy: data.createdBy,
        isDemo: false,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'work_orders');
  }
}

export async function fetchNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        notificationId: data.notificationId,
        userId: data.userId,
        title: data.title,
        message: data.message,
        reportId: data.reportId,
        read: Boolean(data.read),
        isDemo: false,
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'audit_logs'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        logId: data.logId,
        actorUid: data.actorUid,
        actorEmail: data.actorEmail,
        actorRole: data.actorRole,
        action: data.action,
        targetType: data.targetType,
        targetId: data.targetId,
        details: data.details,
        isDemo: false,
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

export async function fetchAgentAnalyses(): Promise<AgentAnalysisRecord[]> {
  try {
    const q = query(collection(db, 'agent_analyses'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        analysisId: data.analysisId,
        reportId: data.reportId,
        agentName: data.agentName,
        status: data.status,
        confidence: Number(data.confidence ?? 0),
        summary: data.summary || '',
        errorMessage: data.errorMessage,
        isDemo: false,
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'agent_analyses');
  }
}

export async function writeAuditLog(params: {
  actorRole: 'authority' | 'administrator';
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const logId = generateId('AUD');
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: uid,
      actorEmail: (auth.currentUser?.email || '').slice(0, 180),
      actorRole: params.actorRole,
      action: params.action.slice(0, 100),
      targetType: params.targetType.slice(0, 60),
      targetId: params.targetId.slice(0, 80),
      details: params.details.slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `audit_logs/${logId}`);
  }
}

export async function authorityUpdateIncident(params: {
  incidentId: string;
  updates: Partial<{
    status: ReportStatus;
    priority: Exclude<PriorityLevel, 'unassigned'>;
    priorityScore: number;
    assignedDepartment: string;
    assignedTeam: string;
  }>;
  actorRole: 'authority' | 'administrator';
  note: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'incidents', params.incidentId), {
      ...params.updates,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: params.actorRole,
      action: 'UPDATE_INCIDENT',
      targetType: 'incident',
      targetId: params.incidentId,
      details: params.note,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `incidents/${params.incidentId}`);
  }
}

export async function authorityCreateWorkOrder(params: {
  incidentId: string;
  departmentId: string;
  teamId?: string;
  title: string;
  instructions: string;
  urgency: Exclude<PriorityLevel, 'unassigned'>;
  actorRole: 'authority' | 'administrator';
}): Promise<WorkOrder> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required to create work orders.');
  const workOrderId = generateId('WO');
  try {
    await setDoc(doc(db, 'work_orders', workOrderId), {
      workOrderId,
      incidentId: params.incidentId,
      departmentId: params.departmentId.slice(0, 80),
      teamId: (params.teamId || '').slice(0, 80),
      title: params.title.slice(0, 160),
      instructions: params.instructions.slice(0, 1500),
      urgency: params.urgency,
      status: 'dispatched',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: params.actorRole,
      action: 'CREATE_WORK_ORDER',
      targetType: 'work_order',
      targetId: workOrderId,
      details: `Issued for ${params.incidentId} (${params.departmentId}).`,
    });
    const now = new Date().toISOString();
    return {
      workOrderId,
      incidentId: params.incidentId,
      departmentId: params.departmentId,
      teamId: params.teamId,
      title: params.title,
      instructions: params.instructions,
      urgency: params.urgency,
      status: 'dispatched',
      createdBy: uid,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `work_orders/${workOrderId}`);
  }
}

export async function authorityReviewDuplicate(params: {
  groupId: string;
  decision: 'approved' | 'rejected';
  actorRole: 'authority' | 'administrator';
}): Promise<void> {
  const uid = auth.currentUser?.uid || '';
  try {
    await updateDoc(doc(db, 'duplicate_groups', params.groupId), {
      status: params.decision,
      reviewedBy: uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorRole: params.actorRole,
      action: params.decision === 'approved' ? 'APPROVE_DUPLICATE_GROUP' : 'REJECT_DUPLICATE_GROUP',
      targetType: 'duplicate_group',
      targetId: params.groupId,
      details: `Duplicate cluster marked ${params.decision}. Original citizen reports preserved.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `duplicate_groups/${params.groupId}`);
  }
}

export async function submitCitizenFeedback(
  reportId: string,
  rating: number,
  comment: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'citizen_reports', reportId), {
      feedbackRating: Math.min(5, Math.max(1, Math.round(rating))),
      feedbackComment: comment.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `citizen_reports/${reportId}`);
  }
}

export async function addResolutionEvidence(params: {
  reportId: string;
  note: string;
  imageUrl?: string;
  role: UserRole;
}): Promise<ResolutionEvidence> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const evidenceId = generateId('EV');
  try {
    await setDoc(doc(db, 'resolution_evidence', evidenceId), {
      evidenceId,
      reportId: params.reportId,
      uploadedBy: uid,
      note: params.note.trim().slice(0, 600),
      imageUrl: params.imageUrl ? params.imageUrl.slice(0, 2000) : '',
      role: params.role,
      createdAt: serverTimestamp(),
    });
    return {
      evidenceId,
      reportId: params.reportId,
      uploadedBy: uid,
      note: params.note.trim(),
      imageUrl: params.imageUrl,
      role: params.role,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `resolution_evidence/${evidenceId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

function mapReport(data: Record<string, unknown>): CitizenReport {
  return {
    reportId: String(data.reportId || ''),
    userId: String(data.userId || ''),
    isAnonymous: Boolean(data.isAnonymous),
    title: String(data.title || ''),
    description: String(data.description || ''),
    category: (data.category as IssueCategory) || 'other',
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls.map(String) : [],
    latitude: Number(data.latitude ?? 0),
    longitude: Number(data.longitude ?? 0),
    address: String(data.address || ''),
    priority: (data.priority as PriorityLevel) || 'unassigned',
    priorityScore: Number(data.priorityScore ?? 0),
    status: (data.status as ReportStatus) || 'submitted',
    aiStatus: (data.aiStatus as CitizenReport['aiStatus']) || 'pending',
    aiSummary: data.aiSummary ? String(data.aiSummary) : undefined,
    confidenceScore: data.confidenceScore !== undefined ? Number(data.confidenceScore) : undefined,
    incidentId: data.incidentId ? String(data.incidentId) : undefined,
    assignedDepartment: data.assignedDepartment ? String(data.assignedDepartment) : undefined,
    feedbackRating: data.feedbackRating !== undefined ? Number(data.feedbackRating) : undefined,
    feedbackComment: data.feedbackComment ? String(data.feedbackComment) : undefined,
    isDemo: false,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}
