import {
  AlertCircle,
  Blocks,
  Braces,
  Check,
  CheckCircle2,
  ChevronLeft,
  Code2,
  Copy,
  Eye,
  FileUp,
  History,
  Image,
  Layers3,
  LayoutTemplate,
  Link2,
  LoaderCircle,
  Mail,
  Monitor,
  PanelRight,
  Plus,
  Redo2,
  Save,
  Settings2,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  type ChangeEvent,
  type CSSProperties,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import type { Editor } from "grapesjs";
import "grapesjs/dist/css/grapes.min.css";
import { useProject } from "@/app/providers/useProject";
import { getMailApiErrorMessage } from "@/features/mail-account/api/mailAccount.api";
import {
  useImportMailTemplate,
  useMailTemplate,
  useSaveMailTemplate,
} from "@/features/mail-templates/api/mailTemplate.queries";
import { extractMailTemplateTokens } from "@/features/mail-templates/lib/mailTemplateRenderer";
import type {
  MailTemplateKind,
  MailTemplateVariable,
  MailTemplateVariableType,
  SaveMailTemplateInput,
} from "@/features/mail-templates/model/mailTemplate.types";
import styles from "./MailTemplateSettingsPage.module.css";

type LeftPanel = "blocks" | "layers";
type RightPanel = "styles" | "settings" | "variables";
type DeviceName = "Desktop" | "Tablet" | "Mobile";
type StudioMode = "simple" | "advanced";
type Notice = { type: "success" | "error"; message: string } | null;

const VARIABLE_TYPES: Array<{
  value: MailTemplateVariableType;
  label: string;
}> = [
  { value: "text", label: "Texte court" },
  { value: "textarea", label: "Texte long" },
  { value: "url", label: "Lien / URL" },
  { value: "email", label: "Adresse e-mail" },
  { value: "number", label: "Nombre" },
  { value: "date", label: "Date" },
];

const EMPTY_VARIABLE: MailTemplateVariable = {
  key: "",
  label: "",
  type: "text",
  required: true,
  defaultValue: "",
};

const QUICK_VARIABLES: MailTemplateVariable[] = [
  { key: "client_name", label: "Nom du client", type: "text", required: true, defaultValue: "" },
  { key: "quote_number", label: "Numéro du devis", type: "text", required: true, defaultValue: "" },
  { key: "public_url", label: "Lien du devis", type: "url", required: true, defaultValue: "" },
  { key: "issuer_name", label: "Nom de l’expéditeur", type: "text", required: true, defaultValue: "" },
];

const KIND_COPY: Record<
  MailTemplateKind,
  {
    label: string;
    name: string;
    subject: string;
    headline: string;
    intro: string;
    cta: string;
  }
> = {
  quote: {
    label: "Envoi de devis",
    name: "Template devis",
    subject: "Votre devis {{quote_number}}",
    headline: "Votre proposition est prête.",
    intro:
      "Bonjour {{client_name}}, nous avons préparé une proposition adaptée à votre projet.",
    cta: "Consulter mon devis",
  },
  followup: {
    label: "Relance commerciale",
    name: "Template relance",
    subject: "Avez-vous consulté le devis {{quote_number}} ?",
    headline: "Un petit mot pour votre projet.",
    intro:
      "Bonjour {{client_name}}, avez-vous eu le temps de consulter notre proposition ?",
    cta: "Revoir la proposition",
  },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function variableKeyFromLabel(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);
}

function createStarterTemplate(kind: MailTemplateKind): string {
  const copy = KIND_COPY[kind];
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3ef;padding:40px 16px;font-family:Arial,sans-serif;">
      <tr><td align="center">
        <table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 12px 36px rgba(12,42,29,.10);">
          <tr><td style="height:8px;background:#08734b;"></td></tr>
          <tr><td style="padding:38px 42px 20px;">
            <p style="margin:0 0 28px;color:#08734b;font-size:12px;font-weight:bold;letter-spacing:1.4px;text-transform:uppercase;">MONETIQ FLOW</p>
            <h1 style="margin:0 0 18px;color:#10231a;font-size:38px;line-height:1.1;letter-spacing:-1px;">${escapeHtml(copy.headline)}</h1>
            <p style="margin:0 0 14px;color:#526159;font-size:16px;line-height:1.7;">${escapeHtml(copy.intro)}</p>
            <p style="margin:0 0 26px;color:#526159;font-size:16px;line-height:1.7;">Vous pouvez consulter le document, le télécharger et nous transmettre votre décision en ligne.</p>
            <a href="{{public_url}}" style="display:inline-block;padding:15px 22px;background:#08734b;color:#ffffff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:bold;">${escapeHtml(copy.cta)}</a>
          </td></tr>
          <tr><td style="padding:20px 42px 38px;">
            <div style="height:1px;background:#e4ebe6;margin-bottom:22px;"></div>
            <p style="margin:0;color:#839087;font-size:12px;line-height:1.6;">Envoyé par {{issuer_name}}<br>Référence : {{quote_number}}</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  `.trim();
}

function extractEditorSource(html: string): {
  components: string;
  css: string;
} {
  if (typeof DOMParser === "undefined") return { components: html, css: "" };
  const hasDocumentShell = /<(?:html|head|body)\b/i.test(html);
  const hasStyleElement = /<style\b/i.test(html);

  // Email fragments generally rely on inline styles. Keeping the raw fragment
  // avoids a browser parsing pass that can rearrange table-based email markup.
  if (!hasDocumentShell && !hasStyleElement) {
    return { components: html, css: "" };
  }

  const document = new DOMParser().parseFromString(html, "text/html");
  const css = Array.from(document.querySelectorAll("style"))
    .map((style) => style.textContent ?? "")
    .join("\n");
  document.querySelectorAll("style").forEach((style) => style.remove());
  return { components: document.body.innerHTML || html, css };
}

function exportEditorHtml(editor: Editor): string {
  const inlinedHtml = editor.runCommand("gjs-get-inlined-html") as unknown;
  if (typeof inlinedHtml === "string" && inlinedHtml.trim()) {
    if (/^\s*(?:<!doctype|<html)/i.test(inlinedHtml)) return inlinedHtml;
    return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0;padding:0;">${inlinedHtml}</body>
</html>`;
  }

  const html = editor.getHtml({ cleanId: true });
  const css = editor.getCss() ?? "";
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>${css}</style>
</head>
<body style="margin:0;padding:0;">${html}</body>
</html>`;
}

function htmlToPlainText(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const document = new DOMParser().parseFromString(html, "text/html");
  return (document.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

function addBusinessBlocks(editor: Editor) {
  const blocks = editor.BlockManager;
  const category = { id: "monetiq", label: "Blocs Monetiq Flow", open: true };
  const structure = { id: "structure", label: "Mise en page", open: true };

  blocks.add("mf-hero", {
    label:
      "<span class='mf-block-icon'>Aa</span><strong>En-tête premium</strong><small>Titre et introduction</small>",
    category,
    content: `<table role="presentation" width="100%"><tr><td style="padding:38px;background:#0b2c20;border-radius:16px;color:#fff;"><p style="margin:0 0 12px;color:#76d9b0;font-size:12px;font-weight:bold;letter-spacing:1px;">NOUVELLE PROPOSITION</p><h1 style="margin:0 0 14px;font-size:36px;line-height:1.15;">Une offre pensée pour {{client_name}}</h1><p style="margin:0;color:#d3e7dc;font-size:16px;line-height:1.65;">Présentez ici la valeur essentielle de votre proposition.</p></td></tr></table>`,
  });
  blocks.add("mf-quote-cta", {
    label:
      "<span class='mf-block-icon'>↗</span><strong>Bouton devis</strong><small>Lien public automatique</small>",
    category,
    content: `<table role="presentation" width="100%"><tr><td align="center" style="padding:22px;"><a href="{{public_url}}" style="display:inline-block;padding:15px 24px;background:#08734b;color:#fff;text-decoration:none;border-radius:10px;font-family:Arial,sans-serif;font-weight:bold;">Consulter le devis</a></td></tr></table>`,
  });
  blocks.add("mf-summary", {
    label:
      "<span class='mf-block-icon'>#</span><strong>Référence devis</strong><small>Numéro et contexte</small>",
    category,
    content: `<table role="presentation" width="100%" style="background:#f2f7f4;border:1px solid #dce9e1;border-radius:12px;"><tr><td style="padding:18px 20px;"><p style="margin:0 0 5px;color:#6b7e73;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Votre référence</p><p style="margin:0;color:#13291e;font-size:17px;font-weight:bold;">{{quote_number}}</p></td></tr></table>`,
  });
  blocks.add("mf-signature", {
    label:
      "<span class='mf-block-icon'>✦</span><strong>Signature</strong><small>Émetteur dynamique</small>",
    category,
    content: `<div style="padding:20px 0;font-family:Arial,sans-serif;"><p style="margin:0 0 5px;color:#596a61;font-size:14px;">Bien cordialement,</p><p style="margin:0;color:#13291e;font-size:15px;font-weight:bold;">{{issuer_name}}</p></div>`,
  });
  blocks.add("mf-highlight", {
    label:
      "<span class='mf-block-icon'>✓</span><strong>Point fort</strong><small>Argument commercial</small>",
    category,
    content: `<table role="presentation" width="100%"><tr><td width="42" valign="top"><div style="width:32px;height:32px;line-height:32px;text-align:center;background:#dff5e9;color:#08734b;border-radius:50%;font-weight:bold;">✓</div></td><td><h3 style="margin:2px 0 7px;color:#13291e;font-size:16px;">Un bénéfice clé</h3><p style="margin:0;color:#66756d;font-size:14px;line-height:1.6;">Expliquez clairement ce que votre client gagne.</p></td></tr></table>`,
  });
  blocks.add("mf-two-columns", {
    label:
      "<span class='mf-block-icon'>Ⅱ</span><strong>2 colonnes</strong><small>Contenus côte à côte</small>",
    category: structure,
    content: `<table role="presentation" width="100%"><tr><td width="50%" valign="top" style="padding:12px;background:#f4f7f5;"><h3 style="margin:0 0 8px;">Colonne 1</h3><p style="margin:0;line-height:1.6;">Déposez votre contenu ici.</p></td><td width="16"></td><td width="50%" valign="top" style="padding:12px;background:#f4f7f5;"><h3 style="margin:0 0 8px;">Colonne 2</h3><p style="margin:0;line-height:1.6;">Déposez votre contenu ici.</p></td></tr></table>`,
  });
  blocks.add("mf-spacer", {
    label:
      "<span class='mf-block-icon'>↕</span><strong>Espacement</strong><small>Respiration verticale</small>",
    category: structure,
    content: `<div style="height:36px;line-height:36px;font-size:1px;">&nbsp;</div>`,
  });
}

export default function MailTemplateSettingsPage() {
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const [kind, setKind] = useState<MailTemplateKind>("quote");
  const [studioMode, setStudioMode] = useState<StudioMode>("simple");
  const templateQuery = useMailTemplate(projectId || undefined, kind);
  const saveTemplate = useSaveMailTemplate(projectId, kind);
  const importTemplate = useImportMailTemplate(projectId, kind);
  const [form, setForm] = useState<SaveMailTemplateInput>({
    name: KIND_COPY.quote.name,
    subject: KIND_COPY.quote.subject,
    htmlContent: createStarterTemplate("quote"),
    textContent: "",
    variables: [],
  });
  const [variables, setVariables] = useState<MailTemplateVariable[]>([]);
  const [variableDraft, setVariableDraft] =
    useState<MailTemplateVariable>(EMPTY_VARIABLE);
  const [leftPanel, setLeftPanel] = useState<LeftPanel>("blocks");
  const [rightPanel, setRightPanel] = useState<RightPanel>("styles");
  const [device, setDevice] = useState<DeviceName>("Desktop");
  const [selectedLabel, setSelectedLabel] = useState("Aucun bloc sélectionné");
  const [blockSearch, setBlockSearch] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState("");
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [sourceHtml, setSourceHtml] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [copiedVariable, setCopiedVariable] = useState<string | null>(null);

  const editorHostRef = useRef<HTMLDivElement>(null);
  const blocksRef = useRef<HTMLDivElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);
  const stylesRef = useRef<HTMLDivElement>(null);
  const traitsRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const hydratingRef = useRef(false);
  const loadedKeyRef = useRef<string | null>(null);

  const loadHtmlIntoEditor = (html: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    hydratingRef.current = true;
    const source = extractEditorSource(html);

    // Clear the previous template first. Calling setStyle after setComponents
    // would erase inline styles parsed from the imported email.
    editor.setStyle("");
    editor.setComponents(source.components);
    if (source.css.trim()) editor.addStyle(source.css);
    editor.UndoManager.clear();
    setIsDirty(false);
    window.setTimeout(() => {
      hydratingRef.current = false;
    }, 0);
  };

  useEffect(() => {
    if (
      !editorHostRef.current ||
      !blocksRef.current ||
      !layersRef.current ||
      !stylesRef.current ||
      !traitsRef.current
    )
      return;

    let disposed = false;
    let editor: Editor | null = null;

    const initializeEditor = async () => {
      try {
        const [grapesjsModule, newsletterModule, localeModule] =
          await Promise.all([
            import("grapesjs"),
            import("grapesjs-preset-newsletter"),
            import("grapesjs/locale/fr.mjs"),
          ]);

        if (
          disposed ||
          !editorHostRef.current ||
          !blocksRef.current ||
          !layersRef.current ||
          !stylesRef.current ||
          !traitsRef.current
        ) {
          return;
        }

        editor = grapesjsModule.default.init({
          container: editorHostRef.current,
          height: "100%",
          width: "auto",
          fromElement: false,
          storageManager: false,
          plugins: [newsletterModule.default],
          i18n: { locale: "fr", messages: { fr: localeModule.default } },
          panels: { defaults: [] },
          blockManager: { appendTo: blocksRef.current },
          layerManager: { appendTo: layersRef.current },
          traitManager: { appendTo: traitsRef.current },
          styleManager: {
            appendTo: stylesRef.current,
            sectors: [
              {
                name: "Dimensions",
                open: true,
                buildProps: [
                  "width",
                  "max-width",
                  "min-height",
                  "margin",
                  "padding",
                ],
              },
              {
                name: "Typographie",
                open: true,
                buildProps: [
                  "font-family",
                  "font-size",
                  "font-weight",
                  "letter-spacing",
                  "color",
                  "line-height",
                  "text-align",
                  "text-decoration",
                ],
              },
              {
                name: "Décoration",
                open: false,
                buildProps: [
                  "background-color",
                  "border",
                  "border-radius",
                  "box-shadow",
                  "opacity",
                ],
              },
            ],
          },
          deviceManager: {
            devices: [
              { id: "desktop", name: "Desktop", width: "" },
              {
                id: "tablet",
                name: "Tablet",
                width: "768px",
                widthMedia: "992px",
              },
              {
                id: "mobile",
                name: "Mobile",
                width: "390px",
                widthMedia: "480px",
              },
            ],
          },
          canvas: { styles: [] },
        });

        addBusinessBlocks(editor);
        editorRef.current = editor;

        editor.onReady(() => {
          if (disposed || !editor) return;
          setIsReady(true);
          editor.setDevice("Desktop");
        });
        editor.on("update", () => {
          if (!hydratingRef.current) setIsDirty(true);
        });
        editor.on("component:selected", (component) => {
          const customName = component.getName?.();
          const tagName = component.get("tagName") as string | undefined;
          setSelectedLabel(customName || tagName || "Bloc sélectionné");
        });
        editor.on("component:deselected", () =>
          setSelectedLabel("Aucun bloc sélectionné"),
        );
      } catch {
        if (!disposed) {
          setNotice({
            type: "error",
            message:
              "Le moteur du studio n’a pas pu être chargé. Rechargez la page pour réessayer.",
          });
        }
      }
    };

    void initializeEditor();

    return () => {
      disposed = true;
      editor?.destroy();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isReady || !templateQuery.isFetched) return;
    const template = templateQuery.data;
    const loadKey = `${kind}:${template?.updatedAt ?? "new"}`;
    if (loadedKeyRef.current === loadKey) return;
    loadedKeyRef.current = loadKey;

    const nextHtml = template?.htmlContent || createStarterTemplate(kind);
    setForm({
      name: template?.name ?? KIND_COPY[kind].name,
      subject: template?.subject ?? KIND_COPY[kind].subject,
      htmlContent: nextHtml,
      textContent: template?.textContent ?? "",
      variables: template?.variables ?? [],
    });
    setVariables(template?.variables ?? []);
    loadHtmlIntoEditor(nextHtml);
  }, [isReady, kind, templateQuery.data, templateQuery.isFetched]);

  useEffect(() => {
    const query = blockSearch.trim().toLowerCase();
    const blocks =
      blocksRef.current?.querySelectorAll<HTMLElement>(".gjs-block");
    blocks?.forEach((block) => {
      block.style.display =
        !query || block.textContent?.toLowerCase().includes(query)
          ? ""
          : "none";
    });
  }, [blockSearch, isReady]);

  const getCurrentHtml = () => {
    const editor = editorRef.current;
    return editor ? exportEditorHtml(editor) : form.htmlContent;
  };

  const handleSave = async (): Promise<boolean> => {
    if (!projectId || !editorRef.current || saveTemplate.isPending)
      return false;
    const htmlContent = getCurrentHtml();
    if (htmlContent.length > 80_000) {
      setNotice({
        type: "error",
        message:
          "Le modèle dépasse 80 000 caractères. Réduisez les styles ou le contenu.",
      });
      return false;
    }
    try {
      setNotice(null);
      const savedTemplate = await saveTemplate.mutateAsync({
        name: form.name.trim() || KIND_COPY[kind].name,
        subject: form.subject.trim() || KIND_COPY[kind].subject,
        htmlContent,
        textContent: form.textContent?.trim() || htmlToPlainText(htmlContent),
        variables,
      });
      setForm({
        name: savedTemplate.name,
        subject: savedTemplate.subject,
        htmlContent: savedTemplate.htmlContent,
        textContent: savedTemplate.textContent ?? "",
        variables: savedTemplate.variables,
      });
      setVariables(savedTemplate.variables);
      setIsDirty(false);
      setNotice({
        type: "success",
        message: "Modèle enregistré et prêt à être utilisé.",
      });
      return true;
    } catch (error) {
      setNotice({
        type: "error",
        message: getMailApiErrorMessage(
          error,
          "Le modèle n’a pas pu être enregistré.",
        ),
      });
      return false;
    }
  };

  const handleKindChange = async (nextKind: MailTemplateKind) => {
    if (nextKind === kind) return;
    if (isDirty && !(await handleSave())) return;
    setKind(nextKind);
    setNotice(null);
    loadedKeyRef.current = null;
  };

  useEffect(() => {
    const saveShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", saveShortcut);
    return () => window.removeEventListener("keydown", saveShortcut);
  });

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !projectId) return;
    try {
      setNotice(null);
      const imported = await importTemplate.mutateAsync(file);
      setForm({
        name: imported.name,
        subject: imported.subject,
        htmlContent: imported.htmlContent,
        textContent: imported.textContent ?? "",
        variables: imported.variables,
      });
      setVariables(imported.variables);
      loadHtmlIntoEditor(imported.htmlContent);
      setNotice({
        type: "success",
        message: `${file.name} a été importé dans le studio.`,
      });
    } catch (error) {
      setNotice({
        type: "error",
        message: getMailApiErrorMessage(
          error,
          "L’import du fichier HTML a échoué.",
        ),
      });
    }
  };

  const changeDevice = (nextDevice: DeviceName) => {
    setDevice(nextDevice);
    editorRef.current?.setDevice(nextDevice);
  };

  const openCodeEditor = () => {
    setSourceHtml(getCurrentHtml());
    setIsCodeOpen(true);
  };

  const openPreview = () => {
    setPreviewContent(getCurrentHtml());
    setIsPreviewOpen(true);
  };

  const applySourceCode = () => {
    loadHtmlIntoEditor(sourceHtml);
    setIsDirty(true);
    setIsCodeOpen(false);
    setNotice({
      type: "success",
      message: "Le code HTML a été appliqué au canvas.",
    });
  };

  const copyVariable = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedVariable(token);
      window.setTimeout(() => setCopiedVariable(null), 1500);
    } catch {
      setNotice({
        type: "error",
        message: `Copiez manuellement la variable ${token}.`,
      });
    }
  };

  const createVariable = () => {
    const nextVariable = {
      ...variableDraft,
      key: variableDraft.key.trim(),
      label: variableDraft.label.trim(),
      defaultValue: variableDraft.defaultValue.trim(),
    };
    if (!/^[a-z][a-z0-9_]{1,49}$/.test(nextVariable.key)) {
      setNotice({
        type: "error",
        message:
          "La clé doit commencer par une lettre et contenir au moins 2 caractères, sans espace.",
      });
      return;
    }
    if (!nextVariable.label) {
      setNotice({
        type: "error",
        message: "Ajoutez un libellé à la variable.",
      });
      return;
    }
    if (variables.some((variable) => variable.key === nextVariable.key)) {
      setNotice({
        type: "error",
        message: "Cette clé de variable existe déjà.",
      });
      return;
    }

    setVariables((current) => [...current, nextVariable]);
    setVariableDraft(EMPTY_VARIABLE);
    setIsDirty(true);
    setNotice({
      type: "success",
      message: `Variable {{${nextVariable.key}}} créée. Insérez-la maintenant dans le modèle.`,
    });
  };

  const insertVariable = async (
    variable: MailTemplateVariable,
    destination: "content" | "link",
  ) => {
    const editor = editorRef.current;
    const selected = editor?.getSelected();
    const token = `{{${variable.key}}}`;

    if (!editor || !selected) {
      await copyVariable(token);
      setNotice({
        type: "success",
        message: `${token} copié. Sélectionnez un texte ou un bouton pour l’insérer directement.`,
      });
      return;
    }

    if (destination === "link") {
      const selectedTag = String(selected.get("tagName") ?? "").toLowerCase();
      const nestedLink = selectedTag === "a" ? selected : selected.find("a")[0];
      if (!nestedLink) {
        setNotice({
          type: "error",
          message:
            "Sélectionnez précisément un bouton ou un lien dans le canvas.",
        });
        return;
      }
      nestedLink.addAttributes({ href: token });
      setIsDirty(true);
      setNotice({
        type: "success",
        message: `${token} est maintenant le lien du bouton.`,
      });
      return;
    }

    selected.append(token);
    setIsDirty(true);
    setNotice({
      type: "success",
      message: `${token} a été inséré dans le bloc sélectionné.`,
    });
  };

  const deleteVariable = (variable: MailTemplateVariable) => {
    const usedKeys = extractMailTemplateTokens(
      form.subject,
      getCurrentHtml(),
      form.textContent,
    );
    if (usedKeys.includes(variable.key)) {
      setNotice({
        type: "error",
        message: `Retirez d’abord {{${variable.key}}} du sujet, du visuel ou de la version texte.`,
      });
      return;
    }
    setVariables((current) =>
      current.filter((item) => item.key !== variable.key),
    );
    setIsDirty(true);
  };

  const loading = templateQuery.isLoading || !isReady;

  return (
    <section className={styles.studio} data-mode={studioMode}>
      <header className={styles.topbar}>
        <div className={styles.topbarIdentity}>
          <Link
            to="/commercial/settings/quotes"
            className={styles.backButton}
            aria-label="Retour aux paramètres"
          >
            <ChevronLeft size={18} />
          </Link>
          <div className={styles.studioMark}>
            <Sparkles size={17} />
          </div>
          <div>
            <div className={styles.titleLine}>
              <h1>Mail Studio</h1>
              <span>PRO</span>
            </div>
            <p>{currentProject?.name ?? "Projet actif"}</p>
          </div>
        </div>

        <div className={styles.documentMeta}>
          <input
            value={form.name}
            onChange={(event) => {
              setForm((current) => ({ ...current, name: event.target.value }));
              setIsDirty(true);
            }}
            aria-label="Nom du modèle"
          />
          <div className={styles.saveState} data-dirty={isDirty}>
            <span />
            {isDirty ? "Modifications non enregistrées" : "Tout est enregistré"}
          </div>
        </div>

        <div className={styles.topbarActions}>
          {studioMode === "advanced" && (
            <>
              <label className={styles.iconAction} title="Importer un fichier HTML">
                {importTemplate.isPending ? (
                  <LoaderCircle className={styles.spin} size={17} />
                ) : (
                  <FileUp size={17} />
                )}
                <input
                  type="file"
                  accept=".html,.htm,text/html"
                  onChange={handleImport}
                />
              </label>
              <button
                type="button"
                className={styles.iconAction}
                onClick={openCodeEditor}
                title="Modifier le code HTML"
              >
                <Code2 size={17} />
              </button>
            </>
          )}
          <button
            type="button"
            className={styles.previewButton}
            onClick={openPreview}
          >
            <Eye size={17} />
            Prévisualiser
          </button>
          <button
            type="button"
            className={styles.saveButton}
            onClick={() => void handleSave()}
            disabled={!projectId || saveTemplate.isPending}
          >
            {saveTemplate.isPending ? (
              <LoaderCircle className={styles.spin} size={17} />
            ) : (
              <Save size={17} />
            )}
            Enregistrer
          </button>
        </div>
      </header>

      <div className={styles.subjectBar}>
        <div className={styles.kindSwitch}>
          {(["quote", "followup"] as MailTemplateKind[]).map((item) => (
            <button
              key={item}
              type="button"
              data-active={kind === item}
              onClick={() => void handleKindChange(item)}
            >
              {item === "quote" ? (
                <LayoutTemplate size={15} />
              ) : (
                <History size={15} />
              )}
              {KIND_COPY[item].label}
            </button>
          ))}
        </div>
        <label className={styles.subjectField}>
          <Mail size={15} />
          <span>Objet</span>
          <input
            value={form.subject}
            onChange={(event) => {
              setForm((current) => ({
                ...current,
                subject: event.target.value,
              }));
              setIsDirty(true);
            }}
            placeholder="Objet de l’e-mail"
          />
        </label>
        <div className={styles.historyActions}>
          <button
            type="button"
            onClick={() => editorRef.current?.UndoManager.undo()}
            title="Annuler"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => editorRef.current?.UndoManager.redo()}
            title="Rétablir"
          >
            <Redo2 size={16} />
          </button>
        </div>
      </div>

      {studioMode === "simple" && (
        <div className={styles.simpleToolbar}>
          <div className={styles.simpleIntro}>
            <Sparkles size={16} />
            <span><strong>Édition simplifiée</strong><small>Double-cliquez sur un texte pour le modifier. Sélectionnez un texte ou un bouton avant d’insérer une donnée.</small></span>
          </div>
          <div className={styles.quickVariables}>
            <span>Insérer :</span>
            {QUICK_VARIABLES.map((variable) => (
              <button
                type="button"
                key={variable.key}
                onClick={() => void insertVariable(
                  variable,
                  variable.type === "url" ? "link" : "content",
                )}
              >
                {variable.type === "url" ? <Link2 size={12} /> : <Braces size={12} />}
                {variable.label}
              </button>
            ))}
          </div>
          <button type="button" className={styles.advancedModeButton} onClick={() => setStudioMode("advanced")}>
            <Settings2 size={14} /> Mode avancé
          </button>
        </div>
      )}

      {studioMode === "advanced" && (
        <div className={styles.advancedBanner}>
          <span><Settings2 size={14} /> Mode avancé : blocs, styles, variables personnalisées et code HTML.</span>
          <button type="button" onClick={() => setStudioMode("simple")}>Revenir au mode simple</button>
        </div>
      )}

      {notice && (
        <div className={styles.notice} data-type={notice.type} role="status">
          {notice.type === "success" ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fermer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <div className={styles.workspace}>
        <aside className={styles.leftRail}>
          <div className={styles.panelTabs}>
            <button
              type="button"
              data-active={leftPanel === "blocks"}
              onClick={() => setLeftPanel("blocks")}
            >
              <Blocks size={16} /> Blocs
            </button>
            <button
              type="button"
              data-active={leftPanel === "layers"}
              onClick={() => setLeftPanel("layers")}
            >
              <Layers3 size={16} /> Calques
            </button>
          </div>
          <div className={styles.paletteIntro}>
            <strong>
              {leftPanel === "blocks"
                ? "Construire le message"
                : "Structure du modèle"}
            </strong>
            <span>
              {leftPanel === "blocks"
                ? "Glissez un bloc sur le canvas"
                : "Sélectionnez et réordonnez les éléments"}
            </span>
          </div>
          {leftPanel === "blocks" && (
            <div className={styles.blockSearch}>
              <Blocks size={14} />
              <input
                value={blockSearch}
                onChange={(event) => setBlockSearch(event.target.value)}
                placeholder="Rechercher un bloc..."
              />
            </div>
          )}
          <div
            ref={blocksRef}
            className={styles.managerPanel}
            data-visible={leftPanel === "blocks"}
          />
          <div
            ref={layersRef}
            className={styles.managerPanel}
            data-visible={leftPanel === "layers"}
          />
        </aside>

        <main className={styles.canvasArea}>
          <div className={styles.canvasToolbar}>
            <div className={styles.canvasStatus}>
              <span className={styles.liveDot} />
              Canvas interactif
              <small>Double-cliquez sur un texte pour le modifier</small>
            </div>
            <div className={styles.deviceSwitch}>
              {(
                [
                  ["Desktop", Monitor],
                  ["Tablet", Tablet],
                  ["Mobile", Smartphone],
                ] as const
              ).map(([name, Icon]) => (
                <button
                  key={name}
                  type="button"
                  data-active={device === name}
                  onClick={() => changeDevice(name)}
                  title={name}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>
            <span className={styles.zoomLabel}>
              {device === "Desktop" ? "100%" : "Aperçu adaptatif"}
            </span>
          </div>
          <div className={styles.canvasStage}>
            {loading && (
              <div className={styles.loadingOverlay}>
                <div>
                  <LoaderCircle className={styles.spin} size={24} />
                </div>
                <strong>Préparation du studio</strong>
                <span>Chargement de votre modèle...</span>
              </div>
            )}
            <div ref={editorHostRef} className={styles.editorHost} />
          </div>
        </main>

        <aside className={styles.rightRail}>
          <div className={styles.inspectorHeader}>
            <div>
              <span>Inspecteur</span>
              <strong>{selectedLabel}</strong>
            </div>
            <PanelRight size={17} />
          </div>
          <div className={styles.inspectorTabs}>
            <button
              type="button"
              data-active={rightPanel === "styles"}
              onClick={() => setRightPanel("styles")}
            >
              <Settings2 size={15} /> Style
            </button>
            <button
              type="button"
              data-active={rightPanel === "settings"}
              onClick={() => setRightPanel("settings")}
            >
              <SlidersIcon /> Réglages
            </button>
            <button
              type="button"
              data-active={rightPanel === "variables"}
              onClick={() => setRightPanel("variables")}
            >
              <Braces size={15} /> Variables
            </button>
          </div>
          <div
            ref={stylesRef}
            className={styles.managerPanel}
            data-visible={rightPanel === "styles"}
          />
          <div
            ref={traitsRef}
            className={styles.managerPanel}
            data-visible={rightPanel === "settings"}
          />
          <div
            className={styles.variablesPanel}
            data-visible={rightPanel === "variables"}
          >
            <div className={styles.variableIntro}>
              <Sparkles size={17} />
              <div>
                <strong>Variables personnalisées</strong>
                <span>
                  Créez les champs qui seront remplis au moment de chaque envoi.
                </span>
              </div>
            </div>

            <div className={styles.variableBuilder}>
              <div className={styles.variableBuilderTitle}>
                <Plus size={15} />
                <div>
                  <strong>Créer une variable</strong>
                  <span>Elle sera propre à ce modèle.</span>
                </div>
              </div>
              <label>
                Libellé affiché à l’envoi
                <input
                  value={variableDraft.label}
                  onChange={(event) => {
                    const label = event.target.value;
                    setVariableDraft((current) => ({
                      ...current,
                      label,
                      key: current.key || variableKeyFromLabel(label),
                    }));
                  }}
                  placeholder="Destination du voyage"
                />
              </label>
              <label>
                Clé technique
                <div className={styles.variableKeyField}>
                  <span>{"{{"}</span>
                  <input
                    value={variableDraft.key}
                    onChange={(event) =>
                      setVariableDraft((current) => ({
                        ...current,
                        key: variableKeyFromLabel(event.target.value),
                      }))
                    }
                    placeholder="destination"
                  />
                  <span>{"}}"}</span>
                </div>
              </label>
              <div className={styles.variableBuilderGrid}>
                <label>
                  Type de valeur
                  <select
                    value={variableDraft.type}
                    onChange={(event) =>
                      setVariableDraft((current) => ({
                        ...current,
                        type: event.target.value as MailTemplateVariableType,
                      }))
                    }
                  >
                    {VARIABLE_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={styles.variableRequired}>
                  <input
                    type="checkbox"
                    checked={variableDraft.required}
                    onChange={(event) =>
                      setVariableDraft((current) => ({
                        ...current,
                        required: event.target.checked,
                      }))
                    }
                  />
                  Obligatoire
                </label>
              </div>
              <label>
                Valeur par défaut <small>facultative</small>
                <input
                  value={variableDraft.defaultValue}
                  onChange={(event) =>
                    setVariableDraft((current) => ({
                      ...current,
                      defaultValue: event.target.value,
                    }))
                  }
                  placeholder="Préremplie à chaque envoi"
                />
              </label>
              <button
                type="button"
                className={styles.createVariableButton}
                onClick={createVariable}
              >
                <Plus size={14} /> Ajouter au modèle
              </button>
            </div>

            <div className={styles.variableListHeader}>
              <strong>Variables du modèle</strong>
              <span>{variables.length}</span>
            </div>
            {variables.length === 0 && (
              <div className={styles.variableEmpty}>
                Aucune variable. Créez la première pour personnaliser chaque
                envoi.
              </div>
            )}
            {variables.map((variable) => {
              const token = `{{${variable.key}}}`;
              return (
                <div key={variable.key} className={styles.variableCard}>
                  <div className={styles.variableIdentity}>
                    <strong>{variable.label}</strong>
                    <code>{token}</code>
                    <span>
                      {
                        VARIABLE_TYPES.find(
                          (type) => type.value === variable.type,
                        )?.label
                      }
                    </span>
                  </div>
                  <div className={styles.variableActions}>
                    <button
                      type="button"
                      onClick={() => void insertVariable(variable, "content")}
                      title="Insérer dans le bloc sélectionné"
                    >
                      <Braces size={14} />
                    </button>
                    {variable.type === "url" && (
                      <button
                        type="button"
                        onClick={() => void insertVariable(variable, "link")}
                        title="Utiliser comme lien du bouton"
                      >
                        <Link2 size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void copyVariable(token)}
                      title="Copier"
                    >
                      {copiedVariable === token ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteVariable(variable)}
                      title="Supprimer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
            <div className={styles.variableTip}>
              Sélectionnez un texte avant d’utiliser <Braces size={11} />, ou un
              bouton avant d’utiliser <Link2 size={11} />.
            </div>
          </div>
        </aside>
      </div>

      {isPreviewOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Prévisualisation du modèle"
        >
          <div className={styles.previewModal}>
            <header>
              <div>
                <span>Aperçu réel</span>
                <h2>{form.name}</h2>
              </div>
              <div className={styles.previewModalActions}>
                <button
                  type="button"
                  data-active={device === "Desktop"}
                  onClick={() => setDevice("Desktop")}
                >
                  <Monitor size={16} />
                </button>
                <button
                  type="button"
                  data-active={device === "Tablet"}
                  onClick={() => setDevice("Tablet")}
                >
                  <Tablet size={16} />
                </button>
                <button
                  type="button"
                  data-active={device === "Mobile"}
                  onClick={() => setDevice("Mobile")}
                >
                  <Smartphone size={16} />
                </button>
                <button type="button" onClick={() => setIsPreviewOpen(false)}>
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className={styles.previewViewport}>
              <iframe
                title="Aperçu du modèle e-mail"
                srcDoc={previewContent}
                style={
                  {
                    "--preview-width":
                      device === "Desktop"
                        ? "100%"
                        : device === "Tablet"
                          ? "768px"
                          : "390px",
                  } as CSSProperties
                }
              />
            </div>
          </div>
        </div>
      )}

      {isCodeOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Code HTML du modèle"
        >
          <div className={styles.codeModal}>
            <header>
              <div className={styles.codeTitle}>
                <Code2 size={18} />
                <div>
                  <span>Source du modèle</span>
                  <h2>HTML généré</h2>
                </div>
              </div>
              <button type="button" onClick={() => setIsCodeOpen(false)}>
                <X size={18} />
              </button>
            </header>
            <div className={styles.codeNotice}>
              <AlertCircle size={15} /> Toute modification appliquée ici sera
              reconstruite dans le canvas visuel.
            </div>
            <textarea
              value={sourceHtml}
              onChange={(event) => setSourceHtml(event.target.value)}
              spellCheck={false}
            />
            <footer>
              <span>
                {sourceHtml.length.toLocaleString("fr-FR")} / 80 000 caractères
              </span>
              <div>
                <button type="button" onClick={() => setIsCodeOpen(false)}>
                  Annuler
                </button>
                <button type="button" onClick={applySourceCode}>
                  Appliquer au canvas
                </button>
              </div>
            </footer>
          </div>
        </div>
      )}
    </section>
  );
}

function SlidersIcon() {
  return <Image size={15} />;
}
