import {
  AlertCircle,
  FileText,
  LoaderCircle,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useProjectServices } from "@/features/project-services/api/project-services.queries";
import {
  getQuoteApiErrorMessage,
} from "../api/quote.api";
import {
  useCreateQuote,
  useQuoteTemplate,
} from "../api/quote.queries";
import type {
  CreateQuoteInput,
  QuoteAttachment,
  QuoteLineItem,
} from "../model/quote.types";
import styles from "./QuoteCreationDialog.module.css";

type QuoteCreationDialogProps = {
  projectId: string;
  lead: {
    id: string;
    name: string;
    email: string;
  };
  onClose: () => void;
  onCreated: (quote: QuoteAttachment) => void;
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
}: QuoteCreationDialogProps) {
  const templateQuery = useQuoteTemplate(projectId);
  const createQuote = useCreateQuote(projectId, lead.id);
  const servicesQuery = useProjectServices(projectId);
  const [subject, setSubject] = useState("");
  const [introduction, setIntroduction] = useState("");
  const [terms, setTerms] = useState("");
  const [taxRate, setTaxRate] = useState(20);
  const [validityDays, setValidityDays] = useState(30);
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>([EMPTY_ITEM]);
  const [initializedTemplateId, setInitializedTemplateId] = useState<
    string | null
  >(null);

  const template = templateQuery.data;
  if (template && template.id !== initializedTemplateId) {
    setInitializedTemplateId(template.id);
    setSubject(applyClientToken(template.defaultSubject, lead.name));
    setIntroduction(
      applyClientToken(template.defaultIntroduction ?? "", lead.name),
    );
    setTerms(template.defaultTerms ?? "");
    setTaxRate(template.defaultTaxRate);
    setValidityDays(template.validityDays);
    setLineItems(
      template.defaultLineItems.length > 0
        ? template.defaultLineItems.map((item) => ({ ...item }))
        : [{ ...EMPTY_ITEM }],
    );
  }

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !createQuote.isPending) onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [createQuote.isPending, onClose]);

  const totals = useMemo(() => {
    const amountHt = lineItems.reduce(
      (total, item) =>
        total + (Number(item.quantity) || 0) * (Number(item.unitPriceHt) || 0),
      0,
    );
    const taxAmount = amountHt * ((Number(taxRate) || 0) / 100);
    return { amountHt, taxAmount, amountTtc: amountHt + taxAmount };
  }, [lineItems, taxRate]);

  const updateLine = (
    index: number,
    field: keyof QuoteLineItem,
    value: string,
  ) => {
    setLineItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]:
                field === "description" ? value : Number(value),
            }
          : item,
      ),
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!template || createQuote.isPending) return;

    const input: CreateQuoteInput = {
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
      const quote = await createQuote.mutateAsync(input);
      onCreated(quote);
    } catch {
      // L'erreur est affichée dans le dialogue.
    }
  };

  return (
    <>
      <button
        type="button"
        className={styles.backdrop}
        aria-label="Fermer la création du devis"
        onClick={() => {
          if (!createQuote.isPending) onClose();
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
            <span>
              <FileText size={20} aria-hidden="true" />
            </span>
            <div>
              <small>Nouveau devis</small>
              <h2 id="quote-dialog-title">{lead.name}</h2>
              <p>{lead.email}</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            disabled={createQuote.isPending}
            onClick={onClose}
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </header>

        {templateQuery.isLoading && (
          <div className={styles.centerState}>
            <LoaderCircle className={styles.spinner} size={22} />
            Chargement du modèle du projet…
          </div>
        )}

        {templateQuery.isError && (
          <div className={styles.centerState} role="alert">
            <AlertCircle size={22} />
            Impossible de charger le modèle de devis.
          </div>
        )}

        {!templateQuery.isLoading && !templateQuery.isError && !template && (
          <div className={styles.missingState}>
            <span>
              <Settings size={24} aria-hidden="true" />
            </span>
            <h3>Modèle de devis à configurer</h3>
            <p>
              Ce projet n’a pas encore de modèle. Renseignez l’identité,
              les lignes par défaut et les conditions avant de créer le premier
              devis.
            </p>
            <Link to="/commercial/settings/quotes" onClick={onClose}>
              <Settings size={16} />
              Configurer le modèle
            </Link>
          </div>
        )}

        {template && (
          <form className={styles.form} onSubmit={submit}>
            <div className={styles.scrollArea}>
              <div className={styles.templateNotice}>
                <span
                  className={styles.templateColor}
                  style={{ background: template.accentColor }}
                />
                <span>
                  <small>Modèle appliqué</small>
                  <strong>{template.name}</strong>
                </span>
                <Link to="/commercial/settings/quotes">Modifier</Link>
              </div>

              <section className={styles.formSection}>
                <div className={styles.sectionHeading}>
                  <span>1</span>
                  <div>
                    <h3>Informations du devis</h3>
                    <p>Les valeurs du modèle peuvent être adaptées à ce lead.</p>
                  </div>
                </div>

                <label className={styles.fullField}>
                  <span>Objet du devis</span>
                  <input
                    value={subject}
                    maxLength={180}
                    required
                    onChange={(event) => setSubject(event.target.value)}
                  />
                </label>

                <div className={styles.twoColumns}>
                  <label>
                    <span>Validité</span>
                    <span className={styles.suffixField}>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        required
                        value={validityDays}
                        onChange={(event) =>
                          setValidityDays(Number(event.target.value))
                        }
                      />
                      <small>jours</small>
                    </span>
                  </label>
                  <label>
                    <span>TVA</span>
                    <span className={styles.suffixField}>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        required
                        value={taxRate}
                        onChange={(event) =>
                          setTaxRate(Number(event.target.value))
                        }
                      />
                      <small>%</small>
                    </span>
                  </label>
                </div>

                <label className={styles.fullField}>
                  <span>Introduction</span>
                  <textarea
                    rows={3}
                    maxLength={1500}
                    value={introduction}
                    onChange={(event) => setIntroduction(event.target.value)}
                  />
                </label>
              </section>

              <section className={styles.formSection}>
                <div className={styles.sectionHeading}>
                  <span>2</span>
                  <div>
                    <h3>Prestations</h3>
                    <p>Quantités et prix hors taxes du devis.</p>
                  </div>
                </div>

                {servicesQuery.data?.some((service) => service.isActive) && (
                  <div className={styles.servicePicker}>
                    <label htmlFor="project-service">Catalogue du projet</label>
                    <select
                      id="project-service"
                      defaultValue=""
                      onChange={(event) => {
                        const service = servicesQuery.data?.find(
                          (item) => item.id === event.target.value,
                        );
                        if (!service) return;
                        setLineItems((current) => [
                          ...(current.length === 1 && !current[0].description
                            ? []
                            : current),
                          {
                            description: service.description
                              ? `${service.name} - ${service.description}`
                              : service.name,
                            quantity: 1,
                            unitPriceHt: service.unitPriceHt,
                          },
                        ]);
                        event.target.value = "";
                      }}
                    >
                      <option value="">Ajouter une prestation prédéfinie…</option>
                      {servicesQuery.data
                        .filter((service) => service.isActive)
                        .map((service) => (
                          <option key={service.id} value={service.id}>
                            {service.name} · {formatMoney(service.unitPriceHt, service.currency)}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div className={styles.linesHeader} aria-hidden="true">
                  <span>Description</span>
                  <span>Qté</span>
                  <span>Prix HT</span>
                  <span />
                </div>
                <div className={styles.lines}>
                  {lineItems.map((item, index) => (
                    <div className={styles.line} key={`quote-line-${index}`}>
                      <label>
                        <span className={styles.mobileLabel}>Description</span>
                        <input
                          value={item.description}
                          maxLength={240}
                          required
                          placeholder="Prestation"
                          onChange={(event) =>
                            updateLine(index, "description", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        <span className={styles.mobileLabel}>Quantité</span>
                        <input
                          type="number"
                          min={0.01}
                          max={999999}
                          step="0.01"
                          value={item.quantity}
                          required
                          onChange={(event) =>
                            updateLine(index, "quantity", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        <span className={styles.mobileLabel}>Prix HT</span>
                        <span className={styles.suffixField}>
                          <input
                            type="number"
                            min={0}
                            max={999999999}
                            step="0.01"
                            value={item.unitPriceHt}
                            required
                            onChange={(event) =>
                              updateLine(
                                index,
                                "unitPriceHt",
                                event.target.value,
                              )
                            }
                          />
                          <small>{template.currency}</small>
                        </span>
                      </label>
                      <button
                        type="button"
                        aria-label={`Supprimer la ligne ${index + 1}`}
                        disabled={lineItems.length === 1}
                        onClick={() =>
                          setLineItems((current) =>
                            current.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className={styles.addLine}
                  type="button"
                  disabled={lineItems.length >= 50}
                  onClick={() =>
                    setLineItems((current) => [
                      ...current,
                      { ...EMPTY_ITEM },
                    ])
                  }
                >
                  <Plus size={15} />
                  Ajouter une ligne
                </button>
              </section>

              <section className={styles.formSection}>
                <div className={styles.sectionHeading}>
                  <span>3</span>
                  <div>
                    <h3>Conditions</h3>
                    <p>Texte affiché sous les totaux du document.</p>
                  </div>
                </div>
                <label className={styles.fullField}>
                  <span>Conditions du devis</span>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={terms}
                    onChange={(event) => setTerms(event.target.value)}
                  />
                </label>
              </section>
            </div>

            {createQuote.error && (
              <div className={styles.errorBanner} role="alert">
                <AlertCircle size={17} />
                {getQuoteApiErrorMessage(
                  createQuote.error,
                  "Le devis n’a pas pu être créé.",
                )}
              </div>
            )}

            <footer className={styles.footer}>
              <div className={styles.totals}>
                <span>
                  <small>Total HT</small>
                  <strong>
                    {formatMoney(totals.amountHt, template.currency)}
                  </strong>
                </span>
                <span>
                  <small>TVA</small>
                  <strong>
                    {formatMoney(totals.taxAmount, template.currency)}
                  </strong>
                </span>
                <span className={styles.grandTotal}>
                  <small>Total TTC</small>
                  <strong>
                    {formatMoney(totals.amountTtc, template.currency)}
                  </strong>
                </span>
              </div>
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.cancel}
                  disabled={createQuote.isPending}
                  onClick={onClose}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className={styles.submit}
                  disabled={createQuote.isPending}
                >
                  {createQuote.isPending ? (
                    <LoaderCircle className={styles.spinner} size={16} />
                  ) : (
                    <FileText size={16} />
                  )}
                  {createQuote.isPending
                    ? "Génération du PDF…"
                    : "Créer et attacher le devis"}
                </button>
              </div>
            </footer>
          </form>
        )}
      </section>
    </>
  );
}
