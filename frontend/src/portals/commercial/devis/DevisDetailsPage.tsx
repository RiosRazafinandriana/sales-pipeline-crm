import { ReceiptText } from "lucide-react";
import { ModulePage } from "@/shared/ui/ModulePage/ModulePage";

export default function DevisDetailsPage() {
  return (
    <ModulePage
      eyebrow="Détail financier"
      title="Détail du devis"
      description="Vue détaillée de la proposition commerciale sélectionnée."
      emptyTitle="Données du devis"
      emptyDescription="Les montants, échéances et événements du devis seront présentés ici lorsqu’ils seront disponibles."
      icon={ReceiptText}
      tone="gold"
    />
  );
}
