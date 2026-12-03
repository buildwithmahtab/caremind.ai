"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileHeart,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CareTip } from "@/types/caremind";

interface CareTipLibraryViewProps {
  tips: CareTip[];
  loading: boolean;
}

export function CareTipLibraryView({ tips, loading }: CareTipLibraryViewProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [statusTab, setStatusTab] = useState("all");
  const [selectedTip, setSelectedTip] = useState<CareTip | null>(null);

  const categories = useMemo(
    () => [
      "All categories",
      ...Array.from(new Set(tips.map((tip) => tip.category))).sort(),
    ],
    [tips]
  );

  const filteredTips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tips.filter((tip) => {
      const matchesCategory =
        category === "All categories" || tip.category === category;
      const matchesTab =
        statusTab === "all" ||
        (statusTab === "restricted" && tip.contraindications.length > 0);
      const matchesQuery =
        !q ||
        `${tip.title} ${tip.description} ${tip.category} ${tip.tags.join(" ")}`
          .toLowerCase()
          .includes(q);
      return matchesCategory && matchesTab && matchesQuery;
    });
  }, [tips, query, category, statusTab]);

  return (
    <>
      <Card className="shadow-xs">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Educational care tips</CardTitle>
              <Badge variant="secondary">{tips.length}</Badge>
            </div>
            <CardDescription className="mt-1">
              Seeded content for interface and API development. Not clinical
              guidance.
            </CardDescription>
          </div>
          <Badge variant="outline" className="w-fit gap-1.5 text-primary">
            <CheckCircle2 className="size-3.5" />
            Demo content
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative max-w-sm flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search tips, tags, or categories..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="outline" className="gap-2" />}
                >
                  <span>{category}</span>
                  <ChevronDown className="size-4 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Category</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {categories.map((cat) => (
                    <DropdownMenuItem
                      key={cat}
                      onClick={() => setCategory(cat)}
                    >
                      {cat}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <Tabs value={statusTab} onValueChange={setStatusTab}>
              <TabsList>
                <TabsTrigger value="all">All tips</TabsTrigger>
                <TabsTrigger value="restricted">
                  Has contraindications
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Card key={idx} className="p-4">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="mt-3 h-5 w-3/4" />
                  <Skeleton className="mt-2 h-12 w-full" />
                  <Skeleton className="mt-4 h-4 w-1/2" />
                </Card>
              ))}
            </div>
          ) : filteredTips.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed text-center text-muted-foreground">
              <BookOpen className="size-5 opacity-60" />
              <p className="text-sm font-medium text-foreground">
                No care tips match these filters
              </p>
              <p className="text-xs">
                Try switching categories or clearing your search query.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredTips.map((tip) => (
                <Card
                  key={tip.id}
                  className="flex cursor-pointer flex-col transition-colors hover:border-primary/40"
                  onClick={() => setSelectedTip(tip)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="text-[11px]">
                        {tip.category}
                      </Badge>
                      {tip.contraindications.length > 0 && (
                        <Badge
                          variant="outline"
                          className="gap-1 text-[10px] text-amber-700 dark:text-amber-400"
                        >
                          <ShieldAlert className="size-3" />
                          Safety note
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="mt-2 text-base leading-snug">
                      {tip.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-3">
                    <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {tip.description}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {tip.tags.slice(0, 3).map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="text-[10px] font-normal"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                  <CardFooter className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5 truncate">
                      <FileHeart className="size-3.5 shrink-0 text-primary" />
                      <span className="truncate">
                        {tip.target_conditions.length > 0
                          ? tip.target_conditions.join(", ")
                          : "General wellness"}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] font-medium text-primary">
                      {tip.content_status}
                    </span>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
          <span>
            Showing {filteredTips.length} of {tips.length} educational tips
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-primary" />
            Educational content only
          </span>
        </CardFooter>
      </Card>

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
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{selectedTip.category}</Badge>
                  <Badge variant="outline">{selectedTip.language}</Badge>
                </div>
                <DialogTitle className="pt-2">{selectedTip.title}</DialogTitle>
                <DialogDescription className="pt-1 text-sm leading-relaxed text-foreground/85">
                  {selectedTip.description}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 pt-2 text-xs">
                <div>
                  <p className="mb-1.5 font-semibold uppercase tracking-wider text-muted-foreground">
                    Target conditions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTip.target_conditions.length > 0 ? (
                      selectedTip.target_conditions.map((cond) => (
                        <Badge key={cond} variant="secondary">
                          {cond}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">
                        General wellness
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 font-semibold uppercase tracking-wider text-muted-foreground">
                    Contraindications
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTip.contraindications.length > 0 ? (
                      selectedTip.contraindications.map((item) => (
                        <Badge
                          key={item}
                          variant="outline"
                          className="border-amber-500/40 text-amber-700 dark:text-amber-400"
                        >
                          {item}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted-foreground">
                        None listed in demo seed
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 font-semibold uppercase tracking-wider text-muted-foreground">
                    Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTip.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
