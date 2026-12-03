"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  ShieldCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { LlmObservabilityPanel } from "@/components/dashboard/llm-observability-panel";
import type { EvaluationRunResponse } from "@/types/caremind";

export function EvaluationLabView() {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<EvaluationRunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);
    try {
      const res = await api.evaluation.run(5, 42);
      setResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run offline evaluation."
      );
    } finally {
      setRunning(false);
    }
  }

  const chartData = result
    ? [
        {
          metric: `Precision@${result.k}`,
          CareMind: result.caremind_metrics.precision_at_k,
          "Random Baseline": result.baseline_metrics.precision_at_k,
        },
        {
          metric: `Recall@${result.k}`,
          CareMind: result.caremind_metrics.recall_at_k,
          "Random Baseline": result.baseline_metrics.recall_at_k,
        },
        {
          metric: `NDCG@${result.k}`,
          CareMind: result.caremind_metrics.ndcg_at_k,
          "Random Baseline": result.baseline_metrics.ndcg_at_k,
        },
        {
          metric: "Coverage",
          CareMind: result.caremind_metrics.coverage,
          "Random Baseline": result.baseline_metrics.coverage,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <FlaskConical className="size-4 text-primary" />
              Offline Evaluation Runner
            </CardTitle>
            <CardDescription>
              Compare CareMind&apos;s eligibility + ranking pipeline against a
              reproducible random baseline on a synthetic evaluation dataset.
            </CardDescription>
          </div>
          <Button
            className="gap-1.5"
            onClick={() => void handleRun()}
            disabled={running}
          >
            {running ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Running Evaluation...
              </>
            ) : (
              <>
                <Play className="size-4" />
                Run Evaluation
              </>
            )}
          </Button>
        </CardHeader>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Evaluation failed</AlertTitle>
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {running && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      )}

      {!running && !result && !error && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Click <span className="font-medium text-foreground">Run Evaluation</span>{" "}
            to evaluate Precision@K, Recall@K, NDCG@K, Coverage, and Safety
            Exclusion Violations.
          </CardContent>
        </Card>
      )}

      {!running && result && (
        <div className="space-y-6">
          <Alert className="border-emerald-500/30 bg-emerald-500/5">
            <CheckCircle2 className="size-4 text-emerald-600" />
            <AlertDescription className="flex flex-wrap items-center gap-2 text-xs">
              <span>
                Evaluated{" "}
                <span className="font-semibold">{result.evaluated_patients}</span>{" "}
                synthetic cases
              </span>
              <Badge variant="outline" className="font-mono text-[10px]">
                {result.dataset_version}
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                K={result.k}
              </Badge>
              <Badge variant="outline" className="font-mono text-[10px]">
                seed={result.random_seed}
              </Badge>
              <span className="text-muted-foreground">
                {new Date(result.timestamp).toLocaleString()}
              </span>
            </AlertDescription>
          </Alert>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard
              title={`Precision@${result.k}`}
              caremind={result.caremind_metrics.precision_at_k.toFixed(4)}
              baseline={result.baseline_metrics.precision_at_k.toFixed(4)}
              description="Fraction of top-K recommendations that are relevant."
            />
            <MetricCard
              title={`Recall@${result.k}`}
              caremind={result.caremind_metrics.recall_at_k.toFixed(4)}
              baseline={result.baseline_metrics.recall_at_k.toFixed(4)}
              description="Fraction of relevant eligible tips retrieved in top-K."
            />
            <MetricCard
              title={`NDCG@${result.k}`}
              caremind={result.caremind_metrics.ndcg_at_k.toFixed(4)}
              baseline={result.baseline_metrics.ndcg_at_k.toFixed(4)}
              description="Position-weighted relevance quality."
            />
            <MetricCard
              title="Coverage"
              caremind={result.caremind_metrics.coverage.toFixed(4)}
              baseline={result.baseline_metrics.coverage.toFixed(4)}
              description="Fraction of eligible tips recommended at least once."
            />
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-emerald-600" />
                  Safety Violations
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="text-2xl font-bold">
                  {result.caremind_metrics.safety_exclusion_violations}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Baseline: {result.baseline_metrics.safety_exclusion_violations} · Target: 0
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                CareMind vs. Random Baseline
              </CardTitle>
              <CardDescription>
                Side-by-side comparison across the same eligible candidate pools.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="metric" className="text-xs" />
                    <YAxis domain={[0, 1]} className="text-xs" />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="CareMind" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    <Bar
                      dataKey="Random Baseline"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Alert>
            <AlertTitle className="text-xs font-semibold">
              Evaluation Limitations
            </AlertTitle>
            <AlertDescription className="mt-1 space-y-1 text-xs">
              {result.limitations.map((item, idx) => (
                <p key={idx}>{item}</p>
              ))}
            </AlertDescription>
          </Alert>
        </div>
      )}

      <LlmObservabilityPanel />
    </div>
  );
}

function MetricCard({
  title,
  caremind,
  baseline,
  description,
}: {
  title: string;
  caremind: string;
  baseline: string;
  description: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="text-2xl font-bold">{caremind}</div>
        <p className="text-[11px] text-muted-foreground">
          Baseline: {baseline}
        </p>
        <p className="text-[11px] text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
