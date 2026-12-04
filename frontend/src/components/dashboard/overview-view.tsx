"use client";

import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CareTip, DashboardSection, Patient } from "@/types/caremind";

interface OverviewViewProps {
  patients: Patient[];
  tips: CareTip[];
  loading: boolean;
  onNavigate: (section: DashboardSection) => void;
}

const ACTIVITY_7D = [
  { day: "Mon", recommendations: 14, analyses: 8 },
  { day: "Tue", recommendations: 22, analyses: 12 },
  { day: "Wed", recommendations: 18, analyses: 11 },
  { day: "Thu", recommendations: 29, analyses: 16 },
  { day: "Fri", recommendations: 25, analyses: 14 },
  { day: "Sat", recommendations: 19, analyses: 9 },
  { day: "Sun", recommendations: 31, analyses: 18 },
];

const ACTIVITY_30D = [
  { day: "Wk 1", recommendations: 68, analyses: 39 },
  { day: "Wk 2", recommendations: 94, analyses: 52 },
  { day: "Wk 3", recommendations: 112, analyses: 64 },
  { day: "Wk 4", recommendations: 138, analyses: 79 },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function OverviewView({
  patients,
  tips,
  loading,
  onNavigate,
}: OverviewViewProps) {
  const [period, setPeriod] = useState<"7d" | "30d">("7d");
  const chartData = period === "7d" ? ACTIVITY_7D : ACTIVITY_30D;
  const totalRecommendations = chartData.reduce(
    (sum, item) => sum + item.recommendations,
    0
  );

  const metrics = [
    {
      label: "Patient profiles",
      value: loading ? null : String(patients.length),
      foot: "Active profiles in workspace",
      badge: "Active",
      icon: Users,
      tooltip: "Total patient profiles stored in the database.",
    },
    {
      label: "Care tip library",
      value: loading ? null : String(tips.length),
      foot: "Educational wellness tips",
      badge: "Indexed",
      icon: BookOpen,
      tooltip: "Educational care tips available for semantic retrieval.",
    },
    {
      label: "Recommendations",
      value: "Ready",
      foot: "Semantic retrieval & ranking",
      badge: "Live",
      icon: Sparkles,
      tooltip: "Personalized recommendation pipeline is active.",
    },
    {
      label: "Safety guardrails",
      value: "Active",
      foot: "Deterministic eligibility rules",
      badge: "Enforced",
      icon: ShieldCheck,
      tooltip: "Deterministic contraindication and emergency checks.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="mobile-metric-carousel flex w-full min-w-0 flex-nowrap snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4 *:data-[slot=card]:bg-card *:data-[slot=card]:shadow-none dark:*:data-[slot=card]:bg-card [&>*]:w-[calc(50%_-_0.5rem)] [&>*]:min-w-0 [&>*]:flex-none [&>*]:snap-start sm:[&>*]:w-auto sm:[&>*]:max-w-none sm:[&>*]:flex-auto">
        {metrics.map((metric) => (
          <Card key={metric.label} className="@container/card shadow-none">
            <CardHeader>
              <CardDescription className="text-xs font-medium text-muted-foreground">
                {metric.label}
              </CardDescription>
              <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
                {metric.value === null ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  metric.value
                )}
              </CardTitle>
              <CardAction>
                <Badge
                  variant="outline"
                  className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
                >
                  {metric.badge}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start pt-0 text-sm">
              <div className="line-clamp-1 font-medium text-muted-foreground">
                {metric.foot}
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Recommendation activity</CardTitle>
              <CardDescription>
                Generated recommendations over time
              </CardDescription>
            </div>
            <Tabs
              value={period}
              onValueChange={(value) => setPeriod(value as "7d" | "30d")}
            >
              <TabsList className="h-8">
                <TabsTrigger value="7d" className="text-xs">
                  7 days
                </TabsTrigger>
                <TabsTrigger value="30d" className="text-xs">
                  30 days
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">
                {totalRecommendations}
              </span>
              <span className="text-xs text-muted-foreground">
                recommendations generated
              </span>
            </div>
            <div className="h-[220px] w-full">
              <ChartContainer
                config={{
                  recommendations: {
                    label: "Recommendations",
                    color: "var(--primary)",
                  },
                  analyses: {
                    label: "Analyses",
                    color: "var(--muted-foreground)",
                  },
                } satisfies ChartConfig}
                className="aspect-auto h-full w-full"
              >
                <BarChart data={chartData}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent indicator="dot" />}
                  />
                  <Bar
                    dataKey="recommendations"
                    fill="var(--color-recommendations)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="analyses"
                    fill="var(--color-analyses)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            </div>
          </CardContent>
          <CardFooter className="pt-0 text-xs text-muted-foreground">
            Trending up across active care workflows
          </CardFooter>
        </Card>

        <Card className="flex flex-col lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent profile notes</CardTitle>
            <CardDescription>
              Latest updates from patient profiles
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))
            ) : patients.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No patient profiles available yet.
              </div>
            ) : (
              patients.slice(0, 4).map((patient) => (
                <div
                  key={patient.id}
                  className="flex items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                    {getInitials(patient.display_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium">
                        {patient.display_name}
                      </p>
                      <Badge variant="outline" className="text-[10px]">
                        {patient.language}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {patient.recent_updates[0] ??
                        "No recent updates"}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock3 className="size-3" />
                      Active profile
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
          <CardFooter className="border-t pt-3">
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto gap-1.5 text-primary"
              onClick={() => onNavigate("Patient Explorer")}
            >
              View all profiles
              <ArrowRight className="size-3.5" />
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
