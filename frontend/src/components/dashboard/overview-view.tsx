"use client";

import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Clock3,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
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
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { CareTip, DashboardSection, Patient } from "@/types/caremind";

interface OverviewViewProps {
  patients: Patient[];
  tips: CareTip[];
  loading: boolean;
  onNavigate: (section: DashboardSection) => void;
}

const EMPTY_7D = [
  { day: "Mon", recommendations: 0 },
  { day: "Tue", recommendations: 0 },
  { day: "Wed", recommendations: 0 },
  { day: "Thu", recommendations: 0 },
  { day: "Fri", recommendations: 0 },
  { day: "Sat", recommendations: 0 },
  { day: "Sun", recommendations: 0 },
];

const EMPTY_30D = [
  { day: "Wk 1", recommendations: 0 },
  { day: "Wk 2", recommendations: 0 },
  { day: "Wk 3", recommendations: 0 },
  { day: "Wk 4", recommendations: 0 },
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
  const chartData = period === "7d" ? EMPTY_7D : EMPTY_30D;

  const metrics = [
    {
      label: "Patient profiles",
      value: loading ? null : String(patients.length),
      foot: "Synthetic profiles in FastAPI",
      badge: "Demo data",
      icon: Users,
      tooltip: "Count of synthetic patient records stored in SQLite.",
    },
    {
      label: "Care tip library",
      value: loading ? null : String(tips.length),
      foot: "Educational tips seeded for demo",
      badge: "Demo data",
      icon: BookOpen,
      tooltip: "Educational wellness tips available for future retrieval.",
    },
    {
      label: "Recommendations",
      value: "0",
      foot: "Engine not implemented yet",
      badge: "Phase 1",
      icon: Sparkles,
      tooltip: "Recommendation pipeline is scheduled for a future phase.",
    },
    {
      label: "Safety exclusions",
      value: "0",
      foot: "Guardrails are a future phase",
      badge: "Phase 1",
      icon: ShieldCheck,
      tooltip: "Deterministic contraindication filtering is planned for Phase 2+.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card key={metric.label} className="shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {metric.label}
                  </CardTitle>
                </div>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Badge variant="secondary" className="cursor-help text-[10px]" />
                    }
                  >
                    {metric.badge}
                  </TooltipTrigger>
                  <TooltipContent>{metric.tooltip}</TooltipContent>
                </Tooltip>
              </CardHeader>
              <CardContent>
                {metric.value === null ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <div className="text-3xl font-bold tracking-tight">
                    {metric.value}
                  </div>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  {metric.foot}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="shadow-xs lg:col-span-4">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Recommendation activity</CardTitle>
              <CardDescription>
                Generated recommendations over time (Phase 1 baseline)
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
              <span className="text-2xl font-bold">0</span>
              <span className="text-xs text-muted-foreground">
                recommendations generated
              </span>
            </div>
            <div className="relative h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="caremindFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0f766e" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="4 4"
                    className="stroke-border"
                  />
                  <XAxis
                    dataKey="day"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11 }}
                  />
                  <RechartsTooltip />
                  <Area
                    type="monotone"
                    dataKey="recommendations"
                    stroke="#0f766e"
                    strokeWidth={2}
                    fill="url(#caremindFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <Activity className="mb-1.5 size-5 text-primary/70" />
                <p className="text-xs font-medium text-foreground">
                  Activity will appear here in Phase 2
                </p>
                <p className="text-[11px] text-muted-foreground">
                  No recommendation events have been recorded yet.
                </p>
              </div>
            </div>
          </CardContent>
          <CardFooter className="border-t pt-3 text-xs text-muted-foreground">
            Live data from the Phase 1 FastAPI workspace
          </CardFooter>
        </Card>

        <Card className="flex flex-col shadow-xs lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent profile notes</CardTitle>
            <CardDescription>
              Updates included in synthetic patient data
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
                No synthetic profiles are available yet.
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
                        "Synthetic demo profile seeded"}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock3 className="size-3" />
                      Seeded demo profile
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

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="shadow-xs lg:col-span-4">
          <CardHeader>
            <CardTitle>Quick access</CardTitle>
            <CardDescription>Jump directly into Phase 1 tools</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <Button
              variant="outline"
              className="h-auto flex-col items-start gap-1.5 p-3.5 text-left"
              onClick={() => onNavigate("Patient Explorer")}
            >
              <Users className="size-4 text-primary" />
              <span className="font-medium">Explore patients</span>
              <span className="text-xs font-normal text-muted-foreground">
                {loading ? "Loading..." : `${patients.length} synthetic profiles`}
              </span>
            </Button>
            <Button
              variant="outline"
              className="h-auto flex-col items-start gap-1.5 p-3.5 text-left"
              onClick={() => onNavigate("Care Tip Library")}
            >
              <BookOpen className="size-4 text-primary" />
              <span className="font-medium">Browse care tips</span>
              <span className="text-xs font-normal text-muted-foreground">
                {loading ? "Loading..." : `${tips.length} educational tips`}
              </span>
            </Button>
            <Button
              variant="outline"
              className="h-auto flex-col items-start gap-1.5 p-3.5 text-left"
              onClick={() => onNavigate("Recommendation Studio")}
            >
              <Sparkles className="size-4 text-primary" />
              <span className="font-medium">Recommendation studio</span>
              <span className="text-xs font-normal text-muted-foreground">
                Phase 2 preview
              </span>
            </Button>
          </CardContent>
        </Card>

        <Alert className="border-primary/20 bg-primary/5 lg:col-span-3">
          <ShieldCheck className="size-4 text-primary" />
          <AlertTitle>Built with safety in mind</AlertTitle>
          <AlertDescription className="mt-1 text-xs leading-relaxed text-muted-foreground">
            CareMind AI is an educational prototype using synthetic data only. It
            does not provide medical diagnoses, clinical guidance, or replace
            professional healthcare advice.
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}
