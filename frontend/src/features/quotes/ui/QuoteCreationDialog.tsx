import {
  AlertCircle,
  Boxes,
  Check,
  Eye,
  FileText,
  LoaderCircle,
  PanelRight,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useProjectServices } from "@/features/project-services/api/project-services.queries";
import { getQuoteApiErrorMessage } from "../api/quote.api";
import { useCreateQuote, useQuoteTemplates, useUpdateQuote } from "../api/quote.queries";
import { cloneQuoteDesign, createDefaultQuoteDesign } from "../lib/quoteDesign";
import type {
  CreateQuoteInput,
  QuoteAttachment,
  QuoteDesign,
  QuoteLineItem,
  PublicQuoteConsultation,
} from "../model/quote.types";
import styles from "./QuoteCreationDialog.module.css";
import { QuoteDocumentPreview } from "./QuoteDocumentPreview";

const QuoteDesignEditor = lazy(() =>
  import("./design/QuoteDesignEditor").then((module) => ({ default: module.QuoteDesignEditor })),
);

type QuoteCreationDialogProps = {
  projectId: string;
  lead: {
    id: string;
    name: string;
    email: string;
  };
  onClose: () => void;
  onCreated: (quote: QuoteAttachment) => void;
  quote?: PublicQuoteConsultation;
};

const EMPTY_ITEM: QuoteLineItem = {
  description: "",
  quantity: 1,
  unitPriceHt: 0,
};

function applyClientToken(value: string, clientName: string): string {
  return value.replaceAll("{{client}}", clientName);
}

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
  }).format(value);
}

export function QuoteCreationDialog({
  projectId,
  lead,
  onClose,
  onCreated,
  quote,
}: QuoteCreationDialogProps) {
  const templatesQuery = useQuoteTemplates(projectId);
  const createQuote = useCreateQuote(projectId, lead.id);
  const updateQuote = useUpdateQuote(projectId, quote?.id ?? "");
  const servicesQuery = useProjectServices(projectId);
  const editor = quote?.editor;
  const isEditing = Boolean(quote);
  const [subject, setSubject] = useState(editor?.subject ?? "");
  const [introduction, setIntroduction] = useState(editor?.introduction ?? "");
  const [terms, setTerms] = useState(editor?.terms ?? "");
  const [taxRate, setTaxRate] = useState(quote?.taxRate ?? 20);
  const [validityDays, setValidityDays] = useState(editor?.validityDays ?? 30);
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>(
    editor?.lineItems.length ? editor.lineItems.map((item) => ({ ...item })) : [{ ...EMPTY_ITEM }],
  );
  const [templateId, setTemplateId] = useState(editor?.templateId ?? "");
  const [design, setDesign] = useState<QuoteDesign | null>(() => (
    editor?.design ? cloneQuoteDesign(editor.design) : null
  ));
  const [isDesignerOpen, setIsDesignerOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);

  const templates = templatesQuery.data ?? [];
  const template = templates.find((item) => item.id === templateId)
    ?? templates.find((item) => item.isDefault)
    ?? templates[0];

  const applyTemplate = (nextTemplate: typeof template) => {
    if (!nextTemplate) return;
    setTemplateId(nextTemplate.id);
    setDesign(cloneQuoteDesign(nextTemplate.design ?? createDefaultQuoteDesign()));
    setSubject(applyClientToken(nextTemplate.defaultSubject, lead.name));
    setIntroduction(applyClientToken(nextTemplate.defaultIntroduction ?? "", lead.name));
    setTerms(nextTemplate.defaultTerms ?? "");
    setTaxRate(nextTemplate.defaultTaxRate);
    setValidityDays(nextTemplate.validityDays);
    setLineItems(
      nextTemplate.defaultLineItems.length > 0
        ? nextTemplate.defaultLineItems.map((item) => ({ ...item }))
        : [{ ...EMPTY_ITEM }],
    );
  };

  if (!isInitialized && templates.length > 0) {
    const initialTemplate = templates.find((item) => item.id === editor?.templateId)
      ?? templates.find((item) => item.isDefault)
      ?? templates[0];

    if (editor) {
      setTemplateId(initialTemplate.id);
      setDesign(cloneQuoteDesign(
        editor.design
          ?? editor.templateSnapshot?.design
          ?? initialTemplate.design
          ?? createDefaultQuoteDesign(),
      ));
    } else {
      applyTemplate(initialTemplate);
    }
    setIsInitialized(true);
  }

  const saveQuote = isEditing ? updateQuote : createQuote;

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isDesignerOpen) setIsDesignerOpen(false);
      else if (isDetailsOpen) setIsDetailsOpen(false);
      else if (!saveQuote.isPending) onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isDesignerOpen, isDetailsOpen, onClose, saveQuote.isPending]);

  const totals = useMemo(() => {
    const amountHt = lineItems.reduce(
      (total, item) => total + (Number(item.quantity) || 0) * (Number(item.unitPriceHt) || 0),
      0,
    );
    const taxAmount = amountHt * ((Number(taxRate) || 0) / 100);
    return { amountHt, taxAmount, amountTtc: amountHt + taxAmount };
  }, [lineItems, taxRate]);

  const updateLine = (index: number, field: keyof QuoteLineItem, value: string) => {
    setLineItems((current) => current.map((item, itemIndex) => (
      itemIndex === index
        ? { ...item, [field]: field === "description" ? value : Number(value) }
        : item
    )));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!template || saveQuote.isPending) return;

    const input: CreateQuoteInput = {
      templateId: template.id,
      design: design ?? undefined,
      subject: subject.trim(),
      introduction: introduction.trim() || undefined,
      terms: terms.trim() || undefined,
      taxRate: Number(taxRate),
      validityDays: Number(validityDays),
      lineItems: lineItems.map((item) => ({
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unitPriceHt: Number(item.unitPriceHt),
      })),
    };

    try {
      const savedQuote = await saveQuote.mutateAsync(input);
      onCreated(savedQuote);
    } catch {
      // L'erreur est affichée dans le studio.
    }
  };

  return (
    <>
      <button
        type="button"
        className={styles.backdrop}
        aria-label="Fermer la création du devis"
        onClick={() => {
          if (!saveQuote.isPending) onClose();
        }}
      />
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-dialog-title"
      >
        <header className={styles.header}>
          <div className={styles.title}>
            <span><FileText size={19} aria-hidden="true" /></span>
            <div>
              <small>Studio de devis</small>
              <h2 id="quote-dialog-title">{isEditing ? `Modifier ${quote?.number}` : `Nouveau devis · ${lead.name}`}</h2>
              <p>{isEditing ? "Le PDF et son lien en ligne seront actualisés" : "Aperçu PDF complet avant création"}</p>
            </div>
          </div>

          {template && (
            <label className={styles.templateChooser}>
              <span className={styles.templateColor} style={{ background: template.accentColor }} />
              <span>
                <small>Modèle</small>
                <select
                  aria-label="Modèle de devis"
                  value={template.id}
                  onChange={(event) => {
                    const selectedTemplate = templates.find((item) => item.id === event.target.value);
                    if (selectedTemplate) applyTemplate(selectedTemplate);
                  }}
                >
                  {templates.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}{item.isDefault ? " — par défaut" : ""}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          )}

          <div className={styles.headerActions}>
            {template && (
              <button
                type="button"
                className={styles.variablesButton}
                data-active={isDetailsOpen}
                onClick={() => setIsDetailsOpen((current) => !current)}
              >
                <PanelRight size={16} />
                Variables & contenu
              </button>
            )}
            <button
              type="button"
              className={styles.closeButton}
              disabled={saveQuote.isPending}
              onClick={onClose}
              aria-label="Fermer"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {templatesQuery.isLoading && (
          <div className={styles.centerState}>
            <LoaderCircle className={styles.spinner} size={22} />
            Préparation du studio et du modèle…
          </div>
        )}

        {templatesQuery.isError && (
          <div className={styles.centerState} role="alert">
            <AlertCircle size={22} />
            Impossible de charger le modèle de devis.
          </div>
        )}

        {!templatesQuery.isLoading && !templatesQuery.isError && !template && (
          <div className={styles.missingState}>
            <span><Settings size={24} aria-hidden="true" /></span>
            <h3>Modèle de devis à configurer</h3>
            <p>Ce projet n’a pas encore de modèle. Créez-en un avant de préparer le premier devis.</p>
            <Link to="/commercial/settings/quotes" onClick={onClose}>
              <Settings size={16} /> Configurer un modèle
            </Link>
          </div>
        )}

        {template && design && (
          <form className={styles.form} onSubmit={submit}>
            <div className={styles.studio}>
              <section className={styles.previewArea} aria-label="Aperçu du devis">
                <div className={styles.previewToolbar}>
                  <div>
                    <span className={styles.liveBadge}><span /> Aperçu en direct</span>
                    <span className={styles.pageCount}><Eye size={13} /> {design.pages.length} page{design.pages.length > 1 ? "s" : ""}</span>
                    <small>Le numéro définitif sera attribué à la création</small>
                  </div>
                  <button type="button" className={styles.customizeButton} onClick={() => setIsDesignerOpen(true)}>
                    <Boxes size={15} /> Modifier la mise en page
                  </button>
                </div>
                <QuoteDocumentPreview
                  design={design}
                  template={template}
                  lead={lead}
                  subject={subject}
                  introduction={introduction}
                  terms={terms}
                  validityDays={validityDays}
                  taxRate={taxRate}
                  lineItems={lineItems}
                  totals={totals}
                />
              </section>

              <aside className={styles.detailsPanel} data-open={isDetailsOpen} aria-hidden={!isDetailsOpen}>
                <div className={styles.panelHeader}>
                  <div>
                    <small>Contenu dynamique</small>
                    <h3>Variables du devis</h3>
                    <p>Chaque modification apparaît instantanément sur le PDF.</p>
                  </div>
                  <button type="button" onClick={() => setIsDetailsOpen(false)} aria-label="Masquer le panneau">
                    <X size={17} />
                  </button>
                </div>

                <div className={styles.scrollArea}>
                  <div className={styles.clientCard}>
                    <span>{lead.name.slice(0, 1).toUpperCase()}</span>
                    <div><small>Destinataire</small><strong>{lead.name}</strong><p>{lead.email}</p></div>
                    <Check size={15} />
                  </div>

                  <section className={styles.formSection}>
                    <div className={styles.sectionHeading}>
                      <span>1</span>
                      <div><h3>Informations</h3><p>Objet, introduction et durée de validité.</p></div>
                    </div>
                    <label className={styles.fullField}>
                      <span>Objet du devis</span>
                      <input value={subject} maxLength={180} required onChange={(event) => setSubject(event.target.value)} />
                    </label>
                    <div className={styles.twoColumns}>
                      <label>
                        <span>Validité</span>
                        <span className={styles.suffixField}>
                          <input type="number" min={1} max={365} required value={validityDays} onChange={(event) => setValidityDays(Number(event.target.value))} />
                          <small>jours</small>
                        </span>
                      </label>
                      <label>
                        <span>TVA</span>
                        <span className={styles.suffixField}>
                          <input type="number" min={0} max={100} step="0.01" required value={taxRate} onChange={(event) => setTaxRate(Number(event.target.value))} />
                          <small>%</small>
                        </span>
                      </label>
                    </div>
                    <label className={styles.fullField}>
                      <span>Introduction</span>
                      <textarea rows={4} maxLength={1500} value={introduction} onChange={(event) => setIntroduction(event.target.value)} />
                    </label>
                  </section>

                  <section className={styles.formSection}>
                    <div className={styles.sectionHeading}>
                      <span>2</span>
                      <div><h3>Prestations</h3><p>Quantités et prix hors taxes.</p></div>
                    </div>

                    {servicesQuery.data?.some((service) => service.isActive) && (
                      <div className={styles.servicePicker}>
                        <label htmlFor="project-service"><Sparkles size={13} /> Catalogue du projet</label>
                        <select
                          id="project-service"
                          defaultValue=""
                          onChange={(event) => {
                            const service = servicesQuery.data?.find((item) => item.id === event.target.value);
                            if (!service) return;
                            setLineItems((current) => [
                              ...(current.length === 1 && !current[0].description ? [] : current),
                              {
                                description: service.description ? `${service.name} - ${service.description}` : service.name,
                                quantity: 1,
                                unitPriceHt: service.unitPriceHt,
                              },
                            ]);
                            event.target.value = "";
                          }}
                        >
                          <option value="">Ajouter une prestation…</option>
                          {servicesQuery.data.filter((service) => service.isActive).map((service) => (
                            <option key={service.id} value={service.id}>
                              {service.name} · {formatMoney(service.unitPriceHt, service.currency)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className={styles.lines}>
                      {lineItems.map((item, index) => (
                        <div className={styles.line} key={`quote-line-${index}`}>
                          <div className={styles.lineNumber}>{index + 1}</div>
                          <label className={styles.lineDescription}>
                            <span>Description</span>
                            <input value={item.description} maxLength={240} required placeholder="Nom de la prestation" onChange={(event) => updateLine(index, "description", event.target.value)} />
                          </label>
                          <div className={styles.lineValues}>
                            <label><span>Qté</span><input type="number" min={0.01} max={999999} step="0.01" value={item.quantity} required onChange={(event) => updateLine(index, "quantity", event.target.value)} /></label>
                            <label><span>Prix HT</span><span className={styles.suffixField}><input type="number" min={0} max={999999999} step="0.01" value={item.unitPriceHt} required onChange={(event) => updateLine(index, "unitPriceHt", event.target.value)} /><small>{template.currency}</small></span></label>
                            <button type="button" aria-label={`Supprimer la ligne ${index + 1}`} disabled={lineItems.length === 1} onClick={() => setLineItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button className={styles.addLine} type="button" disabled={lineItems.length >= 50} onClick={() => setLineItems((current) => [...current, { ...EMPTY_ITEM }])}>
                      <Plus size={15} /> Ajouter une ligne
                    </button>
                  </section>

                  <section className={styles.formSection}>
                    <div className={styles.sectionHeading}>
                      <span>3</span>
                      <div><h3>Conditions</h3><p>Texte juridique affiché sur le document.</p></div>
                    </div>
                    <label className={styles.fullField}>
                      <span>Conditions du devis</span>
                      <textarea rows={5} maxLength={2000} value={terms} onChange={(event) => setTerms(event.target.value)} />
                    </label>
                  </section>

                  <div className={styles.modelLinks}>
                    <button type="button" onClick={() => setIsDesignerOpen(true)}><Boxes size={14} /> Personnaliser uniquement ce devis</button>
                    <Link to="/commercial/settings/quotes"><Settings size={14} /> Gérer les modèles</Link>
                  </div>
                </div>
              </aside>
            </div>

            {saveQuote.error && (
              <div className={styles.errorBanner} role="alert">
                <AlertCircle size={17} />
                {getQuoteApiErrorMessage(
                  saveQuote.error,
                  isEditing
                    ? "Les modifications n’ont pas pu être enregistrées."
                    : "Le devis n’a pas pu être créé.",
                )}
              </div>
            )}

            <footer className={styles.footer}>
              <div className={styles.footerLeft}>
                {!isDetailsOpen && (
                  <button type="button" className={styles.openPanelButton} onClick={() => setIsDetailsOpen(true)}>
                    <PanelRight size={15} /> Modifier les informations
                  </button>
                )}
                <div className={styles.totals}>
                  <span><small>Total HT</small><strong>{formatMoney(totals.amountHt, template.currency)}</strong></span>
                  <span><small>TVA</small><strong>{formatMoney(totals.taxAmount, template.currency)}</strong></span>
                  <span className={styles.grandTotal}><small>Total TTC</small><strong>{formatMoney(totals.amountTtc, template.currency)}</strong></span>
                </div>
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.cancel} disabled={saveQuote.isPending} onClick={onClose}>Annuler</button>
                <button type="submit" className={styles.submit} disabled={saveQuote.isPending}>
                  {saveQuote.isPending ? <LoaderCircle className={styles.spinner} size={16} /> : <FileText size={16} />}
                  {saveQuote.isPending
                    ? "Génération du PDF…"
                    : isEditing
                      ? "Enregistrer les modifications"
                      : "Créer et attacher le devis"}
                </button>
              </div>
            </footer>
          </form>
        )}
      </section>

      {isDesignerOpen && design && (
        <section className={styles.designerDialog} role="dialog" aria-modal="true" aria-label="Personnaliser la mise en page du devis">
          <header>
            <div><small>Personnalisation ponctuelle</small><h2>{template?.name}</h2><p>Ces changements s’appliqueront uniquement à ce devis. Le modèle enregistré reste intact.</p></div>
            <button type="button" onClick={() => setIsDesignerOpen(false)} aria-label="Fermer"><X size={18} /></button>
          </header>
          <div className={styles.designerBody}>
            <Suspense fallback={<div className={styles.centerState}><LoaderCircle className={styles.spinner} /> Chargement de l’éditeur…</div>}>
              <QuoteDesignEditor value={design} onChange={setDesign} />
            </Suspense>
          </div>
          <footer>
            <button type="button" onClick={() => setDesign(cloneQuoteDesign(template?.design ?? createDefaultQuoteDesign()))}>Réinitialiser depuis le modèle</button>
            <button type="button" onClick={() => setIsDesignerOpen(false)}><Check size={15} /> Appliquer au devis</button>
          </footer>
        </section>
      )}
    </>
  );
}
