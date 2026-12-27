import { isGeminiConfigured } from '../geminiClient.ts';
import {
  runActionPlannerAgent,
  runClassificationAgent,
  runDuplicateAgent,
  runGeoAgent,
  runPriorityAgent,
  runVisionAgent,
} from './specializedAgents.ts';
import type { OrchestrateInput, OrchestrationResponse } from './types.ts';

export async function orchestrateCivicReport(
  input: OrchestrateInput
): Promise<OrchestrationResponse> {
  if (!isGeminiConfigured()) {
    return {
      mode: 'unconfigured',
      error:
        'GEMINI_API_KEY is not configured on the server. Report was saved safely and queued for manual human review.',
      overallSummary: 'AI orchestration skipped: missing server GEMINI_API_KEY.',
      recommendedCategory: input.category,
      recommendedDepartment: 'Civic Infrastructure',
      recommendedPriority: 'medium',
      priorityScore: 0,
      priorityBreakdown: {
        safetyImpact: 0,
        severity: 0,
        affectedCitizens: 0,
        infrastructureImportance: 0,
        timeUnresolved: 0,
        evidenceConfidence: 0,
        total: 0,
        explanation: 'Awaiting Gemini API configuration or human review.',
      },
      confidenceScore: 0,
      suggestedAction: 'Review manually in the Authority Dashboard.',
      workOrderDraft: {
        title: input.title,
        instructions: 'Manual inspection required.',
        urgency: 'medium',
      },
      duplicateMatches: [],
      geoInsight: {
        clusterDetected: false,
        areaLabel: input.address.slice(0, 80),
        hotspotNote: 'AI orchestration pending server configuration.',
        nearbyCount: 0,
      },
      agents: [],
    };
  }

  // Stage 1: Vision Agent
  const vision = await runVisionAgent(input);

  // Stage 2: Classification Agent
  const classification = await runClassificationAgent(
    input,
    vision.record.status === 'completed' ? vision.record.summary : undefined
  );

  const resolvedCategory = classification.category || vision.detectedCategory || input.category;

  // Stage 3 & 4 in parallel: Duplicate Detection + Geo Intelligence
  const [duplicate, geo] = await Promise.all([
    runDuplicateAgent(input, resolvedCategory),
    runGeoAgent(input, resolvedCategory),
  ]);

  // Stage 5: Priority Intelligence
  const priority = await runPriorityAgent({
    input,
    category: resolvedCategory,
    severityHint: vision.severityHint,
    clarityScore: vision.clarityScore,
    duplicateCount: duplicate.matches.length,
    nearbyCount: geo.geoInsight.nearbyCount,
  });

  // Stage 6: Action Planner
  const action = await runActionPlannerAgent({
    input,
    category: resolvedCategory,
    priority: priority.priority,
    geoNote: geo.geoInsight.hotspotNote,
  });

  const agents = [
    vision.record,
    classification.record,
    duplicate.record,
    geo.record,
    priority.record,
    action.record,
  ];

  const completed = agents.filter((a) => a.status === 'completed');
  const avgConfidence =
    completed.length > 0
      ? completed.reduce((acc, a) => acc + a.confidence, 0) / completed.length
      : 0;

  const overallSummary = [
    classification.normalizedSummary,
    duplicate.matches.length > 0
      ? `Possible duplicate with ${duplicate.matches[0].reportId} (${Math.round(duplicate.matches[0].similarity * 100)}%).`
      : null,
    geo.geoInsight.clusterDetected ? geo.geoInsight.hotspotNote : null,
  ]
    .filter(Boolean)
    .join(' ');

  return {
    mode: 'live_gemini',
    overallSummary: overallSummary.slice(0, 1150),
    recommendedCategory: resolvedCategory,
    recommendedDepartment: action.recommendedDepartment,
    recommendedPriority: priority.priority,
    priorityScore: priority.breakdown.total,
    priorityBreakdown: priority.breakdown,
    confidenceScore: Number(avgConfidence.toFixed(2)),
    suggestedAction: action.suggestedAction,
    workOrderDraft: action.workOrderDraft,
    duplicateMatches: duplicate.matches,
    geoInsight: geo.geoInsight,
    agents,
  };
}
