export type UserRole = 'citizen' | 'authority' | 'administrator';

export type IssueCategory =
  | 'road_damage'
  | 'garbage_overflow'
  | 'water_leakage'
  | 'broken_streetlights'
  | 'drainage_problems'
  | 'public_safety_hazards'
  | 'infrastructure_damage'
  | 'other';

export type PriorityLevel = 'unassigned' | 'low' | 'medium' | 'high' | 'critical';

export type ReportStatus =
  | 'submitted'
  | 'ai_processing'
  | 'human_review'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'rejected';

export type AgentName =
  | 'vision_agent'
  | 'classification_agent'
  | 'duplicate_agent'
  | 'geo_agent'
  | 'priority_agent'
  | 'action_planner_agent'
  | 'civic_intelligence_agent';

export type AgentStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface PriorityBreakdown {
  safetyImpact: number;
  severity: number;
  affectedCitizens: number;
  infrastructureImportance: number;
  timeUnresolved: number;
  evidenceConfidence: number;
  total: number;
  explanation: string;
}

export interface AgentAnalysisRecord {
  analysisId: string;
  reportId: string;
  agentName: AgentName;
  status: AgentStatus;
  confidence: number;
  summary: string;
  output?: Record<string, unknown>;
  errorMessage?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CitizenReport {
  reportId: string;
  userId: string;
  isAnonymous: boolean;
  title: string;
  description: string;
  category: IssueCategory;
  imageUrls: string[];
  latitude: number;
  longitude: number;
  address: string;
  areaName?: string;
  priority: PriorityLevel;
  priorityScore: number;
  priorityBreakdown?: PriorityBreakdown;
  status: ReportStatus;
  aiStatus: 'pending' | 'completed' | 'failed' | 'manual_review';
  aiSummary?: string;
  confidenceScore?: number;
  incidentId?: string;
  assignedDepartment?: string;
  assignedTeam?: string;
  feedbackRating?: number;
  feedbackComment?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  statusHistory?: { status: ReportStatus; note: string; at: string; actor: string }[];
}

export interface CivicIncident {
  incidentId: string;
  title: string;
  summary: string;
  category: IssueCategory;
  priority: Exclude<PriorityLevel, 'unassigned'>;
  priorityScore: number;
  priorityBreakdown?: PriorityBreakdown;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  areaName: string;
  address: string;
  reportCount: number;
  linkedReportIds?: string[];
  imageUrls?: string[];
  assignedDepartment?: string;
  assignedTeam?: string;
  aiRecommendedDepartment?: string;
  suggestedAction?: string;
  isPublicSafe: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateGroup {
  groupId: string;
  primaryReportId: string;
  relatedReportIds: string[];
  category: IssueCategory;
  similarityConfidence: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkOrder {
  workOrderId: string;
  incidentId: string;
  departmentId: string;
  teamId?: string;
  title: string;
  instructions: string;
  urgency: Exclude<PriorityLevel, 'unassigned'>;
  status: 'open' | 'dispatched' | 'in_progress' | 'completed' | 'cancelled';
  createdBy: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  reportId?: string;
  read: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface AuditLog {
  logId: string;
  actorUid: string;
  actorEmail?: string;
  actorRole: 'authority' | 'administrator';
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface ResolutionEvidence {
  evidenceId: string;
  reportId: string;
  uploadedBy: string;
  note: string;
  imageUrl?: string;
  role: UserRole;
  isDemo?: boolean;
  createdAt: string;
}

export interface Department {
  departmentId: string;
  name: string;
  code: string;
  active: boolean;
}

export interface MaintenanceTeam {
  teamId: string;
  name: string;
  departmentId: string;
  active: boolean;
}

export interface GeographicHotspot {
  hotspotId: string;
  areaName: string;
  category: IssueCategory;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  incidentCount: number;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  departmentId?: string;
  notifyStatusUpdates: boolean;
  notifyNearbyAlerts: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrchestrationResult {
  mode: 'live_gemini' | 'unconfigured';
  error?: string;
  overallSummary: string;
  recommendedCategory: IssueCategory;
  recommendedDepartment: string;
  recommendedPriority: Exclude<PriorityLevel, 'unassigned'>;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  confidenceScore: number;
  suggestedAction: string;
  workOrderDraft: {
    title: string;
    instructions: string;
    urgency: Exclude<PriorityLevel, 'unassigned'>;
  };
  duplicateMatches: {
    reportId: string;
    similarity: number;
    reason: string;
  }[];
  geoInsight: {
    clusterDetected: boolean;
    areaLabel: string;
    hotspotNote: string;
    nearbyCount: number;
  };
  agents: AgentAnalysisRecord[];
}

export const CATEGORY_LABELS: Record<IssueCategory, string> = {
  road_damage: 'Road Damage',
  garbage_overflow: 'Garbage Overflow',
  water_leakage: 'Water Leakage',
  broken_streetlights: 'Broken Streetlights',
  drainage_problems: 'Drainage Problems',
  public_safety_hazards: 'Public Safety Hazards',
  infrastructure_damage: 'Infrastructure Damage',
  other: 'Other',
};

export const STATUS_LABELS: Record<ReportStatus, string> = {
  submitted: 'Submitted',
  ai_processing: 'AI Processing',
  human_review: 'Human Review',
  assigned: 'Assigned',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
};

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  unassigned: 'Pending Review',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const AGENT_METADATA: Record<AgentName, { title: string; role: string; stage: string }> = {
  vision_agent: {
    title: 'Vision Agent',
    role: 'Inspects uploaded photographs for visible infrastructure defects, severity cues, and evidence clarity.',
    stage: 'Stage 1',
  },
  classification_agent: {
    title: 'Classification Agent',
    role: 'Normalizes citizen descriptions, assigns issue taxonomy, and flags missing field details.',
    stage: 'Stage 2',
  },
  duplicate_agent: {
    title: 'Duplicate Detection Agent',
    role: 'Compares text, category, proximity, and timing against existing reports while preserving all originals.',
    stage: 'Stage 3',
  },
  geo_agent: {
    title: 'Geo Intelligence Agent',
    role: 'Evaluates coordinate clusters, recurring neighborhood issues, and infrastructure hotspots.',
    stage: 'Stage 4',
  },
  priority_agent: {
    title: 'Priority Intelligence Agent',
    role: 'Applies a transparent weighted scoring model across safety, severity, impact, age, and evidence.',
    stage: 'Stage 5',
  },
  action_planner_agent: {
    title: 'Action Planner Agent',
    role: 'Recommends the responsible municipal department, urgency tier, and draft maintenance work order.',
    stage: 'Stage 6',
  },
  civic_intelligence_agent: {
    title: 'Civic Intelligence Agent',
    role: 'Answers operational queries and prepares summaries strictly from authorized database records.',
    stage: 'Stage 7',
  },
};

export const MUNICIPAL_DEPARTMENTS: Department[] = [
  { departmentId: 'roads', name: 'Roads & Mobility', code: 'RMD', active: true },
  { departmentId: 'water', name: 'Water & Drainage', code: 'WDD', active: true },
  { departmentId: 'sanitation', name: 'Sanitation Services', code: 'SAN', active: true },
  { departmentId: 'electrical', name: 'Electrical & Streetlighting', code: 'ELS', active: true },
  { departmentId: 'safety', name: 'Public Safety & Hazards', code: 'PSH', active: true },
  { departmentId: 'infrastructure', name: 'Civic Infrastructure', code: 'INF', active: true },
];

export const MAINTENANCE_TEAMS: MaintenanceTeam[] = [
  { teamId: 'road-rapid-1', name: 'Asphalt Rapid Patch Unit A', departmentId: 'roads', active: true },
  { teamId: 'road-survey-2', name: 'Corridor Resurfacing Team B', departmentId: 'roads', active: true },
  { teamId: 'water-response-1', name: 'Mainline Leak Response Team', departmentId: 'water', active: true },
  { teamId: 'drain-crew-2', name: 'Stormwater Clearance Crew', departmentId: 'water', active: true },
  { teamId: 'san-route-1', name: 'Zone Sanitation Fleet A', departmentId: 'sanitation', active: true },
  { teamId: 'elec-night-1', name: 'Night Lighting Repair Unit', departmentId: 'electrical', active: true },
  { teamId: 'safety-ops-1', name: 'Hazard Mitigation Unit', departmentId: 'safety', active: true },
  { teamId: 'infra-struct-1', name: 'Structural Maintenance Team', departmentId: 'infrastructure', active: true },
];
