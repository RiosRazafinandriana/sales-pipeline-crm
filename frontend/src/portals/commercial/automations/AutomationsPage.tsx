import { Bot } from "lucide-react";
import { ModulePage } from "@/shared/ui/ModulePage/ModulePage";

export default function AutomationsPage() {
  return (
    <ModulePage
      eyebrow="Orchestration"
      title="Automatisations"
      description="Suivi des automatisations liées aux leads commerciaux."
      emptyTitle="Vos scénarios apparaîtront ici"
      emptyDescription="Cette vue accueillera les relances, déclencheurs et résultats de vos automatisations commerciales."
      icon={Bot}
    />
  );
}
