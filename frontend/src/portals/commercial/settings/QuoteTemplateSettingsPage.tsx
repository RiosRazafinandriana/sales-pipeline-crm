import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  FilePlus2,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useProject } from "@/app/providers/useProject";
import { getQuoteApiErrorMessage } from "@/features/quotes/api/quote.api";
import {
  useQuoteTemplateLibrary,
  useQuoteTemplates,
} from "@/features/quotes/api/quote.queries";
import { createDefaultQuoteDesign } from "@/features/quotes/lib/quoteDesign";
import type {
  QuoteLineItem,
  QuoteTemplate,
  SaveQuoteTemplateInput,
} from "@/features/quotes/model/quote.types";
import { QuoteDesignEditor } from "@/features/quotes/ui/design/QuoteDesignEditor";
import { ProjectServicesManager } from "@/features/project-services/ui/ProjectServicesManager";
import { SettingsTabs } from "./SettingsTabs";
import styles from "./QuoteTemplateSettingsPage.module.css";

const EMPTY_LINE: QuoteLineItem = {
  description: "Prestation",
  quantity: 1,
  unitPriceHt: 0,
};

function createDefaultTemplate(projectName: string, name = `Modèle ${projectName}`): SaveQuoteTemplateInput {
  return {
    name,
    issuerName: projectName,
    issuerAddress: "",
    issuerEmail: "",
    issuerPhone: "",
    issuerRegistration: "",
    defaultSubject: "Proposition commerciale pour {{client}}",
    defaultIntroduction: "Suite à nos échanges, nous avons le plaisir de vous présenter cette proposition.",
    defaultTerms: "Devis valable pendant la durée indiquée.",
    footerText: "",
    currency: "EUR",
    defaultTaxRate: 20,
    validityDays: 30,
    accentColor: "#1F7A5C",
    defaultLineItems: [{ ...EMPTY_LINE }],
    design: createDefaultQuoteDesign(),
  };
}

function templateToInput(template: QuoteTemplate): SaveQuoteTemplateInput {
  return structuredClone({
    name: template.name,
    issuerName: template.issuerName,
    issuerAddress: template.issuerAddress,
    issuerEmail: template.issuerEmail,
    issuerPhone: template.issuerPhone,
    issuerRegistration: template.issuerRegistration,
    defaultSubject: template.defaultSubject,
    defaultIntroduction: template.defaultIntroduction,
    defaultTerms: template.defaultTerms,
    footerText: template.footerText,
    currency: template.currency,
    defaultTaxRate: template.defaultTaxRate,
    validityDays: template.validityDays,
    accentColor: template.accentColor,
    defaultLineItems: template.defaultLineItems,
    design: template.design,
  });
}

type TemplateEditorProps = {
  template: QuoteTemplate;
  onSaved: (template: QuoteTemplate) => void;
};

function TemplateEditor({ template, onSaved }: TemplateEditorProps) {
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const library = useQuoteTemplateLibrary(projectId);
  const [form, setForm] = useState<SaveQuoteTemplateInput>(() => templateToInput(template));
  const [saved, setSaved] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pending = library.update.isPending;
  const mutationError = library.update.error;

  useEffect(() => {
    if (!isFullscreen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsFullscreen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isFullscreen]);

  const setField = <Key extends keyof SaveQuoteTemplateInput>(field: Key, value: SaveQuoteTemplateInput[Key]) => {
    setSaved(false);
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!projectId || pending) return;
    try {
      const updated = await library.update.mutateAsync({
        templateId: template.id,
        input: {
          ...form,
          name: form.name.trim(),
          issuerName: form.issuerName.trim(),
          currency: form.currency.trim().toUpperCase(),
          defaultLineItems: form.defaultLineItems.map((item) => ({ ...item, description: item.description.trim() })),
        },
      });
      setSaved(true);
      onSaved(updated);
    } catch {
      // La mutation expose l'erreur dans l'interface.
    }
  };

  return (
    <form className={styles.studioForm} onSubmit={submit}>
      <section className={styles.identityCard}>
        <div className={styles.sectionTitle}>
          <div><small>Informations du modèle</small><h2>{form.name || "Modèle sans nom"}</h2></div>
          <label className={styles.nameField}><span>Nom du modèle</span><input required maxLength={100} value={form.name} onChange={(event) => setField("name", event.target.value)} /></label>
        </div>
        <div className={styles.fieldGrid}>
          <label><span>Émetteur</span><input required value={form.issuerName} onChange={(event) => setField("issuerName", event.target.value)} /></label>
          <label><span>E-mail</span><input type="email" value={form.issuerEmail} onChange={(event) => setField("issuerEmail", event.target.value)} /></label>
          <label><span>Téléphone</span><input value={form.issuerPhone} onChange={(event) => setField("issuerPhone", event.target.value)} /></label>
          <label><span>SIRET / immatriculation</span><input value={form.issuerRegistration} onChange={(event) => setField("issuerRegistration", event.target.value)} /></label>
          <label className={styles.wide}><span>Adresse</span><input value={form.issuerAddress} onChange={(event) => setField("issuerAddress", event.target.value)} /></label>
          <label><span>Devise</span><input required maxLength={3} value={form.currency} onChange={(event) => setField("currency", event.target.value)} /></label>
          <label><span>TVA par défaut (%)</span><input type="number" min={0} max={100} step="0.01" value={form.defaultTaxRate} onChange={(event) => setField("defaultTaxRate", Number(event.target.value))} /></label>
          <label><span>Validité (jours)</span><input type="number" min={1} max={365} value={form.validityDays} onChange={(event) => setField("validityDays", Number(event.target.value))} /></label>
          <label><span>Couleur principale</span><input type="color" value={form.accentColor} onChange={(event) => setField("accentColor", event.target.value)} /></label>
          <label className={styles.wide}><span>Objet par défaut</span><input value={form.defaultSubject} onChange={(event) => setField("defaultSubject", event.target.value)} /></label>
          <label className={styles.wide}><span>Introduction par défaut</span><textarea rows={2} value={form.defaultIntroduction} onChange={(event) => setField("defaultIntroduction", event.target.value)} /></label>
          <label className={styles.wide}><span>Conditions par défaut</span><textarea rows={2} value={form.defaultTerms} onChange={(event) => setField("defaultTerms", event.target.value)} /></label>
        </div>
      </section>

      <section className={styles.designCard}>
        <div className={styles.designHeading}>
          <div><small>Mise en page libre</small><h2>Éditeur drag & drop</h2><p>Ajoutez jusqu’à 20 pages, déplacez et redimensionnez chaque composant. Les variables seront remplacées lors de la génération du PDF.</p></div>
          <div className={styles.designActions}>
            <span>{form.design?.pages.length ?? 0} page(s)</span>
            <button type="button" onClick={() => setIsFullscreen(true)}><Maximize2 size={15} /> Ouvrir le grand éditeur</button>
          </div>
        </div>
        <button className={styles.editorPreview} type="button" onClick={() => setIsFullscreen(true)}>
          <Maximize2 size={25} />
          <strong>Modifier la mise en page en plein écran</strong>
          <span>Palette, page A4 et propriétés visibles en même temps.</span>
        </button>
      </section>

      {isFullscreen && (
        <section className={styles.fullscreenStudio} role="dialog" aria-modal="true" aria-label={`Éditeur du modèle ${form.name}`}>
          <header className={styles.studioToolbar}>
            <div className={styles.studioBrand}>
              <span>MF</span>
              <div><small>Studio de devis</small><strong>{form.name || "Modèle sans nom"}</strong></div>
            </div>
            <div className={styles.studioStatus}>
              <span>{form.design?.pages.length ?? 0} page(s)</span>
              {saved && <span className={styles.savedStatus}><Check size={14} /> Enregistré</span>}
            </div>
            <div className={styles.studioToolbarActions}>
              <button type="button" onClick={() => setIsFullscreen(false)}><Minimize2 size={16} /> Quitter le plein écran</button>
              <button type="submit" className={styles.toolbarSave} disabled={pending}>{pending ? <LoaderCircle className={styles.spinner} size={16} /> : <Save size={16} />} Enregistrer</button>
            </div>
          </header>
          <div className={styles.fullscreenEditor}>
            <QuoteDesignEditor value={form.design ?? createDefaultQuoteDesign()} onChange={(design) => setField("design", design)} />
          </div>
          <footer className={styles.studioHint}>Glissez, redimensionnez et positionnez librement vos composants · Échap pour quitter le plein écran</footer>
        </section>
      )}

      {mutationError && <div className={styles.errorBanner}><AlertCircle size={17} />{getQuoteApiErrorMessage(mutationError, "Le modèle n’a pas pu être enregistré.")}</div>}
      <div className={styles.saveBar}>
        {saved && <span><Check size={15} /> Modèle enregistré</span>}
        <button type="submit" disabled={pending}>{pending ? <LoaderCircle className={styles.spinner} size={16} /> : <Save size={16} />}Enregistrer le modèle</button>
      </div>
    </form>
  );
}

export default function QuoteTemplateSettingsPage() {
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const templatesQuery = useQuoteTemplates(projectId || undefined);
  const library = useQuoteTemplateLibrary(projectId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const selected = useMemo(() => templates.find((item) => item.id === selectedId) ?? templates[0] ?? null, [selectedId, templates]);
  const busy = library.create.isPending || library.remove.isPending || library.setDefault.isPending;
  const libraryError = library.create.error ?? library.remove.error ?? library.setDefault.error;

  const createTemplate = async (source?: QuoteTemplate) => {
    if (!projectId || busy) return;
    const base = source
      ? { ...templateToInput(source), name: `${source.name} — copie` }
      : createDefaultTemplate(currentProject?.name ?? "du projet", `Nouveau modèle ${templates.length + 1}`);
    try {
      const created = await library.create.mutateAsync(base);
      setSelectedId(created.id);
    } catch {
      // L'erreur est affichée sous la bibliothèque.
    }
  };

  const removeTemplate = async (template: QuoteTemplate) => {
    if (busy || !window.confirm(`Supprimer définitivement « ${template.name} » ?`)) return;
    await library.remove.mutateAsync(template.id);
    setSelectedId(null);
  };

  return (
    <div className={styles.page}>
      <SettingsTabs />
      <header className={styles.hero}>
        <div><small>Paramètres · Devis</small><h1>Studio de modèles</h1><p>Créez plusieurs modèles A4 multi-pages et personnalisez librement leur contenu.</p></div>
        <button type="button" onClick={() => void createTemplate()} disabled={busy}><FilePlus2 size={17} /> Nouveau modèle</button>
      </header>

      {templatesQuery.isLoading && <div className={styles.state}><LoaderCircle className={styles.spinner} /> Chargement des modèles…</div>}
      {templatesQuery.isError && <div className={styles.state}><AlertCircle /> Impossible de charger les modèles.</div>}

      {!templatesQuery.isLoading && (
        <div className={styles.workspace}>
          <aside className={styles.library}>
            <strong>Mes modèles</strong>
            {templates.length === 0 && <p>Aucun modèle. Créez le premier pour commencer.</p>}
            {templates.map((template) => (
              <button key={template.id} type="button" data-active={selected?.id === template.id} title={template.name} onClick={() => setSelectedId(template.id)}>
                <span>{template.isDefault ? <Star size={14} fill="currentColor" /> : <FileText size={14} />}<b>{template.name}</b><small>{template.design?.pages.length ?? 1} page(s)</small></span>
              </button>
            ))}
            {selected && <div className={styles.libraryActions}>
              <button type="button" disabled={busy} onClick={() => void createTemplate(selected)}><Copy size={14} /> Dupliquer</button>
              <button type="button" disabled={busy || selected.isDefault} onClick={() => void library.setDefault.mutateAsync(selected.id)}><Star size={14} /> Par défaut</button>
              <button type="button" disabled={busy || templates.length === 1} onClick={() => void removeTemplate(selected)}><Trash2 size={14} /> Supprimer</button>
            </div>}
          </aside>
          <main className={styles.editorArea}>
            {selected ? <TemplateEditor key={selected.id} template={selected} onSaved={(updated) => setSelectedId(updated.id)} /> : <div className={styles.empty}><FilePlus2 size={34} /><h2>Créez votre premier modèle</h2><p>Vous pourrez ensuite ajouter des pages, textes, titres, images, tableaux et zones de signature.</p><button type="button" onClick={() => void createTemplate()}>Créer un modèle</button></div>}
          </main>
        </div>
      )}

      {libraryError && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={17} />
          {getQuoteApiErrorMessage(
            libraryError,
            "L’opération sur le modèle n’a pas pu être effectuée.",
          )}
        </div>
      )}

      <ProjectServicesManager projectId={projectId} />
    </div>
  );
}
