"use client";

import { useState } from "react";
import {
  AlertCircle,
  Database,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import type {
  DashboardSection,
  EmbeddingIndexResponse,
  Patient,
  RankedCareTip,
  RecommendTipsResponse,
  RetrievedCareTip,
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
  const [recommending, setRecommending] = useState(false);
  const [recommendResult, setRecommendResult] =
    useState<RecommendTipsResponse | null>(null);
  const [showExcluded, setShowExcluded] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [selectedTip, setSelectedTip] = useState<
    | { kind: "retrieved"; tip: RetrievedCareTip }
    | { kind: "recommended"; tip: RankedCareTip; rank: number }
    | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  const activePatientId = selectedPatientId || patients[0]?.id || "";
  const activePatient =
    patients.find((p) => p.id === activePatientId) ?? patients[0] ?? null;

  async function handleIndexEmbeddings() {
    setIndexing(true);
    setError(null);
    try {
      const res = await api.careTips.indexEmbeddings();
      setIndexResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to index care tips."
      );
    } finally {
      setIndexing(false);
    }
  }

  async function handleRetrieve() {
    if (!activePatientId) return;
    setRetrieving(true);
    setError(null);
    setRecommendResult(null);
    try {
      const res = await api.patients.retrieveTips(activePatientId, 6);
      setRetrievalResult(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to retrieve care tips."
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
    try {
      const res = await api.patients.recommend(activePatientId, 5, 10);
      setRecommendResult(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate recommendations."
      );
    } finally {
      setRecommending(false);
    }
  }

  const missingAnalysis =
    error !== null && error.toLowerCase().includes("no saved phase 2 analysis");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              Selected patient
            </CardDescription>
            <CardTitle className="truncate text-2xl font-semibold text-foreground">
              {activePatient ? activePatient.display_name : "—"}
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
              >
                {activePatient ? activePatient.language : "None"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="pt-0 text-xs text-muted-foreground">
            <div className="line-clamp-1">
              {activePatient
                ? `${activePatient.age} years old · ${activePatient.conditions.join(", ") || "No conditions"}`
                : "No patient loaded"}
            </div>
          </CardFooter>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              Eligibility constraints
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
              {activePatient ? activePatient.medical_restrictions.length : 0}
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
              >
                Safety
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="pt-0 text-xs text-muted-foreground">
            <div className="line-clamp-1">
              {activePatient?.medical_restrictions.length
                ? activePatient.medical_restrictions.join(", ")
                : "No medical restrictions"}
            </div>
          </CardFooter>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              Ranked results
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
              {recommendResult
                ? recommendResult.eligible_tips.length
                : retrievalResult
                  ? retrievalResult.results.length
                  : "Ready"}
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
              >
                {recommendResult ? "Ranked" : retrievalResult ? "Retrieved" : "Idle"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className="pt-0 text-xs text-muted-foreground">
            <div className="line-clamp-1">
              {recommendResult
                ? `${recommendResult.excluded_tips.length} excluded by safety rules`
                : retrievalResult
                  ? "Sorted by cosine similarity"
                  : "Run retrieval or recommendation below"}
            </div>
          </CardFooter>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Care-Tip Recommendations</CardTitle>
            <CardDescription>
              Select a patient to retrieve and rank eligible care tips
            </CardDescription>
          </div>
          <Tabs
            value={viewMode}
            onValueChange={(value) => setViewMode(value as "table" | "cards")}
          >
            <TabsList>
              <TabsTrigger value="table">Table</TabsTrigger>
              <TabsTrigger value="cards">Cards</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="studio-patient-select"
                className="text-xs font-medium text-muted-foreground"
              >
                Patient profile
              </label>
              <select
                id="studio-patient-select"
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={activePatientId}
                onChange={(e) => {
                  setSelectedPatientId(e.target.value);
                  setRetrievalResult(null);
                  setRecommendResult(null);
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
                    Index Tips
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
                    Retrieve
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
                    Ranking...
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
            <Alert>
              <AlertDescription className="text-xs">
                Index updated: {indexResult.indexed_count} indexed,{" "}
                {indexResult.skipped_count} skipped, {indexResult.failed_count}{" "}
                failed.
              </AlertDescription>
            </Alert>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>
                {missingAnalysis
                  ? "Profile analysis required"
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
          <Skeleton className="h-14 w-full rounded-[var(--radius)]" />
          <Skeleton className="h-56 w-full rounded-[var(--radius)]" />
        </div>
      )}

      {!retrieving && retrievalResult && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Retrieved Care Tips</CardTitle>
              <CardDescription>
                {retrievalResult.results.length} matches sorted by similarity
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              {retrievalResult.embedding_model}
            </Badge>
          </CardHeader>
          <CardContent>
            {viewMode === "table" ? (
              <div className="overflow-hidden rounded-[var(--radius)] border border-border/80">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Similarity</TableHead>
                      <TableHead>Safety note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {retrievalResult.results.map((tip) => (
                      <TableRow
                        key={tip.care_tip_id}
                        className="cursor-pointer"
                        onClick={() =>
                          setSelectedTip({ kind: "retrieved", tip })
                        }
                      >
                        <TableCell className="font-medium text-foreground">
                          {tip.title}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {tip.category}
                        </TableCell>
                        <TableCell className="font-mono tabular-nums text-foreground">
                          {tip.similarity_score.toFixed(4)}
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-muted-foreground">
                          {tip.safety_notice}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {retrievalResult.results.map((tip) => (
                  <Card
                    key={tip.care_tip_id}
                    className="cursor-pointer transition-colors hover:border-primary/40"
                    onClick={() => setSelectedTip({ kind: "retrieved", tip })}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle className="text-sm">{tip.title}</CardTitle>
                        <Badge variant="outline" className="font-mono text-xs">
                          {tip.similarity_score.toFixed(4)}
                        </Badge>
                      </div>
                      <CardDescription className="text-xs">
                        {tip.category}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">
                      <p className="line-clamp-2">{tip.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!recommending && recommendResult && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="gap-1">
                <CardDescription className="text-xs font-medium text-muted-foreground">
                  Eligible tips
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
                  {recommendResult.eligible_tips.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="gap-1">
                <CardDescription className="text-xs font-medium text-muted-foreground">
                  Excluded tips
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
                  {recommendResult.excluded_tips.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="gap-1">
                <CardDescription className="text-xs font-medium text-muted-foreground">
                  Top score
                </CardDescription>
                <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
                  {recommendResult.eligible_tips[0]
                    ? recommendResult.eligible_tips[0].score_breakdown.final_score.toFixed(
                        3
                      )
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ranked Recommendations</CardTitle>
              <CardDescription>
                Click any row to inspect score breakdown and eligibility
              </CardDescription>
            </CardHeader>
            <CardContent>
              {viewMode === "table" ? (
                <div className="overflow-hidden rounded-[var(--radius)] border border-border/80">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">Rank</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Similarity</TableHead>
                        <TableHead>Pref/Goal</TableHead>
                        <TableHead>Final score</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recommendResult.eligible_tips.map((tip, idx) => (
                        <TableRow
                          key={tip.care_tip_id}
                          className="cursor-pointer"
                          onClick={() =>
                            setSelectedTip({
                              kind: "recommended",
                              tip,
                              rank: idx + 1,
                            })
                          }
                        >
                          <TableCell className="font-mono text-muted-foreground">
                            #{idx + 1}
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            {tip.title}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {tip.category}
                          </TableCell>
                          <TableCell className="font-mono tabular-nums text-muted-foreground">
                            {tip.score_breakdown.similarity_score.toFixed(3)}
                          </TableCell>
                          <TableCell className="font-mono tabular-nums text-muted-foreground">
                            {tip.score_breakdown.preference_goal_score.toFixed(2)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono">
                              {tip.score_breakdown.final_score.toFixed(4)}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {recommendResult.eligible_tips.map((tip, idx) => (
                    <Card
                      key={tip.care_tip_id}
                      className="cursor-pointer transition-colors hover:border-primary/40"
                      onClick={() =>
                        setSelectedTip({
                          kind: "recommended",
                          tip,
                          rank: idx + 1,
                        })
                      }
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between gap-3">
                          <CardTitle className="text-sm">
                            #{idx + 1} · {tip.title}
                          </CardTitle>
                          <Badge variant="outline" className="font-mono text-xs">
                            {tip.score_breakdown.final_score.toFixed(4)}
                          </Badge>
                        </div>
                        <CardDescription className="text-xs">
                          {tip.category}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="text-xs text-muted-foreground">
                        <p className="line-clamp-2">{tip.description}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {recommendResult.excluded_tips.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    Excluded Tips ({recommendResult.excluded_tips.length})
                  </CardTitle>
                  <CardDescription>
                    Filtered out by deterministic eligibility rules
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowExcluded((prev) => !prev)}
                >
                  {showExcluded ? "Hide" : "Show"}
                </Button>
              </CardHeader>
              {showExcluded && (
                <CardContent>
                  <div className="overflow-hidden rounded-[var(--radius)] border border-border/80">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Title</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Exclusion reasons</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recommendResult.excluded_tips.map((ex) => (
                          <TableRow key={ex.care_tip_id}>
                            <TableCell className="font-medium text-foreground">
                              {ex.title}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {ex.category}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {ex.exclusion_reasons.join(" · ")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              )}
            </Card>
          )}
        </div>
      )}

      <Dialog
        open={selectedTip !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedTip(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {selectedTip && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {selectedTip.kind === "recommended"
                    ? `#${selectedTip.rank} · ${selectedTip.tip.title}`
                    : selectedTip.tip.title}
                </DialogTitle>
                <DialogDescription>{selectedTip.tip.category}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p className="leading-relaxed text-foreground">
                  {selectedTip.tip.description}
                </p>
                {selectedTip.kind === "retrieved" ? (
                  <p className="rounded-lg border p-3 text-xs">
                    {selectedTip.tip.safety_notice}
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2 font-mono text-xs">
                      <Badge variant="outline">
                        Final:{" "}
                        {selectedTip.tip.score_breakdown.final_score.toFixed(4)}
                      </Badge>
                      <Badge variant="outline">
                        Similarity:{" "}
                        {selectedTip.tip.score_breakdown.similarity_score.toFixed(
                          4
                        )}
                      </Badge>
                      <Badge variant="outline">
                        Pref/Goal:{" "}
                        {selectedTip.tip.score_breakdown.preference_goal_score.toFixed(
                          2
                        )}
                      </Badge>
                      <Badge variant="outline">
                        Condition:{" "}
                        {selectedTip.tip.score_breakdown.condition_match_score.toFixed(
                          2
                        )}
                      </Badge>
                    </div>
                    <p className="rounded-lg border p-3 text-xs">
                      {selectedTip.tip.eligibility_explanation}
                    </p>
                  </>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
