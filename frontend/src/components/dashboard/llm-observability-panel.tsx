"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Play, RefreshCw } from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
          err instanceof Error ? err.message : "Failed to load observability."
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
            err instanceof Error ? err.message : "Failed to load observability."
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
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">LLM Evaluation</CardTitle>
            <CardDescription>
              Schema, evidence, and guardrail verification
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

        {(llmError || llmResult) && (
          <CardContent className="space-y-4">
            {llmError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertTitle>LLM evaluation failed</AlertTitle>
                <AlertDescription className="text-xs">{llmError}</AlertDescription>
              </Alert>
            )}

            {llmResult && (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  <StatCard label="Total cases" value={String(llmResult.total_cases)} />
                  <StatCard label="Passed" value={String(llmResult.passed_cases)} />
                  <StatCard label="Failed" value={String(llmResult.failed_cases)} />
                  <StatCard
                    label="Schema validity"
                    value={`${(llmResult.schema_validity_rate * 100).toFixed(0)}%`}
                  />
                  <StatCard
                    label="Evidence support"
                    value={`${(llmResult.evidence_support_rate * 100).toFixed(0)}%`}
                  />
                  <StatCard
                    label="Rejections"
                    value={String(llmResult.guardrail_rejection_count)}
                  />
                </div>

                <div className="overflow-hidden rounded-[var(--radius)] border border-border/80">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Case</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Facts matched</TableHead>
                        <TableHead>Unsupported</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {llmResult.case_results.map((c) => (
                        <TableRow key={c.case_id}>
                          <TableCell className="font-medium text-foreground">
                            {c.case_id}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {c.category}
                          </TableCell>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {c.expected_facts_matched}/{c.expected_facts_total}
                          </TableCell>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {c.unsupported_claim_count}
                          </TableCell>
                          <TableCell>
                            <Badge variant={c.passed ? "outline" : "destructive"}>
                              {c.passed ? "Passed" : "Failed"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">AI Observability</CardTitle>
            <CardDescription>Operation counts, latency, and tokens</CardDescription>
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
            <p className="text-sm text-muted-foreground">
              No operations recorded yet.
            </p>
          )}

          {!obsLoading && obsSummary && obsSummary.total_requests > 0 && (
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <StatCard label="Requests" value={String(obsSummary.total_requests)} />
              <StatCard label="Successes" value={String(obsSummary.success_count)} />
              <StatCard label="Failures" value={String(obsSummary.failure_count)} />
              <StatCard
                label="Avg latency"
                value={`${obsSummary.average_duration_ms} ms`}
              />
              <StatCard
                label="Tokens (in/out)"
                value={`${obsSummary.total_input_tokens}/${obsSummary.total_output_tokens}`}
              />
              <StatCard
                label="Guardrail fails"
                value={String(obsSummary.guardrail_failure_count)}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="gap-1">
        <CardDescription className="text-xs font-medium text-muted-foreground">
          {label}
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums text-foreground">
          {value}
        </CardTitle>
      </CardHeader>
    </Card>
  );
}
