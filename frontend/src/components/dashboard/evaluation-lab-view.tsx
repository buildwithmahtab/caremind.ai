"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Play } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { LlmObservabilityPanel } from "@/components/dashboard/llm-observability-panel";
import type { EvaluationRunResponse } from "@/types/caremind";

const chartConfig = {
  CareMind: {
    label: "CareMind",
    color: "var(--primary)",
  },
  baseline: {
    label: "Baseline",
    color: "var(--muted-foreground)",
  },
} satisfies ChartConfig;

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
          baseline: result.baseline_metrics.precision_at_k,
        },
        {
          metric: `Recall@${result.k}`,
          CareMind: result.caremind_metrics.recall_at_k,
          baseline: result.baseline_metrics.recall_at_k,
        },
        {
          metric: `NDCG@${result.k}`,
          CareMind: result.caremind_metrics.ndcg_at_k,
          baseline: result.baseline_metrics.ndcg_at_k,
        },
        {
          metric: "Coverage",
          CareMind: result.caremind_metrics.coverage,
          baseline: result.baseline_metrics.coverage,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Offline Evaluation</CardTitle>
            <CardDescription>
              Benchmark CareMind ranking against random baseline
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
                Running...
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
              <Skeleton key={i} className="h-32 w-full rounded-[var(--radius)]" />
            ))}
          </div>
          <Skeleton className="h-72 w-full rounded-[var(--radius)]" />
        </div>
      )}

      {!running && result && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard
              title={`Precision@${result.k}`}
              value={result.caremind_metrics.precision_at_k.toFixed(3)}
              badge={`K=${result.k}`}
              foot={`Baseline: ${result.baseline_metrics.precision_at_k.toFixed(3)}`}
            />
            <MetricCard
              title={`Recall@${result.k}`}
              value={result.caremind_metrics.recall_at_k.toFixed(3)}
              badge={`K=${result.k}`}
              foot={`Baseline: ${result.baseline_metrics.recall_at_k.toFixed(3)}`}
            />
            <MetricCard
              title={`NDCG@${result.k}`}
              value={result.caremind_metrics.ndcg_at_k.toFixed(3)}
              badge="Rank"
              foot={`Baseline: ${result.baseline_metrics.ndcg_at_k.toFixed(3)}`}
            />
            <MetricCard
              title="Coverage"
              value={result.caremind_metrics.coverage.toFixed(3)}
              badge={`${result.evaluated_patients} cases`}
              foot={`Baseline: ${result.baseline_metrics.coverage.toFixed(3)}`}
            />
            <MetricCard
              title="Safety Violations"
              value={String(result.caremind_metrics.safety_exclusion_violations)}
              badge="Target 0"
              foot={`Baseline: ${result.baseline_metrics.safety_exclusion_violations}`}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">CareMind vs. Baseline</CardTitle>
              <CardDescription>
                {result.evaluated_patients} cases · {result.dataset_version}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ChartContainer
                  config={chartConfig}
                  className="aspect-auto h-full w-full"
                >
                  <BarChart data={chartData}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="metric"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={<ChartTooltipContent indicator="dot" />}
                    />
                    <Bar
                      dataKey="CareMind"
                      fill="var(--color-CareMind)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="baseline"
                      fill="var(--color-baseline)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <LlmObservabilityPanel />
    </div>
  );
}

function MetricCard({
  title,
  value,
  badge,
  foot,
}: {
  title: string;
  value: string;
  badge: string;
  foot: string;
}) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardDescription className="text-xs font-medium text-muted-foreground">
          {title}
        </CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
          {value}
        </CardTitle>
        <CardAction>
          <Badge
            variant="outline"
            className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
          >
            {badge}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardFooter className="pt-0 text-xs text-muted-foreground">
        <div className="line-clamp-1">{foot}</div>
      </CardFooter>
    </Card>
  );
}
