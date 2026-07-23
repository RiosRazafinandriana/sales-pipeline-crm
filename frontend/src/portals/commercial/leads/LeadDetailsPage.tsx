import { ContactRound } from "lucide-react";
import { ModulePage } from "@/shared/ui/ModulePage/ModulePage";

export default function LeadDetailsPage() {
  return (
    <ModulePage
      eyebrow="Fiche prospect"
      title="Détail du lead"
      description="Vue détaillée du prospect et de son historique commercial."
      emptyTitle="Informations du prospect"
      emptyDescription="Les coordonnées, le score et les prochaines actions seront présentés ici dès leur chargement."
      icon={ContactRound}
    />
  );
}
