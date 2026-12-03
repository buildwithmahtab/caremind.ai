"use client";

import { useState } from "react";
import {
  AlertCircle,
  Database,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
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
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type {
  DashboardSection,
  EmbeddingIndexResponse,
  Patient,
  RecommendTipsResponse,
  RetrieveTipsResponse,
} from "@/types/caremind";

interface RecommendationStudioViewProps {
  patients: Patient[];
  loading: boolean;
  onNavigate: (section: DashboardSection) => void;
}

export function RecommendationStudioView({
  patients,
  loading,
  onNavigate,
}: RecommendationStudioViewProps) {
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [retrieving, setRetrieving] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexResult, setIndexResult] = useState<EmbeddingIndexResponse | null>(
    null
  );
  const [retrievalResult, setRetrievalResult] =
    useState<RetrieveTipsResponse | null>(null);
  const [recommendResult, setRecommendResult] =
    useState<RecommendTipsResponse | null>(null);
  const [recommending, setRecommending] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePatientId = selectedPatientId || patients[0]?.id || "";

  async function handleIndexEmbeddings() {
    setIndexing(true);
    setError(null);
    try {
      const res = await api.careTips.indexEmbeddings();
      setIndexResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to index care-tip embeddings."
      );
    } finally {
      setIndexing(false);
    }
  }

  async function handleRetrieve() {
    if (!activePatientId) return;
    setRetrieving(true);
    setError(null);
    setRetrievalResult(null);
    setRecommendResult(null);
    try {
      const res = await api.patients.retrieveTips(activePatientId, 5);
      setRetrievalResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to retrieve semantically relevant care tips."
      );
    } finally {
      setRetrieving(false);
    }
  }

  async function handleRecommend() {
    if (!activePatientId) return;
    setRecommending(true);
    setError(null);
    setRetrievalResult(null);
    setRecommendResult(null);
    setShowExcluded(false);
    try {
      const res = await api.patients.recommend(activePatientId, 5, 10);
      setRecommendResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate eligible recommendations."
      );
    } finally {
      setRecommending(false);
    }
  }

  const missingAnalysis =
    error !== null && error.toLowerCase().includes("no saved phase 2 analysis");

  return (
    <div className="space-y-6">
      <Alert className="border-amber-500/30 bg-amber-500/5">
        <ShieldAlert className="size-4 text-amber-600" />
        <AlertTitle>Semantic retrieval only (Phase 3)</AlertTitle>
        <AlertDescription className="text-xs">
          Cosine similarity measures topic relevance between a patient&apos;s
          saved Phase 2 analysis and care-tip embeddings. It is{" "}
          <span className="font-semibold">not</span> clinical suitability,
          medical approval, or a safety filter.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Semantic Care-Tip Retrieval
          </CardTitle>
          <CardDescription>
            Select a synthetic patient with a saved Phase 2 analysis and
            retrieve the top semantically relevant care-tip candidates.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="studio-patient-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Synthetic patient profile
              </label>
              <select
                id="studio-patient-select"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={activePatientId}
                onChange={(e) => {
                  setSelectedPatientId(e.target.value);
                  setRetrievalResult(null);
                  setError(null);
                }}
                disabled={loading || patients.length === 0}
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name} ({p.age} yrs · {p.language})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={() => void handleIndexEmbeddings()}
                disabled={indexing || retrieving}
              >
                {indexing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Indexing...
                  </>
                ) : (
                  <>
                    <Database className="size-4" />
                    Index Care Tips
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={() => void handleRetrieve()}
                disabled={!activePatientId || retrieving || indexing || recommending}
              >
                {retrieving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Retrieving...
                  </>
                ) : (
                  <>
                    <Search className="size-4" />
                    Retrieve Relevant Tips
                  </>
                )}
              </Button>
              <Button
                className="gap-1.5"
                onClick={() => void handleRecommend()}
                disabled={!activePatientId || recommending || retrieving || indexing}
              >
                {recommending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Evaluating...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Generate Recommendations
                  </>
                )}
              </Button>
            </div>
          </div>

          {indexResult && (
            <Alert className="border-emerald-500/30 bg-emerald-500/5">
              <Sparkles className="size-4 text-emerald-600" />
              <AlertDescription className="text-xs">
                Embedding index updated ({indexResult.model_name}):{" "}
                <span className="font-medium">{indexResult.indexed_count}</span>{" "}
                indexed,{" "}
                <span className="font-medium">{indexResult.skipped_count}</span>{" "}
                skipped,{" "}
                <span className="font-medium">{indexResult.failed_count}</span>{" "}
                failed.
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>
                {missingAnalysis
                  ? "Phase 2 analysis required"
                  : "Retrieval unavailable"}
              </AlertTitle>
              <AlertDescription className="mt-1 flex flex-col gap-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <span>{error}</span>
                {missingAnalysis && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigate("Patient Explorer")}
                  >
                    Go to Patient Explorer
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {(retrieving || recommending) && (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {!retrieving && !recommending && !retrievalResult && !recommendResult && !error && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Click <span className="font-medium text-foreground">Index Care Tips</span>{" "}
            if embeddings have not been generated yet, then click{" "}
            <span className="font-medium text-foreground">Retrieve Relevant Tips</span>{" "}
            to view semantically similar candidates.
          </CardContent>
        </Card>
      )}

      {!retrieving && retrievalResult && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing top {retrievalResult.results.length} retrieved candidates
              (sorted by cosine similarity)
            </span>
            <Badge variant="outline" className="font-mono text-[10px]">
              {retrievalResult.embedding_model}
            </Badge>
          </div>

          <div className="grid gap-3">
            {retrievalResult.results.map((tip) => (
              <Card key={tip.care_tip_id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-sm">{tip.title}</CardTitle>
                      <Badge variant="secondary" className="mt-1 text-[10px]">
                        {tip.category}
                      </Badge>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      Similarity: {tip.similarity_score.toFixed(4)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>{tip.description}</p>
                  <p className="border-l-2 border-amber-500/40 pl-2 text-[11px]">
                    {tip.safety_notice}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {!recommending && recommendResult && (
        <div className="space-y-4">
          {recommendResult.missing_information.length > 0 && (
            <Alert className="border-amber-500/30 bg-amber-500/5">
              <AlertCircle className="size-4 text-amber-600" />
              <AlertTitle className="text-xs font-semibold">
                Missing profile information
              </AlertTitle>
              <AlertDescription className="mt-1 space-y-1 text-xs">
                {recommendResult.missing_information.map((msg, i) => (
                  <p key={i}>{msg}</p>
                ))}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {recommendResult.eligible_tips.length} eligible ranked tips ·{" "}
              {recommendResult.excluded_tips.length} excluded
            </span>
            <span>Educational candidates only</span>
          </div>

          <div className="grid gap-3">
            {recommendResult.eligible_tips.map((tip, idx) => (
              <Card key={tip.care_tip_id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-sm">
                        #{idx + 1} · {tip.title}
                      </CardTitle>
                      <Badge variant="secondary" className="mt-1 text-[10px]">
                        {tip.category}
                      </Badge>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      Score: {tip.score_breakdown.final_score.toFixed(4)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>{tip.description}</p>
                  <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px]">
                    <Badge variant="outline">
                      Similarity: {tip.score_breakdown.similarity_score.toFixed(4)}
                    </Badge>
                    <Badge variant="outline">
                      Pref/Goal: {tip.score_breakdown.preference_goal_score.toFixed(2)}
                    </Badge>
                    <Badge variant="outline">
                      Condition: {tip.score_breakdown.condition_match_score.toFixed(2)}
                    </Badge>
                  </div>
                  <p className="border-l-2 border-emerald-500/40 pl-2 text-[11px]">
                    {tip.eligibility_explanation}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {recommendResult.excluded_tips.length > 0 && (
            <Card>
              <CardHeader className="py-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">
                    Excluded candidates ({recommendResult.excluded_tips.length})
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowExcluded((prev) => !prev)}
                  >
                    {showExcluded ? "Hide" : "Show"}
                  </Button>
                </div>
              </CardHeader>
              {showExcluded && (
                <CardContent className="space-y-3 pt-0">
                  {recommendResult.excluded_tips.map((ex) => (
                    <div
                      key={ex.care_tip_id}
                      className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {ex.title}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {ex.category}
                        </Badge>
                      </div>
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-foreground">
                        {ex.exclusion_reasons.map((reason, rIdx) => (
                          <li key={rIdx}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
