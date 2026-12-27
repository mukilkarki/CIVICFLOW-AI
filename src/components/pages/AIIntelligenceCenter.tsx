import React, { useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { useCivic } from '../../context/CivicContext';
import { AGENT_METADATA, type AgentName } from '../../types/civic';
import { formatShortDate, MetaLine } from '../ui/CivicPrimitives';

const AGENT_ORDER: AgentName[] = [
  'vision_agent',
  'classification_agent',
  'duplicate_agent',
  'geo_agent',
  'priority_agent',
  'action_planner_agent',
  'civic_intelligence_agent',
];

const SUGGESTED_QUERIES = [
  'Which area has the most road damage?',
  'What are the critical unresolved incidents?',
  'Which department has the highest pending workload?',
  'Identify recurring water leakage complaints.',
  'Generate today\'s civic intelligence summary.',
  'Recommend actions for the most urgent incidents.',
];

interface AssistantAnswer {
  question: string;
  answer?: string;
  observedFacts?: string[];
  recommendedActions?: string[];
  error?: string;
  mode?: string;
}

export function AIIntelligenceCenter() {
  const {
    agentAnalyses,
    incidents,
    reports,
    runAiForReport,
    geminiConfigured,
    isDemoMode,
    notify,
  } = useCivic();

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [retryingAgent, setRetryingAgent] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AssistantAnswer[]>([]);

  const handleAsk = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setAsking(true);
    setQuestion('');

    try {
      const resp = await fetch('/api/agents/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          dataContextLabel: isDemoMode
            ? 'DEMO DATA — Fictional Verdantia Metro District'
            : 'Authorized Firestore Incidents',
          incidentsSummary: incidents.slice(0, 60).map((i) => ({
            incidentId: i.incidentId,
            title: i.title,
            category: i.category,
            priority: i.priority,
            priorityScore: i.priorityScore,
            status: i.status,
            areaName: i.areaName,
            assignedDepartment: i.assignedDepartment || i.aiRecommendedDepartment || 'Unassigned',
            reportCount: i.reportCount,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAnswers((prev) => [
          {
            question: trimmed,
            error: data.error || 'Assistant service unavailable.',
            mode: data.mode,
          },
          ...prev,
        ]);
      } else {
        setAnswers((prev) => [
          {
            question: trimmed,
            answer: data.answer,
            observedFacts: data.observedFacts,
            recommendedActions: data.recommendedActions,
          },
          ...prev,
        ]);
      }
    } catch (err) {
      setAnswers((prev) => [
        {
          question: trimmed,
          error: err instanceof Error ? err.message : 'Network error calling assistant.',
        },
        ...prev,
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleRetryLatest = async (agentName: AgentName) => {
    const targetReport = reports[0];
    if (!targetReport) {
      notify('No reports available to re-run orchestration.', 'info');
      return;
    }
    setRetryingAgent(agentName);
    try {
      const res = await runAiForReport(targetReport);
      if (res.mode === 'live_gemini') {
        notify(`Re-ran orchestration pipeline on ${targetReport.reportId}.`, 'success');
      } else {
        notify(res.error || 'Gemini API key is not configured on the server.', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Retry failed.', 'error');
    } finally {
      setRetryingAgent(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-white">AI Intelligence Center</h2>
          <p className="text-sm text-slate-400">
            Monitor all seven collaborative agents and query authorized civic records using Gemini.
          </p>
        </div>
        <div className="text-xs text-slate-400">
          Server AI Status:{' '}
          <span className={geminiConfigured ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
            {geminiConfigured === null
              ? 'Checking...'
              : geminiConfigured
              ? 'Gemini Configured'
              : 'Configuration Required (GEMINI_API_KEY)'}
          </span>
        </div>
      </div>

      {/* Seven Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {AGENT_ORDER.map((name) => {
          const meta = AGENT_METADATA[name];
          const latest = agentAnalyses.find((a) => a.agentName === name);
          const statusColor =
            latest?.status === 'completed'
              ? 'text-emerald-400'
              : latest?.status === 'failed'
              ? 'text-red-400'
              : latest?.status === 'running'
              ? 'text-cyan-400'
              : 'text-slate-400';

          return (
            <div
              key={name}
              className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <MetaLine items={[meta.stage, latest ? latest.status : 'idle']} />
                  <h3 className="text-sm font-semibold text-white">{meta.title}</h3>
                </div>
                <button
                  type="button"
                  disabled={retryingAgent === name}
                  onClick={() => handleRetryLatest(name)}
                  aria-label={`Retry ${meta.title}`}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-[#16223B] rounded-lg transition-colors shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingAgent === name ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">{meta.role}</p>

              <div className="pt-3 border-t border-[#1E2E4E] space-y-1.5 mt-auto">
                {latest ? (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-medium capitalize ${statusColor}`}>{latest.status}</span>
                      <span className="font-mono text-slate-300 tabular-nums">
                        {Math.round(latest.confidence * 100)}% conf.
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-2">{latest.summary}</p>
                    {latest.errorMessage && (
                      <p className="text-[11px] text-red-400 line-clamp-2">{latest.errorMessage}</p>
                    )}
                    <MetaLine items={[latest.reportId, formatShortDate(latest.updatedAt)]} />
                  </>
                ) : (
                  <p className="text-xs text-slate-500">No execution recorded yet for this workspace.</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Civic Intelligence Assistant */}
      <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-white">Civic Intelligence Assistant</h3>
          <p className="text-xs text-slate-400">
            Queries strictly analyze the {incidents.length} authorized records loaded in this workspace (
            {isDemoMode ? 'DEMO DATA' : 'Firestore'}). Never fabricates statistics.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUERIES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => handleAsk(q)}
              disabled={asking}
              className="px-3 py-1.5 text-xs text-slate-300 hover:text-white bg-[#060B16] hover:bg-[#16223B] border border-[#1E2E4E] rounded-lg transition-colors text-left"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about active incidents, areas, or department workloads..."
            className="flex-1 px-4 py-2.5 text-sm bg-[#060B16] border border-[#1E2E4E] rounded-lg text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="px-5 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            {asking ? 'Analyzing...' : 'Ask Agent'}
          </button>
        </form>

        {answers.length > 0 && (
          <div className="space-y-4 pt-2">
            {answers.map((item, idx) => (
              <div
                key={idx}
                className="bg-[#060B16] border border-[#1E2E4E] rounded-xl p-4 sm:p-5 space-y-3"
              >
                <p className="text-xs font-medium text-cyan-400">Query: {item.question}</p>
                {item.error ? (
                  <p className="text-xs text-amber-300 leading-relaxed">{item.error}</p>
                ) : (
                  <>
                    <p className="text-sm text-slate-200 leading-relaxed">{item.answer}</p>
                    {item.observedFacts && item.observedFacts.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-slate-400">Observed Records</p>
                        <ul className="list-disc pl-5 text-xs text-slate-300 space-y-1">
                          {item.observedFacts.map((f, i) => (
                            <li key={i}>{f}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {item.recommendedActions && item.recommendedActions.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-emerald-400">Suggested Actions (For Human Review)</p>
                        <ul className="list-disc pl-5 text-xs text-slate-300 space-y-1">
                          {item.recommendedActions.map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Execution History Table */}
      <div className="bg-[#0C1425] border border-[#1E2E4E] rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-[#1E2E4E]">
          <h3 className="text-sm font-semibold text-white">Recent Execution History</h3>
        </div>
        {agentAnalyses.length === 0 ? (
          <p className="p-5 text-xs text-slate-400">No execution logs yet.</p>
        ) : (
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="border-b border-[#1E2E4E] text-slate-400 font-medium">
              <tr>
                <th className="py-2.5 px-4">Agent</th>
                <th className="py-2.5 px-4">Report</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Confidence</th>
                <th className="py-2.5 px-4">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2E4E]">
              {agentAnalyses.slice(0, 15).map((a) => (
                <tr key={a.analysisId}>
                  <td className="py-2.5 px-4 text-white whitespace-nowrap">
                    {AGENT_METADATA[a.agentName]?.title || a.agentName}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-cyan-400 whitespace-nowrap">{a.reportId}</td>
                  <td className="py-2.5 px-4 capitalize text-slate-300 whitespace-nowrap">{a.status}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                    {Math.round(a.confidence * 100)}%
                  </td>
                  <td className="py-2.5 px-4 text-slate-400 max-w-md truncate">{a.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
