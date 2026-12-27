import { callGeminiJson, getGeminiClient, GEMINI_MODEL } from '../geminiClient.ts';
import type {
  AgentRecord,
  ExistingReportRef,
  IssueCategory,
  OrchestrateInput,
  PriorityBreakdown,
  PriorityLevel,
} from './types.ts';

function makeAgentId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function wordOverlap(a: string, b: string): number {
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 3)
    );
  const sA = tok(a);
  const sB = tok(b);
  if (sA.size === 0 || sB.size === 0) return 0;
  let shared = 0;
  for (const w of sA) {
    if (sB.has(w)) shared++;
  }
  return shared / Math.min(sA.size, sB.size);
}

// 1. Vision Agent
export async function runVisionAgent(input: OrchestrateInput): Promise<{
  record: AgentRecord;
  detectedCategory?: IssueCategory;
  severityHint?: string;
  clarityScore: number;
}> {
  const now = new Date().toISOString();
  if (!input.imageBase64 || !input.imageMimeType) {
    return {
      clarityScore: 0.45,
      record: {
        analysisId: makeAgentId('AGV'),
        reportId: input.reportId,
        agentName: 'vision_agent',
        status: 'skipped',
        confidence: 0,
        summary: 'No photo attached. Vision analysis skipped; report routed to text classification.',
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  try {
    const result = await callGeminiJson<{
      visibleIssueDetected: boolean;
      detectedCategory: IssueCategory;
      visibleSeverity: string;
      evidenceClarity: number;
      observations: string;
    }>({
      systemInstruction:
        'You are the Vision Agent for CIVICFLOW AI. Inspect the citizen photo for visible municipal infrastructure damage. Be conservative and truthful: never declare official verification.',
      input: [
        {
          type: 'image',
          mime_type: input.imageMimeType,
          data: input.imageBase64,
        },
        {
          type: 'text',
          text: `Citizen title: ${input.title}\nDescription: ${input.description}\nAnalyze visible civic issue, severity, and photo clarity.`,
        },
      ],
      schema: {
        type: 'object',
        properties: {
          visibleIssueDetected: { type: 'boolean' },
          detectedCategory: {
            type: 'string',
            enum: [
              'road_damage',
              'garbage_overflow',
              'water_leakage',
              'broken_streetlights',
              'drainage_problems',
              'public_safety_hazards',
              'infrastructure_damage',
              'other',
            ],
          },
          visibleSeverity: { type: 'string', enum: ['low', 'moderate', 'high', 'critical', 'unclear'] },
          evidenceClarity: { type: 'number' },
          observations: { type: 'string' },
        },
        required: ['visibleIssueDetected', 'detectedCategory', 'visibleSeverity', 'evidenceClarity', 'observations'],
      },
    });

    const clarity = Math.max(0, Math.min(1, Number(result.evidenceClarity ?? 0.5)));
    return {
      detectedCategory: result.detectedCategory,
      severityHint: result.visibleSeverity,
      clarityScore: clarity,
      record: {
        analysisId: makeAgentId('AGV'),
        reportId: input.reportId,
        agentName: 'vision_agent',
        status: 'completed',
        confidence: clarity,
        summary: result.observations.slice(0, 950),
        output: result as unknown as Record<string, unknown>,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (err) {
    return {
      clarityScore: 0.4,
      record: {
        analysisId: makeAgentId('AGV'),
        reportId: input.reportId,
        agentName: 'vision_agent',
        status: 'failed',
        confidence: 0,
        summary: 'Vision inspection failed; proceeding with description-based analysis.',
        errorMessage: err instanceof Error ? err.message.slice(0, 350) : String(err).slice(0, 350),
        createdAt: now,
        updatedAt: now,
      },
    };
  }
}

// 2. Classification Agent
export async function runClassificationAgent(
  input: OrchestrateInput,
  visionHint?: string
): Promise<{
  record: AgentRecord;
  category: IssueCategory;
  missingDetails: string[];
  normalizedSummary: string;
}> {
  const now = new Date().toISOString();
  try {
    const result = await callGeminiJson<{
      category: IssueCategory;
      confidence: number;
      normalizedSummary: string;
      missingDetails: string[];
      keySignals: string[];
    }>({
      systemInstruction:
        'You are the Classification Agent for CIVICFLOW AI. Normalize citizen complaints into one civic category and concise operational summary. Flag any missing details.',
      input: `Title: ${input.title}\nSelected category: ${input.category}\nAddress: ${input.address}\nDescription: ${input.description}\nVision note: ${visionHint ?? 'None'}`,
      schema: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: [
              'road_damage',
              'garbage_overflow',
              'water_leakage',
              'broken_streetlights',
              'drainage_problems',
              'public_safety_hazards',
              'infrastructure_damage',
              'other',
            ],
          },
          confidence: { type: 'number' },
          normalizedSummary: { type: 'string' },
          missingDetails: { type: 'array', items: { type: 'string' } },
          keySignals: { type: 'array', items: { type: 'string' } },
        },
        required: ['category', 'confidence', 'normalizedSummary', 'missingDetails', 'keySignals'],
      },
    });
    const conf = Math.max(0, Math.min(1, Number(result.confidence ?? 0.75)));
    return {
      category: result.category,
      missingDetails: result.missingDetails || [],
      normalizedSummary: result.normalizedSummary,
      record: {
        analysisId: makeAgentId('AGC'),
        reportId: input.reportId,
        agentName: 'classification_agent',
        status: 'completed',
        confidence: conf,
        summary: result.normalizedSummary.slice(0, 950),
        output: result as unknown as Record<string, unknown>,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (err) {
    return {
      category: input.category,
      missingDetails: ['Automated classification unavailable'],
      normalizedSummary: input.title,
      record: {
        analysisId: makeAgentId('AGC'),
        reportId: input.reportId,
        agentName: 'classification_agent',
        status: 'failed',
        confidence: 0,
        summary: 'Classification agent encountered an error; retained citizen category.',
        errorMessage: err instanceof Error ? err.message.slice(0, 350) : String(err).slice(0, 350),
        createdAt: now,
        updatedAt: now,
      },
    };
  }
}

// 3. Duplicate Detection Agent
export async function runDuplicateAgent(
  input: OrchestrateInput,
  normalizedCategory: IssueCategory
): Promise<{
  record: AgentRecord;
  matches: { reportId: string; similarity: number; reason: string }[];
}> {
  const now = new Date().toISOString();
  const candidates: Array<ExistingReportRef & { distance: number; lexical: number }> = [];

  for (const existing of input.existingReports) {
    if (existing.reportId === input.reportId) continue;
    const distance = haversineMeters(
      input.latitude,
      input.longitude,
      existing.latitude,
      existing.longitude
    );
    const lexical = wordOverlap(
      `${input.title} ${input.description}`,
      `${existing.title} ${existing.description}`
    );
    const sameCategory = existing.category === normalizedCategory;
    if ((distance <= 450 && (sameCategory || lexical >= 0.25)) || (sameCategory && lexical >= 0.45)) {
      candidates.push({ ...existing, distance: Math.round(distance), lexical });
    }
  }

  if (candidates.length === 0) {
    return {
      matches: [],
      record: {
        analysisId: makeAgentId('AGD'),
        reportId: input.reportId,
        agentName: 'duplicate_agent',
        status: 'completed',
        confidence: 0.85,
        summary: 'No probable duplicate reports found within 450m and comparable description overlap.',
        createdAt: now,
        updatedAt: now,
      },
    };
  }

  const topCandidates = candidates.sort((a, b) => a.distance - b.distance).slice(0, 5);
  try {
    const result = await callGeminiJson<{
      matches: Array<{ reportId: string; similarity: number; reason: string }>;
      summary: string;
    }>({
      systemInstruction:
        'You are the Duplicate Detection Agent for CIVICFLOW AI. Identify which existing reports likely describe the exact same physical issue. Never recommend deleting any citizen report.',
      input: `New report: ${input.title} — ${input.description} (${normalizedCategory}) at (${input.latitude}, ${input.longitude})\nCandidates:\n${topCandidates
        .map(
          (c) =>
            `- ${c.reportId}: ${c.title} | ${c.category} | ${c.distance}m away | ${c.description.slice(0, 180)}`
        )
        .join('\n')}`,
      schema: {
        type: 'object',
        properties: {
          matches: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                reportId: { type: 'string' },
                similarity: { type: 'number' },
                reason: { type: 'string' },
              },
              required: ['reportId', 'similarity', 'reason'],
            },
          },
          summary: { type: 'string' },
        },
        required: ['matches', 'summary'],
      },
    });

    const filtered = (result.matches || []).filter((m) => m.similarity >= 0.55).slice(0, 5);
    return {
      matches: filtered,
      record: {
        analysisId: makeAgentId('AGD'),
        reportId: input.reportId,
        agentName: 'duplicate_agent',
        status: 'completed',
        confidence: filtered[0] ? Math.min(1, Math.max(0, filtered[0].similarity)) : 0.78,
        summary: result.summary.slice(0, 950),
        output: result as unknown as Record<string, unknown>,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (err) {
    return {
      matches: topCandidates
        .filter((c) => c.distance <= 150)
        .map((c) => ({
          reportId: c.reportId,
          similarity: Math.min(0.85, Math.max(0.55, 0.75 - c.distance / 1000 + c.lexical * 0.2)),
          reason: `Located ${c.distance}m away with matching ${c.category} category (proximity check).`,
        })),
      record: {
        analysisId: makeAgentId('AGD'),
        reportId: input.reportId,
        agentName: 'duplicate_agent',
        status: 'failed',
        confidence: 0,
        summary: 'Semantic duplicate verification failed; proximity candidates noted for human review.',
        errorMessage: err instanceof Error ? err.message.slice(0, 350) : String(err).slice(0, 350),
        createdAt: now,
        updatedAt: now,
      },
    };
  }
}

// 4. Geo Intelligence Agent
export async function runGeoAgent(
  input: OrchestrateInput,
  normalizedCategory: IssueCategory
): Promise<{
  record: AgentRecord;
  geoInsight: {
    clusterDetected: boolean;
    areaLabel: string;
    hotspotNote: string;
    nearbyCount: number;
  };
}> {
  const now = new Date().toISOString();
  const nearby = input.existingReports.filter(
    (r) =>
      r.reportId !== input.reportId &&
      haversineMeters(input.latitude, input.longitude, r.latitude, r.longitude) <= 800
  );
  const sameCatNearby = nearby.filter((r) => r.category === normalizedCategory);
  const clusterDetected = nearby.length >= 2 || sameCatNearby.length >= 1;
  const areaLabel = input.address.split(',').slice(-1)[0]?.trim() || 'Metro Corridor';
  const hotspotNote = clusterDetected
    ? `${nearby.length + 1} reports observed within 800m (${sameCatNearby.length} matching ${normalizedCategory.replace(/_/g, ' ')}).`
    : 'Isolated report within 800m radius based on current authorized records.';

  return {
    geoInsight: {
      clusterDetected,
      areaLabel: areaLabel.slice(0, 100),
      hotspotNote,
      nearbyCount: nearby.length,
    },
    record: {
      analysisId: makeAgentId('AGG'),
      reportId: input.reportId,
      agentName: 'geo_agent',
      status: 'completed',
      confidence: clusterDetected ? 0.88 : 0.76,
      summary: hotspotNote,
      output: { nearbyCount: nearby.length, sameCatNearby: sameCatNearby.length, areaLabel },
      createdAt: now,
      updatedAt: now,
    },
  };
}

// 5. Priority Intelligence Agent
export async function runPriorityAgent(params: {
  input: OrchestrateInput;
  category: IssueCategory;
  severityHint?: string;
  clarityScore: number;
  duplicateCount: number;
  nearbyCount: number;
}): Promise<{
  record: AgentRecord;
  priority: PriorityLevel;
  breakdown: PriorityBreakdown;
}> {
  const now = new Date().toISOString();
  const hoursOld = params.input.createdAt
    ? Math.max(0, (Date.now() - new Date(params.input.createdAt).getTime()) / 3600000)
    : 0;
  const timeUnresolved = Math.min(10, Math.round(hoursOld / 12));

  try {
    const res = await callGeminiJson<{
      safetyImpact: number;
      severity: number;
      affectedCitizens: number;
      infrastructureImportance: number;
      explanation: string;
    }>({
      systemInstruction:
        'You are the Priority Intelligence Agent for CIVICFLOW AI. Score civic issues transparently using these exact caps: safetyImpact (0-25), severity (0-25), affectedCitizens (0-20), infrastructureImportance (0-15). This is an AI recommendation, never official verification.',
      input: `Title: ${params.input.title}\nCategory: ${params.category}\nDescription: ${params.input.description}\nVision severity hint: ${params.severityHint ?? 'none'}\nDuplicate reports: ${params.duplicateCount}\nNearby reports within 800m: ${params.nearbyCount}`,
      schema: {
        type: 'object',
        properties: {
          safetyImpact: { type: 'number' },
          severity: { type: 'number' },
          affectedCitizens: { type: 'number' },
          infrastructureImportance: { type: 'number' },
          explanation: { type: 'string' },
        },
        required: ['safetyImpact', 'severity', 'affectedCitizens', 'infrastructureImportance', 'explanation'],
      },
    });

    const safetyImpact = Math.max(0, Math.min(25, Math.round(res.safetyImpact)));
    const severity = Math.max(0, Math.min(25, Math.round(res.severity)));
    const affectedCitizens = Math.max(0, Math.min(20, Math.round(res.affectedCitizens)));
    const infrastructureImportance = Math.max(0, Math.min(15, Math.round(res.infrastructureImportance)));
    const evidenceConfidence = Math.round(Math.max(0, Math.min(1, params.clarityScore)) * 5);
    const total = Math.min(
      100,
      safetyImpact + severity + affectedCitizens + infrastructureImportance + timeUnresolved + evidenceConfidence
    );
    const priority: PriorityLevel =
      total >= 80 ? 'critical' : total >= 65 ? 'high' : total >= 40 ? 'medium' : 'low';

    const breakdown: PriorityBreakdown = {
      safetyImpact,
      severity,
      affectedCitizens,
      infrastructureImportance,
      timeUnresolved,
      evidenceConfidence,
      total,
      explanation: res.explanation.slice(0, 400),
    };

    return {
      priority,
      breakdown,
      record: {
        analysisId: makeAgentId('AGP'),
        reportId: params.input.reportId,
        agentName: 'priority_agent',
        status: 'completed',
        confidence: Math.min(0.95, Math.max(0.55, 0.55 + params.clarityScore * 0.4)),
        summary: `Recommended score ${total}/100 (${priority}). ${breakdown.explanation}`,
        output: breakdown as unknown as Record<string, unknown>,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (err) {
    const breakdown: PriorityBreakdown = {
      safetyImpact: 12,
      severity: 12,
      affectedCitizens: 10,
      infrastructureImportance: 8,
      timeUnresolved,
      evidenceConfidence: Math.round(params.clarityScore * 5),
      total: 42 + timeUnresolved + Math.round(params.clarityScore * 5),
      explanation: 'Fallback baseline awaiting human review because scoring call failed.',
    };
    return {
      priority: 'medium',
      breakdown,
      record: {
        analysisId: makeAgentId('AGP'),
        reportId: params.input.reportId,
        agentName: 'priority_agent',
        status: 'failed',
        confidence: 0,
        summary: 'Priority scoring failed; assigned provisional medium score for human review.',
        errorMessage: err instanceof Error ? err.message.slice(0, 350) : String(err).slice(0, 350),
        createdAt: now,
        updatedAt: now,
      },
    };
  }
}

// 6. Action Planner Agent
export async function runActionPlannerAgent(params: {
  input: OrchestrateInput;
  category: IssueCategory;
  priority: PriorityLevel;
  geoNote: string;
}): Promise<{
  record: AgentRecord;
  recommendedDepartment: string;
  suggestedAction: string;
  workOrderDraft: { title: string; instructions: string; urgency: PriorityLevel };
}> {
  const now = new Date().toISOString();
  try {
    const res = await callGeminiJson<{
      recommendedDepartment: string;
      suggestedAction: string;
      workOrderTitle: string;
      workOrderInstructions: string;
      urgency: PriorityLevel;
    }>({
      systemInstruction:
        'You are the Action Planner Agent for CIVICFLOW AI. Recommend one municipal department from: Roads & Mobility, Water & Drainage, Sanitation Services, Electrical & Streetlighting, Public Safety & Hazards, Civic Infrastructure. Prepare a concise draft work order for human authority review. Never dispatch emergency services or authorize spending.',
      input: `Title: ${params.input.title}\nCategory: ${params.category}\nPriority recommendation: ${params.priority}\nAddress: ${params.input.address}\nGeo note: ${params.geoNote}\nDescription: ${params.input.description}`,
      schema: {
        type: 'object',
        properties: {
          recommendedDepartment: { type: 'string' },
          suggestedAction: { type: 'string' },
          workOrderTitle: { type: 'string' },
          workOrderInstructions: { type: 'string' },
          urgency: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
        },
        required: [
          'recommendedDepartment',
          'suggestedAction',
          'workOrderTitle',
          'workOrderInstructions',
          'urgency',
        ],
      },
    });
    return {
      recommendedDepartment: res.recommendedDepartment,
      suggestedAction: res.suggestedAction,
      workOrderDraft: {
        title: res.workOrderTitle,
        instructions: res.workOrderInstructions,
        urgency: res.urgency,
      },
      record: {
        analysisId: makeAgentId('AGA'),
        reportId: params.input.reportId,
        agentName: 'action_planner_agent',
        status: 'completed',
        confidence: 0.87,
        summary: `Recommended ${res.recommendedDepartment}: ${res.suggestedAction}`.slice(0, 950),
        output: res as unknown as Record<string, unknown>,
        createdAt: now,
        updatedAt: now,
      },
    };
  } catch (err) {
    const defaultDept: Record<IssueCategory, string> = {
      road_damage: 'Roads & Mobility',
      water_leakage: 'Water & Drainage',
      drainage_problems: 'Water & Drainage',
      garbage_overflow: 'Sanitation Services',
      broken_streetlights: 'Electrical & Streetlighting',
      public_safety_hazards: 'Public Safety & Hazards',
      infrastructure_damage: 'Civic Infrastructure',
      other: 'Civic Infrastructure',
    };
    return {
      recommendedDepartment: defaultDept[params.category],
      suggestedAction: 'Route to department supervisor for field inspection and human prioritization.',
      workOrderDraft: {
        title: `Inspect: ${params.input.title.slice(0, 120)}`,
        instructions: 'Perform on-site assessment and confirm required materials before repair.',
        urgency: params.priority,
      },
      record: {
        analysisId: makeAgentId('AGA'),
        reportId: params.input.reportId,
        agentName: 'action_planner_agent',
        status: 'failed',
        confidence: 0,
        summary: 'Action planner failed; defaulted department mapping for human review.',
        errorMessage: err instanceof Error ? err.message.slice(0, 350) : String(err).slice(0, 350),
        createdAt: now,
        updatedAt: now,
      },
    };
  }
}

// 7. Civic Intelligence Agent (conversational query strictly grounded in supplied DB records)
export async function runCivicIntelligenceAgent(params: {
  question: string;
  dataContextLabel: string;
  incidentsSummary: Array<{
    incidentId: string;
    title: string;
    category: string;
    priority: string;
    priorityScore: number;
    status: string;
    areaName: string;
    assignedDepartment: string;
    reportCount: number;
  }>;
}): Promise<{
  mode: 'live_gemini' | 'unconfigured';
  answer?: string;
  observedFacts?: string[];
  recommendedActions?: string[];
  error?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      mode: 'unconfigured',
      error:
        'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in environment secrets to enable live Civic Intelligence queries.',
    };
  }

  const contextJson = JSON.stringify(params.incidentsSummary.slice(0, 60));

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are the Civic Intelligence Agent for CIVICFLOW AI. Answer ONLY using the exact JSON records supplied in the prompt. Never invent statistics, partnerships, or incidents. Clearly distinguish observed database patterns from suggestions. Remember AI recommends; human authorities decide.',
      input: `Dataset context: ${params.dataContextLabel}\nAuthorized Incident Records:\n${contextJson}\n\nUser Question: ${params.question}`,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            observedFacts: { type: 'array', items: { type: 'string' } },
            recommendedActions: { type: 'array', items: { type: 'string' } },
          },
          required: ['answer', 'observedFacts', 'recommendedActions'],
        },
      },
    });
    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error('Model returned empty output.');
    }
    const parsed = JSON.parse(text) as {
      answer: string;
      observedFacts: string[];
      recommendedActions: string[];
    };
    return {
      mode: 'live_gemini',
      answer: parsed.answer,
      observedFacts: parsed.observedFacts || [],
      recommendedActions: parsed.recommendedActions || [],
    };
  } catch (err) {
    return {
      mode: 'live_gemini',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
