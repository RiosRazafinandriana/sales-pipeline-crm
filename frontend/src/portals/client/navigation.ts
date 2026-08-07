import {
  BarChart3,
  Bot,
  CreditCard,
  FileText,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/shared/constants/permissions";

export type NavigationItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission;
};

export const clientNavigation: NavigationItem[] = [
  {
    label: "Leads",
    to: "/client/dashboard",
    icon: Users,
    permission: "leads:read",
  },
  {
    label: "Automatisation",
    to: "/client/automations",
    icon: Bot,
    permission: "automations:read",
  },
  {
    label: "Plan de relance",
    to: "/client/automations/policy",
    icon: Bot,
    permission: "automations:read",
  },
  {
    label: "Devis",
    to: "/client/quotes",
    icon: FileText,
    permission: "quotes:read",
  },
  {
    label: "Paiements",
    to: "/client/payments",
    icon: CreditCard,
  },
  {
    label: "Rapports",
    to: "/client/reports",
    icon: BarChart3,
  },
  {
    label: "Commerciaux",
    to: "/client/commerciaux",
    icon: UserCog,
    permission: "commercials:manage",
  },
  {
    label: "Paramètres",
    to: "/client/settings",
    icon: Settings,
  },
];
