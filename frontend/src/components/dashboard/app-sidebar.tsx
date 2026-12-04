"use client";

import {
  BookOpen,
  BrainCircuit,
  FlaskConical,
  LayoutDashboard,
  Sparkles,
  Users,
} from "lucide-react";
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
  { title: "Recommendation Studio", icon: Sparkles },
];

const LAB_NAV: Array<{
  title: DashboardSection;
  icon: typeof FlaskConical;
  badge?: string;
}> = [
  { title: "Evaluation Lab", icon: FlaskConical },
  { title: "AI Playground", icon: BrainCircuit },
];

export function AppSidebar({
  activeSection,
  onSelectSection,
  patientCount,
  tipCount,
}: AppSidebarProps) {
  return (
    <Sidebar collapsible="offcanvas" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <button
              type="button"
              onClick={() => onSelectSection("Overview")}
              className="flex w-full cursor-pointer items-center px-2 py-1.5 text-left"
            >
              <span className="truncate text-lg font-semibold tracking-tight text-sidebar-foreground">
                CareMind AI
              </span>
            </button>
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

      <SidebarRail />
    </Sidebar>
  );
}
