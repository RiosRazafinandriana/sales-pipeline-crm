import {
  FileText,
  Radar,
  CalendarDays,
  CircleHelp,
  LayoutDashboard,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/shared/constants/permissions";

export type CommercialNavigationItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission;
};

export const commercialNavigation: CommercialNavigationItem[] = [
  {
    label: "Pipeline",
    to: "/commercial/dashboard?view=pipeline",
    icon: LayoutDashboard,
  },
  {
    label: "Devis",
    to: "/commercial/devis",
    icon: FileText,
    permission: "quotes:read",
  },
  {
    label: "Agenda",
    to: "/commercial/agenda",
    icon: CalendarDays,
  },
  {
    label: "Relances",
    to: "/commercial/automations",
    icon: Radar,
  },
  {
    label: "Aide",
    to: "/commercial/aide",
    icon: CircleHelp,
  },

  {
    label: "Paramètres",
    to: "/commercial/settings/quotes",
    icon: Settings,
  },
];
