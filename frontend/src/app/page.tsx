"use client";

import { useState } from "react";
import {
  Activity,
  ChevronRight,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { CareTipLibraryView } from "@/components/dashboard/care-tip-library-view";
import { EvaluationLabView } from "@/components/dashboard/evaluation-lab-view";
import { OverviewView } from "@/components/dashboard/overview-view";
import { PatientExplorerView } from "@/components/dashboard/patient-explorer-view";
import { RecommendationStudioView } from "@/components/dashboard/recommendation-studio-view";
import { VoiceAssistantView } from "@/components/dashboard/voice-assistant-view";
import { useCareMindData } from "@/hooks/use-caremind-data";
import type { DashboardSection } from "@/types/caremind";

const SECTION_DESCRIPTIONS: Record<DashboardSection, string> = {
  Overview: "A clear view of your Phase 1 care intelligence workspace.",
  "Patient Explorer":
    "Explore and manage synthetic patient profiles and care context.",
  "Care Tip Library":
    "Browse seeded educational content available to the system.",
  "Recommendation Studio":
    "A transparent preview of the future recommendation workflow.",
  "Evaluation Lab":
    "Tools for measuring recommendation quality and safety, coming in a later phase.",
  "AI Playground":
    "A safe space for future structured-output prompt experiments.",
};

export default function HomePage() {
  const [section, setSection] = useState<DashboardSection>("Overview");
  const { patients, tips, loading, error, refresh } = useCareMindData();

  return (
    <SidebarProvider>
      <AppSidebar
        activeSection={section}
        onSelectSection={setSection}
        patientCount={patients.length}
        tipCount={tips.length}
      />

      <SidebarInset className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 h-4" />
            <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <span>Workspace</span>
              <ChevronRight className="size-3.5" />
              <span className="font-medium text-foreground">{section}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge
              variant="outline"
              className="hidden gap-1.5 sm:inline-flex"
            >
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Demo environment
            </Badge>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => void refresh()}
              disabled={loading}
            >
              <RefreshCw
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh data</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                CareMind AI · Phase 1 Foundation
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {section}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {SECTION_DESCRIPTIONS[section]}
              </p>
            </div>
            <Badge variant="secondary" className="w-fit gap-1.5">
              <Activity className="size-3 text-primary" />
              Synthetic demo data
            </Badge>
          </div>

          {error && (
            <Alert variant="destructive">
              <ShieldAlert className="size-4" />
              <AlertTitle>API connection unavailable</AlertTitle>
              <AlertDescription className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  {error} Start the FastAPI backend to load workspace data.
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refresh()}
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {section === "Overview" && (
            <OverviewView
              patients={patients}
              tips={tips}
              loading={loading}
              onNavigate={setSection}
            />
          )}

          {section === "Patient Explorer" && (
            <PatientExplorerView
              patients={patients}
              loading={loading}
              onRefresh={refresh}
            />
          )}

          {section === "Care Tip Library" && (
            <CareTipLibraryView tips={tips} loading={loading} />
          )}

          {section === "Recommendation Studio" && (
            <RecommendationStudioView
              patients={patients}
              loading={loading}
              onNavigate={setSection}
            />
          )}

          {section === "Evaluation Lab" && <EvaluationLabView />}

          {section === "AI Playground" && (
            <VoiceAssistantView patients={patients} loading={loading} />
          )}
        </main>

        <footer className="mt-auto border-t bg-background px-4 py-3 text-xs text-muted-foreground sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span
                className={`size-2 rounded-full ${
                  error
                    ? "bg-destructive"
                    : loading
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
              />
              FastAPI {error ? "disconnected" : loading ? "connecting" : "connected"}
            </span>
            <span>CareMind AI · Next.js + FastAPI · Phase 1</span>
          </div>
        </footer>
      </SidebarInset>
    </SidebarProvider>
  );
}
