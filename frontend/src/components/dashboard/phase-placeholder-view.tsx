"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowRight, Clock3, ShieldCheck } from "lucide-react";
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

interface PhasePlaceholderViewProps {
  icon: LucideIcon;
  phaseTag: string;
  title: string;
  description: string;
  steps: string[];
}

export function PhasePlaceholderView({
  icon: Icon,
  phaseTag,
  title,
  description,
  steps,
}: PhasePlaceholderViewProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Card className="flex flex-col items-center justify-center p-8 text-center shadow-xs lg:col-span-7">
        <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
          <Icon className="size-7" />
        </div>
        <Badge variant="secondary" className="mb-3 uppercase tracking-wider">
          {phaseTag}
        </Badge>
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
        <Button variant="outline" disabled className="mt-6 gap-2">
          Available in a future phase
          <ArrowRight className="size-4" />
        </Button>
      </Card>

      <Card className="shadow-xs lg:col-span-5">
        <CardHeader className="border-b pb-4">
          <CardTitle className="text-base">Planned workflow</CardTitle>
          <CardDescription>
            Conceptual preview · No AI or Gemini calls in Phase 1
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {steps.map((step, index) => (
            <div
              key={step}
              className="flex items-center gap-3 rounded-lg border bg-muted/20 px-3.5 py-3 text-sm"
            >
              <span className="font-mono text-xs font-semibold text-primary">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex-1 text-foreground">{step}</span>
              <Clock3 className="size-4 text-muted-foreground" />
            </div>
          ))}

          <Alert className="mt-4 border-primary/20 bg-primary/5">
            <ShieldCheck className="size-4 text-primary" />
            <AlertTitle className="text-xs font-semibold">
              Phased safety roadmap
            </AlertTitle>
            <AlertDescription className="text-xs text-muted-foreground">
              Each AI stage will be implemented in the FastAPI backend and
              evaluated independently before release.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
