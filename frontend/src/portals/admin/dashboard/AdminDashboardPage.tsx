import { ShieldCheck } from "lucide-react";
import { ModulePage } from "@/shared/ui/ModulePage/ModulePage";

export default function AdminDashboardPage() {
  return (
    <ModulePage
      eyebrow="Pilotage de la plateforme"
      title="Administration"
      description="Vue globale des clients, utilisateurs et permissions."
      emptyTitle="Votre console d’administration"
      emptyDescription="Les indicateurs de gouvernance apparaîtront ici dès que les sources correspondantes seront connectées."
      icon={ShieldCheck}
      tone="blue"
    />
  );
}
