"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { PatientAnalysisPanel } from "@/components/dashboard/patient-analysis-panel";
import type { Patient } from "@/types/caremind";

interface PatientExplorerViewProps {
  patients: Patient[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const createPatientSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(100, "Display name must be 100 characters or fewer."),
  age: z.coerce
    .number()
    .int("Age must be a whole number.")
    .min(0, "Age must be at least 0.")
    .max(120, "Age must be 120 or under."),
  language: z.string().trim().min(2, "Language is required.").max(40),
  conditions: z.string().optional(),
  activity: z.string().optional(),
  preferences: z.string().optional(),
  medical_restrictions: z.string().optional(),
});

type CreatePatientFormInput = z.input<typeof createPatientSchema>;
type CreatePatientFormValues = z.output<typeof createPatientSchema>;

function splitCsv(value?: string): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function PatientExplorerView({
  patients,
  loading,
  onRefresh,
}: PatientExplorerViewProps) {
  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("All languages");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<CreatePatientFormInput, unknown, CreatePatientFormValues>({
    resolver: zodResolver(createPatientSchema),
    defaultValues: {
      display_name: "",
      age: 42,
      language: "English",
      conditions: "",
      activity: "Moderate",
      preferences: "",
      medical_restrictions: "",
    },
  });

  const languages = useMemo(
    () => [
      "All languages",
      ...Array.from(new Set(patients.map((p) => p.language))).sort(),
    ],
    [patients]
  );

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((patient) => {
      const matchesLang =
        languageFilter === "All languages" ||
        patient.language === languageFilter;
      const matchesQuery =
        !q ||
        `${patient.display_name} ${patient.conditions.join(" ")} ${patient.language}`
          .toLowerCase()
          .includes(q);
      return matchesLang && matchesQuery;
    });
  }, [patients, query, languageFilter]);

  async function handleCreatePatient(values: CreatePatientFormValues) {
    setSubmitError(null);
    try {
      await api.patients.create({
        display_name: values.display_name,
        age: values.age,
        language: values.language,
        conditions: splitCsv(values.conditions),
        lifestyle: values.activity?.trim()
          ? { activity: values.activity.trim() }
          : {},
        preferences: splitCsv(values.preferences),
        fitness_goals: [],
        medical_restrictions: splitCsv(values.medical_restrictions),
        recent_updates: ["Created in Patient Explorer (synthetic)"],
      });
      form.reset();
      setDialogOpen(false);
      await onRefresh();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to create profile."
      );
    }
  }

  async function handleDeletePatient(patientId: string) {
    try {
      await api.patients.delete(patientId);
      if (selectedPatient?.id === patientId) {
        setSelectedPatient(null);
      }
      await onRefresh();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to delete profile."
      );
    }
  }

  if (selectedPatient) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setSelectedPatient(null)}
          >
            <ArrowLeft className="size-4" />
            Back to Patients
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-destructive hover:text-destructive"
            onClick={() => void handleDeletePatient(selectedPatient.id)}
          >
            <Trash2 className="size-4" />
            Delete profile
          </Button>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center gap-4">
            <Avatar className="size-12">
              <AvatarFallback className="text-sm font-semibold">
                {getInitials(selectedPatient.display_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-xl">
                {selectedPatient.display_name}
              </CardTitle>
              <CardDescription className="mt-0.5">
                {selectedPatient.age} years old · {selectedPatient.language}
              </CardDescription>
            </div>
            <Badge variant="outline">
              {selectedPatient.conditions.length} conditions
            </Badge>
          </CardHeader>
        </Card>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">Profile Details</CardTitle>
              <CardDescription>
                Health context, preferences, and restrictions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <DetailSection
                title="Health conditions"
                items={selectedPatient.conditions}
              />
              <DetailSection
                title="Lifestyle"
                items={Object.entries(selectedPatient.lifestyle).map(
                  ([k, v]) => `${k}: ${v}`
                )}
              />
              <DetailSection
                title="Preferences"
                items={selectedPatient.preferences}
              />
              <DetailSection
                title="Fitness goals"
                items={selectedPatient.fitness_goals}
              />
              <DetailSection
                title="Medical restrictions"
                items={selectedPatient.medical_restrictions}
              />
              <DetailSection
                title="Recent updates"
                items={selectedPatient.recent_updates}
              />
            </CardContent>
          </Card>

          <div className="lg:col-span-7">
            <PatientAnalysisPanel
              key={selectedPatient.id}
              patientId={selectedPatient.id}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              Total patients
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
              {loading ? "—" : patients.length}
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
              >
                Active
              </Badge>
            </CardAction>
          </CardHeader>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              Languages
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
              {loading ? "—" : Math.max(0, languages.length - 1)}
            </CardTitle>
            <CardAction>
              <Badge
                variant="outline"
                className="shrink-0 rounded-lg text-xs font-medium border-border/80 bg-background/60 text-foreground"
              >
                Locale
              </Badge>
            </CardAction>
          </CardHeader>
        </Card>

        <Card className="@container/card">
          <CardHeader>
            <CardDescription className="text-xs font-medium text-muted-foreground">
              With restrictions
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums text-foreground">
              {loading
                ? "—"
                : patients.filter((p) => p.medical_restrictions.length > 0)
                    .length}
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
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Patients</CardTitle>
            <CardDescription>
              {filteredPatients.length} of {patients.length} profiles
            </CardDescription>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger render={<Button className="gap-1.5" />}>
              <Plus className="size-4" />
              New profile
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Create patient profile</DialogTitle>
                <DialogDescription>
                  Add a new patient profile to the workspace.
                </DialogDescription>
              </DialogHeader>

              <form
                onSubmit={form.handleSubmit(handleCreatePatient)}
                className="space-y-4"
              >
                {submitError && (
                  <Alert variant="destructive">
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="display_name">Display name</Label>
                    <Input
                      id="display_name"
                      placeholder="e.g. Jordan Lee (Demo)"
                      {...form.register("display_name")}
                    />
                    {form.formState.errors.display_name && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.display_name.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="age">Age</Label>
                    <Input
                      id="age"
                      type="number"
                      {...form.register("age")}
                    />
                    {form.formState.errors.age && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.age.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="language">Language</Label>
                    <Input
                      id="language"
                      placeholder="English"
                      {...form.register("language")}
                    />
                    {form.formState.errors.language && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.language.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="activity">Activity level</Label>
                    <Input
                      id="activity"
                      placeholder="Low, Moderate, Active"
                      {...form.register("activity")}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="conditions">
                    Conditions (comma-separated)
                  </Label>
                  <Input
                    id="conditions"
                    placeholder="e.g. hypertension, type 2 diabetes"
                    {...form.register("conditions")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="preferences">
                    Preferences (comma-separated)
                  </Label>
                  <Input
                    id="preferences"
                    placeholder="e.g. short daily habits, walking"
                    {...form.register("preferences")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="medical_restrictions">
                    Medical restrictions (comma-separated)
                  </Label>
                  <Input
                    id="medical_restrictions"
                    placeholder="e.g. avoid high-impact jumping"
                    {...form.register("medical_restrictions")}
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={form.formState.isSubmitting}
                  >
                    {form.formState.isSubmitting
                      ? "Creating..."
                      : "Create profile"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search by name, condition, or language..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" className="gap-2" />}
              >
                <span>{languageFilter}</span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Filter by language</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {languages.map((lang) => (
                  <DropdownMenuItem
                    key={lang}
                    onClick={() => setLanguageFilter(lang)}
                  >
                    {lang}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Profile</TableHead>
                  <TableHead>Conditions</TableHead>
                  <TableHead>Lifestyle</TableHead>
                  <TableHead>Preferences</TableHead>
                  <TableHead>Language</TableHead>
                  <TableHead className="w-12 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 3 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Skeleton className="h-8 w-44" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-36" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-28" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-16" />
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  ))
                ) : filteredPatients.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-36 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
                        <Users className="size-5 opacity-60" />
                        <p className="text-sm font-medium text-foreground">
                          No patient profiles found
                        </p>
                        <p className="text-xs">
                          Try clearing your search filter or create a new
                          synthetic profile.
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPatients.map((patient) => (
                    <TableRow
                      key={patient.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedPatient(patient)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">
                            {getInitials(patient.display_name)}
                          </div>
                          <div>
                            <div className="font-medium">
                              {patient.display_name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {patient.age} years old
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {patient.conditions.length > 0 ? (
                            patient.conditions.map((cond) => (
                              <Badge
                                key={cond}
                                variant="secondary"
                                className="text-[11px] font-normal"
                              >
                                {cond}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              None listed
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {patient.lifestyle.activity ?? "—"}
                      </TableCell>
                      <TableCell className="max-w-44 truncate text-xs text-muted-foreground">
                        {patient.preferences[0] ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[11px]">
                          {patient.language}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Row actions"
                              />
                            }
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem
                              onClick={() => setSelectedPatient(patient)}
                            >
                              <ArrowRight className="mr-2 size-4" />
                              View details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() =>
                                void handleDeletePatient(patient.id)
                              }
                            >
                              <Trash2 className="mr-2 size-4" />
                              Delete profile
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailSection({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="space-y-2 border-b pb-4 last:border-b-0">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h4>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <Badge key={item} variant="secondary" className="font-normal">
              {item}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No information listed</p>
      )}
    </div>
  );
}
