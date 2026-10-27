import {
  BarChart3,
  Building2,
  FolderKanban,
  Settings,
  Shield,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/shared/constants/permissions";

export type AdminNavigationItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission;
};

export const adminNavigation: AdminNavigationItem[] = [
  { label: "Dashboard", to: "/admin/dashboard", icon: BarChart3 },
  {
    label: "Clients",
    to: "/admin/clients",
    icon: Building2,
    permission: "tenants:manage",
  },
  {
    label: "Utilisateurs",
    to: "/admin/users",
    icon: Users,
    permission: "users:manage",
  },
  {
    label: "Projets",
    to: "/admin/projects",
    icon: FolderKanban,
    permission: "projects:manage",
  },
  { label: "Permissions", to: "/admin/permissions", icon: Shield },
  { label: "Paramètres", to: "/admin/settings", icon: Settings },
];
