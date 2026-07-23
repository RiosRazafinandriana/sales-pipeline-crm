import { FileText } from "lucide-react";
import { ModulePage } from "@/shared/ui/ModulePage/ModulePage";

export default function DevisPage() {
  return (
    <ModulePage
      eyebrow="Performance financière"
      title="Devis"
      description="Suivi des propositions et de leur progression commerciale."
      emptyTitle="Centralisez vos propositions"
      emptyDescription="Les devis envoyés, consultés et acceptés seront regroupés dans cet espace."
      icon={FileText}
      tone="gold"
    />
  );
}
