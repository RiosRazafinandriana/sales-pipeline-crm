import {
  BarChart3,
  Bot,
  FileText,
  Mail,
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
    label: "Actions commerciales",
    to: "/commercial/dashboard",
    icon: BarChart3,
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
  { label: "Automatisations", to: "/commercial/automations", icon: Bot },
  {
    label: "Paramètres",
    to: "/commercial/settings/mail",
    icon: Settings,
  },
];
