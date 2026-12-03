"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  BrainCircuit,
  Loader2,
  Play,
  RefreshCw,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/lib/api";
import type {
  AIOperationSummary,
  LLMEvaluationResponse,
} from "@/types/caremind";

export function LlmObservabilityPanel() {
  const [llmRunning, setLlmRunning] = useState(false);
  const [llmResult, setLlmResult] = useState<LLMEvaluationResponse | null>(null);
  const [llmError, setLlmError] = useState<string | null>(null);

  const [obsSummary, setObsSummary] = useState<AIOperationSummary | null>(null);
  const [obsLoading, setObsLoading] = useState(true);
  const [obsError, setObsError] = useState<string | null>(null);

  function loadObservability() {
    setObsLoading(true);
    setObsError(null);
    api.observability
      .summary()
      .then((data) => setObsSummary(data))
      .catch((err: unknown) =>
        setObsError(
          err instanceof Error ? err.message : "Failed to load AI observability."
        )
      )
      .finally(() => setObsLoading(false));
  }

  useEffect(() => {
    let cancelled = false;
    api.observability
      .summary()
      .then((data) => {
        if (!cancelled) setObsSummary(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setObsError(
            err instanceof Error ? err.message : "Failed to load AI observability."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setObsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRunLlmEval() {
    setLlmRunning(true);
    setLlmError(null);
    try {
      const res = await api.evaluation.runLlm();
      setLlmResult(res);
    } catch (err) {
      setLlmError(
        err instanceof Error ? err.message : "Failed to run LLM evaluation."
      );
    } finally {
      setLlmRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* LLM Evaluation Section */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BrainCircuit className="size-4 text-primary" />
              LLM Output Evaluation & Guardrails
            </CardTitle>
            <CardDescription>
              Run deterministic schema, evidence-support, and prohibited-claim
              checks across synthetic patient-analysis test cases.
            </CardDescription>
          </div>
          <Button
            className="gap-1.5"
            onClick={() => void handleRunLlmEval()}
            disabled={llmRunning}
          >
            {llmRunning ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <Play className="size-4" />
                Run LLM Evaluation
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {llmError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>LLM evaluation failed</AlertTitle>
              <AlertDescription className="text-xs">{llmError}</AlertDescription>
            </Alert>
          )}

          {!llmRunning && !llmResult && !llmError && (
            <p className="text-xs text-muted-foreground">
              Click <span className="font-medium text-foreground">Run LLM Evaluation</span>{" "}
              to test schema validity, evidence support, and guardrail rejections.
            </p>
          )}

          {llmResult && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="outline" className="font-mono text-[10px]">
                  {llmResult.dataset_version}
                </Badge>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {llmResult.model_name}
                </Badge>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {llmResult.prompt_version}
                </Badge>
                <span>{new Date(llmResult.timestamp).toLocaleString()}</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <StatBox label="Total cases" value={String(llmResult.total_cases)} />
                <StatBox label="Passed" value={String(llmResult.passed_cases)} />
                <StatBox label="Failed" value={String(llmResult.failed_cases)} />
                <StatBox
                  label="Schema validity"
                  value={`${(llmResult.schema_validity_rate * 100).toFixed(0)}%`}
                />
                <StatBox
                  label="Evidence support"
                  value={`${(llmResult.evidence_support_rate * 100).toFixed(0)}%`}
                />
                <StatBox
                  label="Guardrail rejections"
                  value={String(llmResult.guardrail_rejection_count)}
                />
              </div>

              <div className="space-y-2">
                {llmResult.case_results.map((c) => (
                  <div
                    key={c.case_id}
                    className="rounded-md border p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {c.case_id} · {c.category}
                      </span>
                      <Badge variant={c.passed ? "secondary" : "destructive"}>
                        {c.passed ? "Passed" : "Failed"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Expected facts matched: {c.expected_facts_matched}/
                      {c.expected_facts_total} · Unsupported claims:{" "}
                      {c.unsupported_claim_count}
                    </p>
                    {c.failure_reasons.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-destructive">
                        {c.failure_reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Observability Section */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="size-4 text-primary" />
              AI Operations Observability
            </CardTitle>
            <CardDescription>
              Privacy-safe metadata from persisted AI operation logs (no raw
              prompts, patient profiles, or API keys).
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={loadObservability}
            disabled={obsLoading}
          >
            <RefreshCw className={`size-3.5 ${obsLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {obsError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{obsError}</AlertDescription>
            </Alert>
          )}

          {!obsLoading && obsSummary && obsSummary.total_requests === 0 && (
            <p className="text-xs text-muted-foreground">
              No AI operations recorded yet. Run Analyze Profile on a patient to
              record observability metrics.
            </p>
          )}

          {!obsLoading && obsSummary && obsSummary.total_requests > 0 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <StatBox
                  label="AI requests"
                  value={String(obsSummary.total_requests)}
                />
                <StatBox
                  label="Successes"
                  value={String(obsSummary.success_count)}
                />
                <StatBox
                  label="Failures"
                  value={String(obsSummary.failure_count)}
                />
                <StatBox
                  label="Avg latency"
                  value={`${obsSummary.average_duration_ms} ms`}
                />
                <StatBox
                  label="Tokens (in/out)"
                  value={`${obsSummary.total_input_tokens}/${obsSummary.total_output_tokens}`}
                />
                <StatBox
                  label="Guardrail failures"
                  value={String(obsSummary.guardrail_failure_count)}
                />
              </div>

              {Object.keys(obsSummary.error_categories).length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {Object.entries(obsSummary.error_categories).map(
                    ([cat, count]) => (
                      <Badge key={cat} variant="outline">
                        {cat}: {count}
                      </Badge>
                    )
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-muted/30 p-2.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold">{value}</p>
    </div>
  );
}
