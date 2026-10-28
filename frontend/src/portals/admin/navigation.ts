import { FolderKanban, Users, type LucideIcon } from "lucide-react";
import type { Permission } from "@/shared/constants/permissions";

export type AdminNavigationItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: Permission;
};

export const adminNavigation: AdminNavigationItem[] = [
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
];
