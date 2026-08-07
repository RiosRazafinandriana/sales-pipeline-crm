import {
  FileText,
  Radar,
  CalendarDays,
  ListChecks,
  Settings,
  Users,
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
    label: "Mes actions",
    to: "/commercial/dashboard",
    icon: ListChecks,
  },
  {
    label: "Leads",
    to: "/commercial/leads",
    icon: Users,
    permission: "leads:read",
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
    label: "Paramètres",
    to: "/commercial/settings/quotes",
    icon: Settings,
  },
];
