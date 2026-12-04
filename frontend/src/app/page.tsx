"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  Moon,
  RefreshCw,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  Overview: "Monitor patient profiles, care-tip coverage, and intelligence activity.",
  "Patient Explorer":
    "Manage patient profiles, clinical context, and AI-extracted care signals.",
  "Care Tip Library":
    "Browse and index evidence-aligned educational care tips.",
  "Recommendation Studio":
    "Retrieve, filter, and rank personalized care-tip recommendations.",
  "Evaluation Lab":
    "Measure recommendation quality, guardrail reliability, and AI observability.",
  "AI Playground":
    "Interactive Hinglish voice and conversational follow-up assistant.",
};

export default function HomePage() {
  const [section, setSection] = useState<DashboardSection>("Overview");
  const [isDark, setIsDark] = useState(true);
  const { patients, tips, loading, error, refresh } = useCareMindData();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  return (
    <SidebarProvider>
      <AppSidebar
        activeSection={section}
        onSelectSection={setSection}
        patientCount={patients.length}
        tipCount={tips.length}
      />

      <SidebarInset className="flex min-h-screen flex-col">
        <header className="group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 flex h-12 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear max-sm:sticky max-sm:top-0 max-sm:z-40 max-sm:bg-background/95 max-sm:backdrop-blur">
          <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="hidden text-base font-medium md:block">{section}</h1>

            <div className="ml-auto flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
              </Button>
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
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 p-4 sm:p-6">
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
      </SidebarInset>
    </SidebarProvider>
  );
}
