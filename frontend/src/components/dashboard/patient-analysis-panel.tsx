"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
  const [justAnalyzed, setJustAnalyzed] = useState(false);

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
    setJustAnalyzed(false);
    try {
      const result = await api.patients.analyze(patientId);
      setAnalysis(result);
      setJustAnalyzed(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to analyze patient profile."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-4 border-t pt-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BrainCircuit className="size-4 text-primary" />
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Profile Intelligence (Gemini)
          </h4>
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
              {analysis ? "Re-analyze Profile" : "Analyze Profile"}
            </>
          )}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>Analysis unavailable</AlertTitle>
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {justAnalyzed && !error && (
        <Alert className="border-emerald-500/30 bg-emerald-500/5">
          <CheckCircle2 className="size-4 text-emerald-600" />
          <AlertDescription className="text-xs text-emerald-800 dark:text-emerald-300">
            Profile analysis completed and saved.
          </AlertDescription>
        </Alert>
      )}

      {(loadingSaved || analyzing) && (
        <div className="space-y-3">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}

      {!loadingSaved && !analyzing && !analysis && !error && (
        <div className="rounded-lg border border-dashed p-4 text-center">
          <p className="text-xs text-muted-foreground">
            No saved profile analysis yet. Click{" "}
            <span className="font-medium text-foreground">Analyze Profile</span>{" "}
            to extract structured personalization signals with Gemini.
          </p>
        </div>
      )}

      {!loadingSaved && !analyzing && analysis && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <Badge variant="outline" className="font-mono text-[10px]">
              {analysis.model_name}
            </Badge>
            <Badge variant="outline" className="font-mono text-[10px]">
              {analysis.prompt_version}
            </Badge>
            <span>
              {new Date(analysis.created_at).toLocaleString()}
            </span>
          </div>

          <InsightGroup
            title="Primary concerns"
            items={analysis.analysis.primary_concerns}
          />
          <InsightGroup
            title="Lifestyle factors"
            items={analysis.analysis.lifestyle_factors}
          />
          <InsightGroup
            title="Preferences"
            items={analysis.analysis.preferences}
          />
          <InsightGroup
            title="Relevant context"
            items={analysis.analysis.relevant_context}
          />
          <InsightGroup
            title="Uncertainties"
            items={analysis.analysis.uncertainties}
          />
          <InsightGroup
            title="Not inferred"
            items={analysis.analysis.not_inferred}
          />
        </div>
      )}
    </div>
  );
}

function InsightGroup({
  title,
  items,
}: {
  title: string;
  items: InsightItem[];
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-semibold text-foreground">{title}</h5>
      <div className="space-y-2">
        {items.map((item, idx) => (
          <div
            key={`${item.signal_name}-${idx}`}
            className="rounded-md border bg-muted/30 p-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">
                {item.signal_name}
              </span>
              <Badge variant="secondary" className="text-[10px] font-normal">
                {item.category}
              </Badge>
            </div>
            <p className="mt-1 text-muted-foreground">{item.explanation}</p>
            <p className="mt-1.5 border-l-2 border-primary/40 pl-2 text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">Evidence:</span>{" "}
              {item.supporting_evidence}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
