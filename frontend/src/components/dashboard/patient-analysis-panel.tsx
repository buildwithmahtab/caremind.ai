"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import type { InsightItem, PatientAnalysis } from "@/types/caremind";

interface PatientAnalysisPanelProps {
  patientId: string;
}

export function PatientAnalysisPanel({ patientId }: PatientAnalysisPanelProps) {
  const [analysis, setAnalysis] = useState<PatientAnalysis | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    api.patients
      .getAnalysis(patientId)
      .then((data) => {
        if (!cancelled) setAnalysis(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "";
        if (!message.toLowerCase().includes("no saved analysis")) {
          setError(message || "Failed to load saved analysis.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSaved(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  async function handleAnalyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const result = await api.patients.analyze(patientId);
      setAnalysis(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to analyze patient profile."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  const insightRows: Array<{ group: string; item: InsightItem }> = analysis
    ? [
        ...analysis.analysis.primary_concerns.map((item) => ({
          group: "Primary concern",
          item,
        })),
        ...analysis.analysis.lifestyle_factors.map((item) => ({
          group: "Lifestyle",
          item,
        })),
        ...analysis.analysis.preferences.map((item) => ({
          group: "Preference",
          item,
        })),
        ...analysis.analysis.relevant_context.map((item) => ({
          group: "Context",
          item,
        })),
        ...analysis.analysis.uncertainties.map((item) => ({
          group: "Uncertainty",
          item,
        })),
        ...analysis.analysis.not_inferred.map((item) => ({
          group: "Not inferred",
          item,
        })),
      ]
    : [];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Profile Analysis</CardTitle>
          <CardDescription>
            {analysis
              ? `${insightRows.length} extracted signals · ${analysis.model_name}`
              : "Extract structured care signals from this profile"}
          </CardDescription>
        </div>
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => void handleAnalyze()}
          disabled={analyzing || loadingSaved}
        >
          {analyzing ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="size-3.5" />
              {analysis ? "Re-analyze" : "Analyze Profile"}
            </>
          )}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>Analysis unavailable</AlertTitle>
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {(loadingSaved || analyzing) && (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!loadingSaved && !analyzing && !analysis && !error && (
          <div className="rounded-[var(--radius)] border border-dashed p-8 text-center">
            <p className="text-sm font-medium text-foreground">
              No profile analysis yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Click Analyze Profile to generate structured care signals.
            </p>
          </div>
        )}

        {!loadingSaved && !analyzing && analysis && (
          <div className="overflow-hidden rounded-[var(--radius)] border border-border/80">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Group</TableHead>
                  <TableHead>Signal</TableHead>
                  <TableHead>Explanation &amp; Evidence</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {insightRows.map(({ group, item }, idx) => (
                  <TableRow key={`${group}-${item.signal_name}-${idx}`}>
                    <TableCell className="align-top">
                      <Badge variant="outline" className="text-xs font-normal">
                        {group}
                      </Badge>
                    </TableCell>
                    <TableCell className="align-top font-medium text-foreground">
                      {item.signal_name}
                    </TableCell>
                    <TableCell className="space-y-1 whitespace-normal text-xs text-muted-foreground">
                      <p className="text-foreground">{item.explanation}</p>
                      <p>
                        <span className="font-medium text-muted-foreground">
                          Evidence:{" "}
                        </span>
                        {item.supporting_evidence}
                      </p>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
