export type IssueCategory =
  | 'road_damage'
  | 'garbage_overflow'
  | 'water_leakage'
  | 'broken_streetlights'
  | 'drainage_problems'
  | 'public_safety_hazards'
  | 'infrastructure_damage'
  | 'other';

export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical';

export type AgentName =
  | 'vision_agent'
  | 'classification_agent'
  | 'duplicate_agent'
  | 'geo_agent'
  | 'priority_agent'
  | 'action_planner_agent'
  | 'civic_intelligence_agent';

export type AgentStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface ExistingReportRef {
  reportId: string;
  title: string;
  description: string;
  category: string;
  latitude: number;
  longitude: number;
  createdAt: string;
}

export interface AgentRecord {
  analysisId: string;
  reportId: string;
  agentName: AgentName;
  status: AgentStatus;
  confidence: number;
  summary: string;
  output?: Record<string, unknown>;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrchestrateInput {
  reportId: string;
  title: string;
  description: string;
  category: IssueCategory;
  latitude: number;
  longitude: number;
  address: string;
  createdAt?: string;
  imageBase64?: string;
  imageMimeType?: string;
  existingReports: ExistingReportRef[];
}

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

export interface OrchestrationResponse {
  mode: 'live_gemini' | 'unconfigured';
  error?: string;
  overallSummary: string;
  recommendedCategory: IssueCategory;
  recommendedDepartment: string;
  recommendedPriority: PriorityLevel;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  confidenceScore: number;
  suggestedAction: string;
  workOrderDraft: {
    title: string;
    instructions: string;
    urgency: PriorityLevel;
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
  agents: AgentRecord[];
}
