import {
  Bot,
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
    label: "Plan de relance",
    to: "/client/automations/policy",
    icon: Bot,
    permission: "automations:read",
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
