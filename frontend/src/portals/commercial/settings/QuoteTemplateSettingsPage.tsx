import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  ImagePlus,
  Eye,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useProject } from "@/app/providers/useProject";
import { getQuoteApiErrorMessage, uploadQuoteTemplateAsset } from "@/features/quotes/api/quote.api";
import {
  useQuoteTemplate,
  useSaveQuoteTemplate,
} from "@/features/quotes/api/quote.queries";
import type {
  QuoteLineItem,
  SaveQuoteTemplateInput,
} from "@/features/quotes/model/quote.types";
import { SettingsTabs } from "./SettingsTabs";
import { ProjectServicesManager } from "@/features/project-services/ui/ProjectServicesManager";
import styles from "./QuoteTemplateSettingsPage.module.css";

const EMPTY_LINE: QuoteLineItem = {
  description: "Prestation",
  quantity: 1,
  unitPriceHt: 0,
};

function createDefaultTemplate(
  projectName: string,
): SaveQuoteTemplateInput {
  return {
    name: `Modèle ${projectName}`,
    issuerName: projectName,
    issuerAddress: "",
    issuerEmail: "",
    issuerPhone: "",
    issuerRegistration: "",
    defaultSubject: "Proposition commerciale pour {{client}}",
    defaultIntroduction:
      "Suite à nos échanges, nous avons le plaisir de vous présenter cette proposition.",
    defaultTerms: "Devis valable pendant la durée indiquée.",
    footerText: "",
    currency: "EUR",
    defaultTaxRate: 20,
    validityDays: 30,
    accentColor: "#1F7A5C",
    defaultLineItems: [{ ...EMPTY_LINE }],
  };
}

function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

function useFilePreview(file: File | null): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return url;
}

async function prepareTemplateImage(file: File): Promise<File> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("L’image ne doit pas dépasser 5 Mo.");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Le fichier sélectionné n’est pas une image.");
  }
  if (["image/png", "image/jpeg"].includes(file.type)) return file;

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Cette image ne peut pas être convertie.");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error("Cette image ne peut pas être convertie en PNG.");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.png`, {
    type: "image/png",
  });
}

export default function QuoteTemplateSettingsPage() {
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const templateQuery = useQuoteTemplate(projectId || undefined);
  const saveTemplate = useSaveQuoteTemplate(projectId);
  const [form, setForm] = useState<SaveQuoteTemplateInput>(() =>
    createDefaultTemplate(currentProject?.name ?? "du projet"),
  );
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [logo, setLogo] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const logoPreviewUrl = useFilePreview(logo) ?? templateQuery.data?.logoUrl;
  const coverPreviewUrl =
    useFilePreview(cover) ?? templateQuery.data?.coverImageUrl;

  const selectAsset = async (
    file: File | undefined,
    setter: (value: File | null) => void,
  ) => {
    if (!file) return;
    try {
      setAssetError(null);
      setter(await prepareTemplateImage(file));
      setSaved(false);
    } catch (error) {
      setter(null);
      setAssetError(
        error instanceof Error ? error.message : "Image non prise en charge.",
      );
    }
  };

  useEffect(() => {
    if (!isPreviewOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsPreviewOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isPreviewOpen]);

  const nextSyncKey = `${projectId}:${templateQuery.data?.updatedAt ?? "new"}:${templateQuery.isFetched}`;
  if (
    projectId &&
    templateQuery.isFetched &&
    nextSyncKey !== syncedKey
  ) {
    setSyncedKey(nextSyncKey);
    setForm(
      templateQuery.data
        ? {
            name: templateQuery.data.name,
            issuerName: templateQuery.data.issuerName,
            issuerAddress: templateQuery.data.issuerAddress,
            issuerEmail: templateQuery.data.issuerEmail,
            issuerPhone: templateQuery.data.issuerPhone,
            issuerRegistration: templateQuery.data.issuerRegistration,
            defaultSubject: templateQuery.data.defaultSubject,
            defaultIntroduction: templateQuery.data.defaultIntroduction,
            defaultTerms: templateQuery.data.defaultTerms,
            footerText: templateQuery.data.footerText,
            currency: templateQuery.data.currency,
            defaultTaxRate: templateQuery.data.defaultTaxRate,
            validityDays: templateQuery.data.validityDays,
            accentColor: templateQuery.data.accentColor,
            defaultLineItems: templateQuery.data.defaultLineItems.map(
              (item) => ({ ...item }),
            ),
          }
        : createDefaultTemplate(currentProject?.name ?? "du projet"),
    );
  }

  const setField = <Key extends keyof SaveQuoteTemplateInput>(
    field: Key,
    value: SaveQuoteTemplateInput[Key],
  ) => {
    setSaved(false);
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateLine = (
    index: number,
    field: keyof QuoteLineItem,
    value: string,
  ) => {
    setSaved(false);
    setForm((current) => ({
      ...current,
      defaultLineItems: current.defaultLineItems.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]:
                field === "description" ? value : Number(value),
            }
          : item,
      ),
    }));
  };

  const previewSubtotal = form.defaultLineItems.reduce(
    (total, item) => total + item.quantity * item.unitPriceHt,
    0,
  );
  const previewTotal =
    previewSubtotal * (1 + Number(form.defaultTaxRate || 0) / 100);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!projectId || saveTemplate.isPending) return;

    try {
      setAssetError(null);
      await saveTemplate.mutateAsync({
        ...form,
        name: form.name.trim(),
        issuerName: form.issuerName.trim(),
        issuerAddress: form.issuerAddress.trim(),
        issuerEmail: form.issuerEmail.trim(),
        issuerPhone: form.issuerPhone.trim(),
        issuerRegistration: form.issuerRegistration.trim(),
        defaultSubject: form.defaultSubject.trim(),
        defaultIntroduction: form.defaultIntroduction.trim(),
        defaultTerms: form.defaultTerms.trim(),
        footerText: form.footerText.trim(),
        currency: form.currency.trim().toUpperCase(),
        defaultLineItems: form.defaultLineItems.map((item) => ({
          ...item,
          description: item.description.trim(),
        })),
      });
      if (logo) await uploadQuoteTemplateAsset(projectId, "logo", logo);
      if (cover) await uploadQuoteTemplateAsset(projectId, "cover", cover);
      await templateQuery.refetch();
      setLogo(null);
      setCover(null);
      setSaved(true);
    } catch (error) {
      setSaved(false);
      setAssetError(
        getQuoteApiErrorMessage(
          error,
          "Le modèle ou ses images n’ont pas pu être enregistrés.",
        ),
      );
    }
  };

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Paramètres · Projet</span>
          <h1>Modèle de devis</h1>
          <p>
            Définissez le document utilisé pour{" "}
            <strong>{currentProject?.name}</strong>. Chaque projet conserve son
            propre modèle.
          </p>
        </div>
        <span className={styles.projectBadge}>
          <FileText size={16} />
          {currentProject?.name}
        </span>
      </header>

      <SettingsTabs />

      {projectId && <ProjectServicesManager projectId={projectId} />}

      {templateQuery.isLoading && (
        <div className={styles.loadingState}>
          <LoaderCircle className={styles.spinner} size={20} />
          Chargement du modèle…
        </div>
      )}

      {templateQuery.isError && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          {getQuoteApiErrorMessage(
            templateQuery.error,
            "Impossible de charger le modèle de devis.",
          )}
        </div>
      )}

      {!templateQuery.isLoading && !templateQuery.isError && (
        <form className={styles.layout} onSubmit={submit}>
          <main className={styles.editor}>
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <span>1</span>
                <div>
                  <h2>Identité du modèle</h2>
                  <p>Informations affichées dans l’en-tête du PDF.</p>
                </div>
              </div>

              <div className={styles.twoColumns}>
                <label>
                  <span>Nom du modèle</span>
                  <input
                    value={form.name}
                    maxLength={120}
                    required
                    onChange={(event) => setField("name", event.target.value)}
                  />
                </label>
                <label>
                  <span>Nom de l’émetteur</span>
                  <input
                    value={form.issuerName}
                    maxLength={160}
                    required
                    onChange={(event) =>
                      setField("issuerName", event.target.value)
                    }
                  />
                </label>
              </div>

              <div className={styles.assetGrid}>
                <label className={styles.assetField}>
                  <span><ImagePlus size={16} /> Logo</span>
                  <small>PNG ou JPEG, affiché dans l’en-tête du PDF.</small>
                  <input type="file" accept="image/*" onChange={(event) => void selectAsset(event.target.files?.[0], setLogo)} />
                  {logo && <b>{logo.name}</b>}
                  {!logo && templateQuery.data?.logoUrl && <img src={templateQuery.data.logoUrl} alt="Logo actuel" />}
                </label>
                <label className={styles.assetField}>
                  <span><ImagePlus size={16} /> Image de première page</span>
                  <small>Visuel horizontal placé avant les informations client.</small>
                  <input type="file" accept="image/*" onChange={(event) => void selectAsset(event.target.files?.[0], setCover)} />
                  {cover && <b>{cover.name}</b>}
                  {!cover && templateQuery.data?.coverImageUrl && <img src={templateQuery.data.coverImageUrl} alt="Image de couverture actuelle" />}
                </label>
              </div>

              <label>
                <span>Adresse</span>
                <textarea
                  rows={2}
                  value={form.issuerAddress}
                  maxLength={500}
                  required
                  onChange={(event) =>
                    setField("issuerAddress", event.target.value)
                  }
                />
              </label>

              <div className={styles.twoColumns}>
                <label>
                  <span>E-mail</span>
                  <input
                    type="email"
                    value={form.issuerEmail}
                    maxLength={200}
                    required
                    onChange={(event) =>
                      setField("issuerEmail", event.target.value)
                    }
                  />
                </label>
                <label>
                  <span>Téléphone</span>
                  <input
                    value={form.issuerPhone}
                    maxLength={60}
                    required
                    onChange={(event) =>
                      setField("issuerPhone", event.target.value)
                    }
                  />
                </label>
              </div>

              <div className={styles.twoColumns}>
                <label>
                  <span>SIRET / immatriculation</span>
                  <input
                    value={form.issuerRegistration}
                    maxLength={120}
                    onChange={(event) =>
                      setField("issuerRegistration", event.target.value)
                    }
                  />
                </label>
                <label>
                  <span>Couleur du document</span>
                  <span className={styles.colorField}>
                    <input
                      type="color"
                      value={form.accentColor}
                      onChange={(event) =>
                        setField("accentColor", event.target.value.toUpperCase())
                      }
                    />
                    <input
                      value={form.accentColor}
                      pattern="^#[0-9A-Fa-f]{6}$"
                      required
                      onChange={(event) =>
                        setField("accentColor", event.target.value)
                      }
                    />
                  </span>
                </label>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <span>2</span>
                <div>
                  <h2>Contenu par défaut</h2>
                  <p>
                    Utilisez <code>{"{{client}}"}</code> pour insérer
                    automatiquement le nom du lead.
                  </p>
                </div>
              </div>

              <label>
                <span>Objet</span>
                <input
                  value={form.defaultSubject}
                  maxLength={180}
                  required
                  onChange={(event) =>
                    setField("defaultSubject", event.target.value)
                  }
                />
              </label>

              <label>
                <span>Introduction</span>
                <textarea
                  rows={3}
                  value={form.defaultIntroduction}
                  maxLength={1500}
                  onChange={(event) =>
                    setField("defaultIntroduction", event.target.value)
                  }
                />
              </label>

              <div className={styles.threeColumns}>
                <label>
                  <span>Devise</span>
                  <input
                    value={form.currency}
                    pattern="^[A-Za-z]{3}$"
                    maxLength={3}
                    required
                    onChange={(event) =>
                      setField("currency", event.target.value.toUpperCase())
                    }
                  />
                </label>
                <label>
                  <span>TVA par défaut (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={form.defaultTaxRate}
                    required
                    onChange={(event) =>
                      setField("defaultTaxRate", Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  <span>Validité (jours)</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={form.validityDays}
                    required
                    onChange={(event) =>
                      setField("validityDays", Number(event.target.value))
                    }
                  />
                </label>
              </div>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <span>3</span>
                <div>
                  <h2>Lignes par défaut</h2>
                  <p>Elles préremplissent chaque nouveau devis du projet.</p>
                </div>
              </div>

              <div className={styles.linesHeader} aria-hidden="true">
                <span>Description</span>
                <span>Quantité</span>
                <span>Prix HT</span>
                <span />
              </div>
              <div className={styles.lines}>
                {form.defaultLineItems.map((item, index) => (
                  <div className={styles.line} key={`template-line-${index}`}>
                    <input
                      aria-label={`Description ligne ${index + 1}`}
                      value={item.description}
                      maxLength={240}
                      required
                      onChange={(event) =>
                        updateLine(index, "description", event.target.value)
                      }
                    />
                    <input
                      aria-label={`Quantité ligne ${index + 1}`}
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
                    <input
                      aria-label={`Prix ligne ${index + 1}`}
                      type="number"
                      min={0}
                      max={999999999}
                      step="0.01"
                      value={item.unitPriceHt}
                      required
                      onChange={(event) =>
                        updateLine(index, "unitPriceHt", event.target.value)
                      }
                    />
                    <button
                      type="button"
                      aria-label={`Supprimer la ligne ${index + 1}`}
                      disabled={form.defaultLineItems.length === 1}
                      onClick={() =>
                        setField(
                          "defaultLineItems",
                          form.defaultLineItems.filter(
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
                disabled={form.defaultLineItems.length >= 20}
                onClick={() =>
                  setField("defaultLineItems", [
                    ...form.defaultLineItems,
                    { ...EMPTY_LINE },
                  ])
                }
              >
                <Plus size={15} />
                Ajouter une ligne
              </button>
            </section>

            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <span>4</span>
                <div>
                  <h2>Conditions et pied de page</h2>
                  <p>Mentions réutilisées sur chaque document.</p>
                </div>
              </div>
              <label>
                <span>Conditions</span>
                <textarea
                  rows={3}
                  value={form.defaultTerms}
                  maxLength={2000}
                  onChange={(event) =>
                    setField("defaultTerms", event.target.value)
                  }
                />
              </label>
              <label>
                <span>Pied de page</span>
                <textarea
                  rows={2}
                  value={form.footerText}
                  maxLength={800}
                  onChange={(event) =>
                    setField("footerText", event.target.value)
                  }
                />
              </label>
            </section>

            {saveTemplate.error && (
              <div className={styles.errorBanner} role="alert">
                <AlertCircle size={18} />
                {getQuoteApiErrorMessage(
                  saveTemplate.error,
                  "Le modèle n’a pas pu être sauvegardé.",
                )}
              </div>
            )}

            {assetError && (
              <div className={styles.errorBanner} role="alert">
                <AlertCircle size={18} />
                {assetError}
              </div>
            )}

            {saved && (
              <div className={styles.successBanner} role="status">
                <CheckCircle2 size={18} />
                Le modèle de ce projet est enregistré.
              </div>
            )}

            <footer className={styles.actions}>
              <button type="submit" disabled={saveTemplate.isPending}>
                {saveTemplate.isPending ? (
                  <LoaderCircle className={styles.spinner} size={16} />
                ) : (
                  <Save size={16} />
                )}
                {saveTemplate.isPending
                  ? "Enregistrement…"
                  : "Enregistrer le modèle"}
              </button>
            </footer>
          </main>

          {isPreviewOpen && (
            <button
              type="button"
              className={styles.previewBackdrop}
              aria-label="Fermer la prévisualisation"
              onClick={() => setIsPreviewOpen(false)}
            />
          )}
          <aside
            className={`${styles.preview} ${
              isPreviewOpen ? styles.previewExpanded : ""
            } ${coverPreviewUrl ? styles.hasCover : ""}`}
          >
            <div className={styles.previewHeading}>
              <div>
                <span>{isPreviewOpen ? "Prévisualisation du modèle" : "Aperçu"}</span>
                <small>Le PDF final reprendra cette identité.</small>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewOpen((current) => !current)}
              >
                {isPreviewOpen ? <X size={15} /> : <Eye size={15} />}
                {isPreviewOpen ? "Fermer" : "Prévisualiser"}
              </button>
            </div>
            {coverPreviewUrl && (
              <article className={`${styles.paper} ${styles.coverPage}`}>
                  <img
                    className={styles.paperFirstPage}
                    src={coverPreviewUrl}
                    alt="Première page du devis"
                  />
                  <span className={styles.pageBadge}>Page 1 · Couverture</span>
              </article>
            )}
            <article className={`${styles.paper} ${styles.documentPage}`}>
              {coverPreviewUrl && (
                <span className={styles.pageBadge}>Page 2 · Devis</span>
              )}
              <span
                className={styles.paperAccent}
                style={{ background: form.accentColor }}
              />
              <header>
                <div className={styles.issuerPreview}>
                  {logoPreviewUrl && (
                    <img
                      className={styles.paperLogo}
                      src={logoPreviewUrl}
                      alt="Logo du modèle"
                    />
                  )}
                  <strong>{form.issuerName || "Votre entreprise"}</strong>
                  <small>{form.issuerAddress || "Adresse de l’émetteur"}</small>
                  <small>{form.issuerEmail || "contact@entreprise.fr"}</small>
                </div>
                <div>
                  <b style={{ color: form.accentColor }}>DEVIS</b>
                  <small>DEV-AAAA-XXXXXXXX</small>
                </div>
              </header>
              <section className={styles.customerPreview}>
                <small>DESTINATAIRE</small>
                <strong>Nom du client</strong>
                <span>client@exemple.fr</span>
              </section>
              <h3>
                {form.defaultSubject.replaceAll("{{client}}", "Nom du client")}
              </h3>
              <div className={styles.previewLines}>
                {form.defaultLineItems.slice(0, 4).map((item, index) => (
                  <span key={`preview-${index}`}>
                    <small>{item.description || "Prestation"}</small>
                    <strong>
                      {formatMoney(
                        item.quantity * item.unitPriceHt,
                        form.currency,
                      )}
                    </strong>
                  </span>
                ))}
              </div>
              <div className={styles.previewTotal}>
                <small>Total TTC</small>
                <strong style={{ color: form.accentColor }}>
                  {formatMoney(previewTotal, form.currency)}
                </strong>
              </div>
            </article>
          </aside>
        </form>
      )}
    </section>
  );
}
