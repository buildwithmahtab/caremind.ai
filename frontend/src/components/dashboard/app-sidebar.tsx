"use client";

import {
  BookOpen,
  BrainCircuit,
  ChevronsUpDown,
  FlaskConical,
  HeartPulse,
  HelpCircle,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import type { DashboardSection } from "@/types/caremind";

interface AppSidebarProps {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  patientCount: number;
  tipCount: number;
}

const WORKSPACE_NAV: Array<{
  title: DashboardSection;
  icon: typeof LayoutDashboard;
  badge?: string;
}> = [
  { title: "Overview", icon: LayoutDashboard },
  { title: "Patient Explorer", icon: Users },
  { title: "Care Tip Library", icon: BookOpen },
  { title: "Recommendation Studio", icon: Sparkles, badge: "Phase 2" },
];

const LAB_NAV: Array<{
  title: DashboardSection;
  icon: typeof FlaskConical;
  badge?: string;
}> = [
  { title: "Evaluation Lab", icon: FlaskConical, badge: "Future" },
  { title: "AI Playground", icon: BrainCircuit, badge: "Future" },
];

export function AppSidebar({
  activeSection,
  onSelectSection,
  patientCount,
  tipCount,
}: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border/70 pb-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                  />
                }
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                  <HeartPulse className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold tracking-tight">
                    CareMind AI
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    Phase 1 · Prototype
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-56"
                align="start"
                side="bottom"
                sideOffset={6}
              >
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Workspaces
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={() => onSelectSection("Overview")}>
                  <ShieldCheck className="mr-2 size-4 text-primary" />
                  <span>Clinical Education Sandbox</span>
                  <Badge variant="secondary" className="ml-auto text-[10px]">
                    Active
                  </Badge>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled>
                  <Sparkles className="mr-2 size-4" />
                  <span>Production (Phase 4+)</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {WORKSPACE_NAV.map((item) => {
                const Icon = item.icon;
                const count =
                  item.title === "Patient Explorer"
                    ? patientCount
                    : item.title === "Care Tip Library"
                      ? tipCount
                      : null;

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={activeSection === item.title}
                      tooltip={item.title}
                      onClick={() => onSelectSection(item.title)}
                    >
                      <Icon className="size-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {count !== null && count > 0 && (
                      <SidebarMenuBadge>{count}</SidebarMenuBadge>
                    )}
                    {item.badge && (
                      <SidebarMenuBadge className="text-[10px] text-muted-foreground">
                        {item.badge}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Experiments</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {LAB_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      isActive={activeSection === item.title}
                      tooltip={item.title}
                      onClick={() => onSelectSection(item.title)}
                    >
                      <Icon className="size-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {item.badge && (
                      <SidebarMenuBadge className="text-[10px] text-muted-foreground">
                        {item.badge}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/70 pt-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Safety & Prototype Notice"
              onClick={() => onSelectSection("Overview")}
            >
              <HelpCircle className="size-4 text-primary" />
              <div className="grid flex-1 text-left text-xs leading-tight">
                <span className="font-medium">Synthetic Data Only</span>
                <span className="truncate text-[11px] text-muted-foreground">
                  No clinical advice
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
