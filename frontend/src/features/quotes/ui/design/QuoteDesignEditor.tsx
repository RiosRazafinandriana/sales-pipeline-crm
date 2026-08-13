import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Box,
  Boxes,
  Copy,
  Eye,
  Grip,
  GripVertical,
  Heading,
  ImagePlus,
  Magnet,
  Minus,
  Plus,
  Rows3,
  Sigma,
  Slash,
  Text,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Rnd } from "react-rnd";
import {
  QUOTE_CANVAS_HEIGHT,
  QUOTE_CANVAS_WIDTH,
  QUOTE_VARIABLES,
  cloneQuoteDesign,
  createQuoteElement,
} from "../../lib/quoteDesign";
import type {
  QuoteDesign,
  QuoteDesignElement,
  QuoteDesignElementKind,
} from "../../model/quote.types";
import styles from "./QuoteDesignEditor.module.css";

type Props = {
  value: QuoteDesign;
  onChange: (design: QuoteDesign) => void;
};

const TOOLS: Array<{ kind: QuoteDesignElementKind; label: string; icon: typeof Text }> = [
  { kind: "heading", label: "Titre", icon: Heading },
  { kind: "text", label: "Texte", icon: Text },
  { kind: "variable", label: "Variable", icon: Grip },
  { kind: "image", label: "Image", icon: ImagePlus },
  { kind: "box", label: "Bloc", icon: Box },
  { kind: "container", label: "Conteneur", icon: Boxes },
  { kind: "divider", label: "Séparateur", icon: Minus },
  { kind: "line", label: "Ligne libre", icon: Slash },
  { kind: "lineItems", label: "Prestations", icon: Rows3 },
  { kind: "totals", label: "Totaux", icon: Sigma },
  { kind: "signature", label: "Signature", icon: Grip },
];

const HEADING_SIZES = { 1: 40, 2: 32, 3: 26, 4: 22, 5: 18, 6: 16 } as const;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 1.5;
const ZOOM_STEP = 0.1;
const GRID_SIZE = 8;
const SNAP_THRESHOLD = 7;
const PAGE_MARGIN = 55;

type ElementRect = Pick<QuoteDesignElement, "x" | "y" | "width" | "height">;
type SnapResult = ElementRect & { verticalGuide?: number; horizontalGuide?: number };

function elementLabel(element: QuoteDesignElement) {
  if (element.kind === "container") return "Déposez des composants ici";
  if (element.kind === "divider" || element.kind === "line") return "";
  if (element.kind === "lineItems") return "Tableau des prestations";
  if (element.kind === "totals") return "Sous-total HT\nTVA\nTOTAL TTC";
  if (element.kind === "signature") return "BON POUR ACCORD\nDate, nom et signature";
  if (element.kind === "image") return element.src ? <img src={element.src} alt="Élément du devis" draggable={false} /> : "Choisissez une image";
  return element.content;
}

const COLOR_SWATCHES = ["#1F7A5C", "#0F5132", "#1A2420", "#FFFFFF", "#DCE3DF", "#D4A72C", "#C0392B", "#2563EB"];

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const commit = (next: string) => {
    if (/^#[0-9A-Fa-f]{6}$/.test(next)) onChange(next.toUpperCase());
  };
  return (
    <label className={styles.colorField}>
      <span>{label}</span>
      <span className={styles.colorInputs}>
        <input aria-label={`${label} — palette`} type="color" value={value} onChange={(event) => commit(event.target.value)} />
        <input key={value} aria-label={`${label} — code hexadécimal`} defaultValue={value} maxLength={7} onChange={(event) => commit(event.target.value)} onBlur={(event) => { if (!/^#[0-9A-Fa-f]{6}$/.test(event.target.value)) event.target.value = value; }} />
      </span>
      <span className={styles.swatches}>
        {COLOR_SWATCHES.map((color) => <button key={color} type="button" aria-label={`Choisir ${color}`} title={color} style={{ backgroundColor: color }} data-light={color === "#FFFFFF"} onClick={() => onChange(color)} />)}
      </span>
    </label>
  );
}

function LineGraphic({ element }: { element: QuoteDesignElement }) {
  const style = element.style ?? {};
  const divider = element.kind === "divider";
  const descending = style.lineDirection === "descending";
  return (
    <svg className={styles.lineGraphic} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <line
        x1="0"
        y1={divider ? 50 : descending ? 0 : 100}
        x2="100"
        y2={divider ? 50 : descending ? 100 : 0}
        stroke={style.borderColor ?? "#1F7A5C"}
        strokeWidth={style.borderWidth ?? 2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

async function imageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 2_000_000) {
    throw new Error("Utilisez une image de 2 Mo maximum.");
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Image illisible."));
    reader.readAsDataURL(file);
  });
}

export function QuoteDesignEditor({ value, onChange }: Props) {
  const [pageId, setPageId] = useState(value.pages[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggedPageId, setDraggedPageId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.65);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const autoFit = useRef(true);
  const elementClipboard = useRef<QuoteDesignElement | null>(null);
  const verticalGuide = useRef<HTMLDivElement>(null);
  const horizontalGuide = useRef<HTMLDivElement>(null);
  const page = value.pages.find((item) => item.id === pageId) ?? value.pages[0];
  const selected = page?.elements.find((item) => item.id === selectedId) ?? null;
  const selectedParent = selected?.parentId
    ? page?.elements.find((item) => item.id === selected.parentId)
    : undefined;
  const alignmentBounds = selectedParent
    ? { x: selectedParent.x, y: selectedParent.y, width: selectedParent.width, height: selectedParent.height }
    : { x: 0, y: 0, width: QUOTE_CANVAS_WIDTH, height: QUOTE_CANVAS_HEIGHT };

  const update = (recipe: (draft: QuoteDesign) => void) => {
    const draft = cloneQuoteDesign(value);
    recipe(draft);
    onChange(draft);
  };
  const updateElement = (patch: Partial<QuoteDesignElement>) => {
    if (!page || !selectedId) return;
    update((draft) => {
      const targetPage = draft.pages.find((item) => item.id === page.id);
      if (targetPage) applyElementPatch(targetPage.elements, selectedId, patch);
    });
  };
  const addElement = (kind: QuoteDesignElementKind, position?: { x: number; y: number }) => {
    if (!page) return;
    const element = createQuoteElement(kind);
    if (position) {
      element.x = Math.max(0, Math.min(QUOTE_CANVAS_WIDTH - element.width, Math.round(position.x - element.width / 2)));
      element.y = Math.max(0, Math.min(QUOTE_CANVAS_HEIGHT - element.height, Math.round(position.y - element.height / 2)));
    }
    if (snapEnabled) {
      const snapped = snapRect(element, element.id, page.elements, true);
      element.x = snapped.x;
      element.y = snapped.y;
    }
    element.parentId = findContainingContainer(element, page.elements, element.id)?.id;
    update((draft) => draft.pages.find((item) => item.id === page.id)?.elements.push(element));
    setSelectedId(element.id);
    if (kind === "image") imageInput.current?.click();
  };
  const previewVariables = useMemo(() => new Map<string, string>([
    ["{{client_name}}", "Nom du client"], ["{{quote_number}}", "DEV-2026-XXXX"],
    ["{{subject}}", "Objet du devis"], ["{{total_ttc}}", "1 200,00 EUR"],
  ]), []);

  useEffect(() => {
    const target = viewport.current;
    if (!target) return;
    let animationFrame = 0;
    const fit = () => {
      if (!autoFit.current) return;
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        const nextZoom = Math.max(
          MIN_ZOOM,
          Math.min(
            1,
            (target.clientWidth - 64) / QUOTE_CANVAS_WIDTH,
            (target.clientHeight - 64) / QUOTE_CANVAS_HEIGHT,
          ),
        );
        setZoom(nextZoom);
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(target);
    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const handleKeyboard = (event: KeyboardEvent) => {
      if (isPreviewOpen || isEditableTarget(event.target)) return;
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if ((event.key === "Delete" || event.key === "Backspace") && selected) {
        event.preventDefault();
        const draft = cloneQuoteDesign(value);
        const targetPage = draft.pages.find((item) => item.id === page?.id);
        if (targetPage) {
          targetPage.elements.forEach((item) => {
            if (item.parentId === selected.id) item.parentId = undefined;
          });
          targetPage.elements = targetPage.elements.filter((item) => item.id !== selected.id);
        }
        onChange(draft);
        setSelectedId(null);
        return;
      }
      if (command && key === "c" && selected) {
        event.preventDefault();
        elementClipboard.current = structuredClone(selected);
        return;
      }
      if (command && key === "v" && elementClipboard.current) {
        event.preventDefault();
        const clone = createPastedElement(elementClipboard.current);
        const draft = cloneQuoteDesign(value);
        draft.pages.find((item) => item.id === page?.id)?.elements.push(clone);
        onChange(draft);
        setSelectedId(clone.id);
        return;
      }
      if (command && key === "d" && selected) {
        event.preventDefault();
        const clone = createPastedElement(selected);
        const draft = cloneQuoteDesign(value);
        draft.pages.find((item) => item.id === page?.id)?.elements.push(clone);
        onChange(draft);
        setSelectedId(clone.id);
      }
    };
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [isPreviewOpen, onChange, page?.id, selected, value]);

  const displayElement = (element: QuoteDesignElement) => {
    const label = elementLabel(element);
    return typeof label === "string"
      ? label.replace(/\{\{[a-z_]+\}\}/g, (token) => previewVariables.get(token) ?? token)
      : label;
  };

  if (!page) return null;
  return (
    <div className={styles.editorShell}>
      <input
        ref={imageInput}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          void imageToDataUrl(file).then((src) => updateElement({ src })).catch((reason) => setError(reason instanceof Error ? reason.message : "Image invalide."));
        }}
      />
      <aside className={styles.palette}>
        <strong>Composants</strong>
        <div className={styles.tools}>
          {TOOLS.map(({ kind, label, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              draggable
              title={`Cliquer ou glisser « ${label} » sur la page`}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "copy";
                event.dataTransfer.setData("application/x-quote-element-kind", kind);
              }}
              onClick={() => addElement(kind)}
            ><Icon size={16} />{label}</button>
          ))}
        </div>
        <strong>Pages</strong>
        <div className={styles.pages}>
          {value.pages.map((item, index) => (
            <button
              key={item.id}
              type="button"
              draggable
              data-active={item.id === page.id}
              data-dragging={item.id === draggedPageId}
              onDragStart={(event) => {
                setDraggedPageId(item.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("application/x-quote-page-id", item.id);
              }}
              onDragEnd={() => setDraggedPageId(null)}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes("application/x-quote-page-id")) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                const sourceId = event.dataTransfer.getData("application/x-quote-page-id") || draggedPageId;
                if (!sourceId || sourceId === item.id) return;
                update((draft) => {
                  const sourceIndex = draft.pages.findIndex((candidate) => candidate.id === sourceId);
                  const targetIndex = draft.pages.findIndex((candidate) => candidate.id === item.id);
                  if (sourceIndex < 0 || targetIndex < 0) return;
                  const [moved] = draft.pages.splice(sourceIndex, 1);
                  draft.pages.splice(targetIndex, 0, moved);
                });
                setDraggedPageId(null);
              }}
              onClick={() => { setPageId(item.id); setSelectedId(null); }}
            >
              <GripVertical className={styles.pageGrip} size={13} /><span>{index + 1}</span>{item.name}
            </button>
          ))}
        </div>
        <button className={styles.addPage} type="button" disabled={value.pages.length >= 20} onClick={() => {
          const id = crypto.randomUUID();
          update((draft) => draft.pages.push({ id, name: `Page ${draft.pages.length + 1}`, elements: [] }));
          setPageId(id); setSelectedId(null);
        }}><Plus size={15} /> Ajouter une page</button>
        <div className={styles.pageActions}>
          <button type="button" disabled={value.pages.findIndex((item) => item.id === page.id) === 0} onClick={() => movePage(-1)}><ArrowUp size={14} /> Monter</button>
          <button type="button" disabled={value.pages.findIndex((item) => item.id === page.id) === value.pages.length - 1} onClick={() => movePage(1)}><ArrowDown size={14} /> Descendre</button>
          <button type="button" onClick={() => {
            const id = crypto.randomUUID();
            update((draft) => { const source = draft.pages.find((item) => item.id === page.id); if (source) draft.pages.push({ ...structuredClone(source), id, name: `${source.name} copie`, elements: source.elements.map((element) => ({ ...element, id: crypto.randomUUID() })) }); });
            setPageId(id);
          }}><Copy size={14} /> Dupliquer</button>
          <button type="button" disabled={value.pages.length === 1} onClick={() => {
            const next = value.pages.find((item) => item.id !== page.id);
            update((draft) => { draft.pages = draft.pages.filter((item) => item.id !== page.id); });
            setPageId(next?.id ?? ""); setSelectedId(null);
          }}><Trash2 size={14} /> Supprimer</button>
        </div>
      </aside>

      <div className={styles.canvasArea}>
        <div className={styles.zoomToolbar}>
          <button type="button" aria-label="Dézoomer" disabled={zoom <= MIN_ZOOM} onClick={() => changeZoom(-ZOOM_STEP)}><ZoomOut size={15} /></button>
          <span>{Math.round(zoom * 100)} %</span>
          <button type="button" aria-label="Zoomer" disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(ZOOM_STEP)}><ZoomIn size={15} /></button>
          <button type="button" onClick={fitPage}>Ajuster</button>
          <button type="button" className={snapEnabled ? styles.activeTool : ""} aria-pressed={snapEnabled} onClick={() => { setSnapEnabled((current) => !current); hideGuides(); }}><Magnet size={15} /> Alignement auto</button>
          <button type="button" className={styles.previewButton} onClick={() => setIsPreviewOpen(true)}><Eye size={15} /> Prévisualiser toutes les pages</button>
        </div>
        <div ref={viewport} className={styles.canvasViewport} onClick={() => setSelectedId(null)}>
          <div className={styles.canvasStage} style={{ width: QUOTE_CANVAS_WIDTH * zoom, height: QUOTE_CANVAS_HEIGHT * zoom }}>
          <div
            className={styles.canvas}
            data-snap={snapEnabled}
            style={{ width: QUOTE_CANVAS_WIDTH, height: QUOTE_CANVAS_HEIGHT, transform: `scale(${zoom})` }}
          onDragOver={(event) => {
            if (event.dataTransfer.types.includes("application/x-quote-element-kind")) {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }
          }}
          onDrop={(event) => {
            const kind = event.dataTransfer.getData("application/x-quote-element-kind") as QuoteDesignElementKind;
            if (!TOOLS.some((tool) => tool.kind === kind)) return;
            event.preventDefault();
            event.stopPropagation();
            const bounds = event.currentTarget.getBoundingClientRect();
            addElement(kind, { x: (event.clientX - bounds.left) / zoom, y: (event.clientY - bounds.top) / zoom });
          }}
        >
          <div ref={verticalGuide} className={`${styles.smartGuide} ${styles.verticalGuide}`} />
          <div ref={horizontalGuide} className={`${styles.smartGuide} ${styles.horizontalGuide}`} />
          {orderedElements(page.elements).map((element) => {
            const elementStyle = element.style ?? {};
            const display = element.kind === "divider" || element.kind === "line"
              ? <LineGraphic element={element} />
              : displayElement(element);
            return (
              <Rnd
                key={element.id}
                bounds="parent"
                minWidth={8}
                minHeight={8}
                size={{ width: element.width, height: element.height }}
                position={{ x: element.x, y: element.y }}
                scale={zoom}
                enableResizing={selectedId === element.id}
                resizeHandleStyles={{
                  topLeft: { width: 10, height: 10, border: "2px solid #16875c", borderRadius: 2, background: "#fff" },
                  topRight: { width: 10, height: 10, border: "2px solid #16875c", borderRadius: 2, background: "#fff" },
                  bottomLeft: { width: 10, height: 10, border: "2px solid #16875c", borderRadius: 2, background: "#fff" },
                  bottomRight: { width: 10, height: 10, border: "2px solid #16875c", borderRadius: 2, background: "#fff" },
                }}
                onDrag={(_, data) => {
                  const snapped = snapRect({ x: data.x, y: data.y, width: element.width, height: element.height }, element.id, page.elements, snapEnabled);
                  showGuides(snapped);
                  setDropTargetId(findContainingContainer(snapped, page.elements, element.id)?.id ?? null);
                }}
                onDragStop={(_, data) => {
                  const snapped = snapRect({ x: data.x, y: data.y, width: element.width, height: element.height }, element.id, page.elements, snapEnabled);
                  hideGuides();
                  setDropTargetId(null);
                  updateElementForId(element.id, {
                    x: snapped.x,
                    y: snapped.y,
                    parentId: findContainingContainer(snapped, page.elements, element.id)?.id,
                  });
                }}
                onResize={(_, direction, ref, __, position) => showGuides(snapResizedRect({ x: position.x, y: position.y, width: ref.offsetWidth, height: ref.offsetHeight }, direction, element.id, page.elements, snapEnabled))}
                onResizeStop={(_, direction, ref, ___, position) => {
                  const snapped = snapResizedRect({ x: position.x, y: position.y, width: ref.offsetWidth, height: ref.offsetHeight }, direction, element.id, page.elements, snapEnabled);
                  hideGuides();
                  updateElementForId(element.id, { x: snapped.x, y: snapped.y, width: snapped.width, height: snapped.height });
                }}
                className={`${styles.element} ${selectedId === element.id ? styles.selected : ""}`}
                data-kind={element.kind}
                data-drop-target={dropTargetId === element.id}
                data-has-parent={Boolean(element.parentId)}
                onMouseDown={(event) => { event.stopPropagation(); setSelectedId(element.id); }}
                onClick={(event: React.MouseEvent) => { event.stopPropagation(); setSelectedId(element.id); }}
                onContextMenu={(event: React.MouseEvent) => { event.preventDefault(); event.stopPropagation(); setSelectedId(element.id); }}
                style={{
                  color: elementStyle.color,
                  background: ["box", "container", "lineItems", "totals"].includes(element.kind) ? elementStyle.backgroundColor : undefined,
                  borderColor: elementStyle.borderColor,
                  borderWidth: ["box", "container", "signature"].includes(element.kind) ? elementStyle.borderWidth : undefined,
                  borderStyle: ["box", "container", "signature"].includes(element.kind) ? "solid" : undefined,
                  borderRadius: elementStyle.borderRadius,
                  opacity: elementStyle.opacity,
                  fontSize: elementStyle.fontSize,
                  fontWeight: elementStyle.fontWeight,
                  textAlign: elementStyle.textAlign,
                }}
              ><div className={styles.elementContent} data-kind={element.kind}>{display}</div></Rnd>
            );
          })}
          </div>
        </div>
      </div>
      </div>

      <aside className={styles.inspector}>
        <strong>Propriétés</strong>
        {!selected ? <><p>Sélectionnez un élément sur la page.</p><ShortcutHelp /></> : (
          <>
            <label>Type<input value={selected.kind} disabled /></label>
            {["text", "heading", "variable"].includes(selected.kind) && (
              <label>Contenu<textarea rows={5} value={selected.content ?? ""} onChange={(event) => updateElement({ content: event.target.value })} /></label>
            )}
            {selected.kind === "heading" && <label>Niveau<select value={selected.level ?? 1} onChange={(event) => { const level = Number(event.target.value) as 1 | 2 | 3 | 4 | 5 | 6; updateElement({ level, style: { ...selected.style, fontSize: HEADING_SIZES[level] } }); }}>{[1,2,3,4,5,6].map((level) => <option key={level} value={level}>H{level}</option>)}</select></label>}
            {selected.kind === "variable" && <label>Variable<select value={selected.content} onChange={(event) => updateElement({ content: event.target.value })}>{QUOTE_VARIABLES.map(([label, token]) => <option key={token} value={token}>{label}</option>)}</select></label>}
            {selected.kind === "image" && <button type="button" onClick={() => imageInput.current?.click()}><ImagePlus size={15} /> Remplacer l’image</button>}
            <label>Conteneur parent
              <select value={selected.parentId ?? ""} onChange={(event) => updateElement({ parentId: event.target.value || undefined })}>
                <option value="">Page entière</option>
                {page.elements.filter((item) => item.kind === "container" && item.id !== selected.id && !isDescendant(item.id, selected.id, page.elements)).map((container, index) => <option key={container.id} value={container.id}>{container.content || `Conteneur ${index + 1}`}</option>)}
              </select>
            </label>
            <div className={styles.geometryGrid}>
              <label>X<input type="number" min={0} max={QUOTE_CANVAS_WIDTH} value={Math.round(selected.x)} onChange={(event) => updateElement({ x: Number(event.target.value) })} /></label>
              <label>Y<input type="number" min={0} max={QUOTE_CANVAS_HEIGHT} value={Math.round(selected.y)} onChange={(event) => updateElement({ y: Number(event.target.value) })} /></label>
              <label>Largeur<input type="number" min={8} max={QUOTE_CANVAS_WIDTH} value={Math.round(selected.width)} onChange={(event) => updateElement({ width: Number(event.target.value) })} /></label>
              <label>Hauteur<input type="number" min={8} max={QUOTE_CANVAS_HEIGHT} value={Math.round(selected.height)} onChange={(event) => updateElement({ height: Number(event.target.value) })} /></label>
            </div>
            <div className={styles.pageAlignment}>
              <span>Aligner dans {selectedParent ? "le conteneur" : "la page"}</span>
              <div>
                <button type="button" onClick={() => updateElement({ x: alignmentBounds.x })}>Gauche</button>
                <button type="button" onClick={() => updateElement({ x: Math.round(alignmentBounds.x + (alignmentBounds.width - selected.width) / 2) })}>Centre</button>
                <button type="button" onClick={() => updateElement({ x: alignmentBounds.x + alignmentBounds.width - selected.width })}>Droite</button>
                <button type="button" onClick={() => updateElement({ y: alignmentBounds.y })}>Haut</button>
                <button type="button" onClick={() => updateElement({ y: Math.round(alignmentBounds.y + (alignmentBounds.height - selected.height) / 2) })}>Milieu</button>
                <button type="button" onClick={() => updateElement({ y: alignmentBounds.y + alignmentBounds.height - selected.height })}>Bas</button>
              </div>
            </div>
            {(selected.kind === "divider" || selected.kind === "line") && (
              <>
                <ColorField label="Couleur du trait" value={selected.style?.borderColor ?? "#1F7A5C"} onChange={(borderColor) => updateElement({ style: { ...selected.style, borderColor } })} />
                <label>Épaisseur<input type="number" min={1} max={20} value={selected.style?.borderWidth ?? 2} onChange={(event) => updateElement({ style: { ...selected.style, borderWidth: Number(event.target.value) } })} /></label>
                {selected.kind === "line" && <label>Sens de la ligne<select value={selected.style?.lineDirection ?? "ascending"} onChange={(event) => updateElement({ style: { ...selected.style, lineDirection: event.target.value as "ascending" | "descending" } })}><option value="ascending">Montante /</option><option value="descending">Descendante \</option></select></label>}
              </>
            )}
            {["text", "heading", "variable", "lineItems", "totals", "signature"].includes(selected.kind) && <label>Taille du texte<input type="number" min={6} max={96} value={selected.style?.fontSize ?? 16} onChange={(event) => updateElement({ style: { ...selected.style, fontSize: Number(event.target.value) } })} /></label>}
            {["box", "container", "signature", "image"].includes(selected.kind) && <div className={styles.inspectorGrid}>{["box", "container", "signature"].includes(selected.kind) && <label>Épaisseur bordure<input type="number" min={0} max={20} value={selected.style?.borderWidth ?? 0} onChange={(event) => updateElement({ style: { ...selected.style, borderWidth: Number(event.target.value) } })} /></label>}<label>Arrondi<input type="number" min={0} max={80} value={selected.style?.borderRadius ?? 0} onChange={(event) => updateElement({ style: { ...selected.style, borderRadius: Number(event.target.value) } })} /></label></div>}
            {["text", "heading", "variable", "lineItems", "totals", "signature"].includes(selected.kind) && <ColorField label="Couleur du texte" value={selected.style?.color ?? "#1A2420"} onChange={(color) => updateElement({ style: { ...selected.style, color } })} />}
            {["box", "container", "lineItems", "totals"].includes(selected.kind) && <ColorField label="Couleur de fond" value={selected.style?.backgroundColor ?? "#FFFFFF"} onChange={(backgroundColor) => updateElement({ style: { ...selected.style, backgroundColor } })} />}
            {["box", "container", "signature"].includes(selected.kind) && <ColorField label="Couleur de bordure" value={selected.style?.borderColor ?? "#DCE3DF"} onChange={(borderColor) => updateElement({ style: { ...selected.style, borderColor } })} />}
            <label>Opacité<input type="range" min={10} max={100} value={(selected.style?.opacity ?? 1) * 100} onChange={(event) => updateElement({ style: { ...selected.style, opacity: Number(event.target.value) / 100 } })} /></label>
            {["text", "heading", "variable", "lineItems", "totals", "signature"].includes(selected.kind) && <><div className={styles.alignButtons}>{([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([align, Icon]) => <button key={align} type="button" data-active={selected.style?.textAlign === align} onClick={() => updateElement({ style: { ...selected.style, textAlign: align } })}><Icon size={16} /></button>)}</div><button type="button" onClick={() => updateElement({ style: { ...selected.style, fontWeight: selected.style?.fontWeight === "bold" ? "normal" : "bold" } })}>Gras</button></>}
            <ShortcutHelp />
            <button className={styles.deleteElement} type="button" onClick={() => deleteElement(selected.id)}><Trash2 size={15} /> Supprimer l’élément</button>
          </>
        )}
        {error && <p className={styles.error}>{error}</p>}
      </aside>

      {isPreviewOpen && (
        <section className={styles.previewOverlay} role="dialog" aria-modal="true" aria-label="Prévisualisation de toutes les pages">
          <header><div><small>Aperçu du document</small><h2>{value.pages.length} page(s)</h2></div><button type="button" onClick={() => setIsPreviewOpen(false)}><X size={18} /> Fermer</button></header>
          <div className={styles.previewPages}>
            {value.pages.map((previewPage, index) => (
              <article key={previewPage.id} className={styles.previewPage}>
                <strong>Page {index + 1} · {previewPage.name}</strong>
                <div className={styles.previewStage}>
                  <div className={styles.previewCanvas}>
                    {orderedElements(previewPage.elements).map((element) => {
                      const elementStyle = element.style ?? {};
                      const display = element.kind === "divider" || element.kind === "line" ? <LineGraphic element={element} /> : displayElement(element);
                      return <div key={element.id} className={styles.previewElement} data-kind={element.kind} data-has-parent={Boolean(element.parentId)} style={{ left: element.x, top: element.y, width: element.width, height: element.height, color: elementStyle.color, background: ["box", "container", "lineItems", "totals"].includes(element.kind) ? elementStyle.backgroundColor : undefined, borderColor: elementStyle.borderColor, borderWidth: ["box", "container", "signature"].includes(element.kind) ? elementStyle.borderWidth : undefined, borderStyle: ["box", "container", "signature"].includes(element.kind) ? "solid" : undefined, borderRadius: elementStyle.borderRadius, opacity: elementStyle.opacity, fontSize: elementStyle.fontSize, fontWeight: elementStyle.fontWeight, textAlign: elementStyle.textAlign }}><div className={styles.elementContent} data-kind={element.kind}>{display}</div></div>;
                    })}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );

  function updateElementForId(id: string, patch: Partial<QuoteDesignElement>) {
    setSelectedId(id);
    update((draft) => {
      const targetPage = draft.pages.find((item) => item.id === page.id);
      if (targetPage) applyElementPatch(targetPage.elements, id, patch);
    });
  }

  function movePage(direction: -1 | 1) {
    update((draft) => {
      const currentIndex = draft.pages.findIndex((item) => item.id === page.id);
      const nextIndex = currentIndex + direction;
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= draft.pages.length) return;
      const [moved] = draft.pages.splice(currentIndex, 1);
      draft.pages.splice(nextIndex, 0, moved);
    });
  }

  function deleteElement(elementId: string) {
    update((draft) => {
      const targetPage = draft.pages.find((item) => item.id === page.id);
      if (targetPage) {
        targetPage.elements.forEach((item) => {
          if (item.parentId === elementId) item.parentId = undefined;
        });
        targetPage.elements = targetPage.elements.filter((item) => item.id !== elementId);
      }
    });
    setSelectedId(null);
  }

  function fitPage() {
    const target = viewport.current;
    if (!target) return;
    autoFit.current = true;
    setZoom(Math.max(MIN_ZOOM, Math.min(1, (target.clientWidth - 64) / QUOTE_CANVAS_WIDTH, (target.clientHeight - 64) / QUOTE_CANVAS_HEIGHT)));
  }

  function changeZoom(delta: number) {
    autoFit.current = false;
    setZoom((current) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current + delta)));
  }

  function showGuides(result: SnapResult) {
    if (verticalGuide.current) {
      verticalGuide.current.style.display = result.verticalGuide === undefined ? "none" : "block";
      if (result.verticalGuide !== undefined) verticalGuide.current.style.left = `${result.verticalGuide}px`;
    }
    if (horizontalGuide.current) {
      horizontalGuide.current.style.display = result.horizontalGuide === undefined ? "none" : "block";
      if (result.horizontalGuide !== undefined) horizontalGuide.current.style.top = `${result.horizontalGuide}px`;
    }
  }

  function hideGuides() {
    if (verticalGuide.current) verticalGuide.current.style.display = "none";
    if (horizontalGuide.current) horizontalGuide.current.style.display = "none";
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function ShortcutHelp() {
  return (
    <div className={styles.shortcutHelp}>
      <span><kbd>Suppr</kbd> supprimer</span>
      <span><kbd>Ctrl</kbd>+<kbd>C</kbd> copier</span>
      <span><kbd>Ctrl</kbd>+<kbd>V</kbd> coller</span>
      <span><kbd>Ctrl</kbd>+<kbd>D</kbd> dupliquer</span>
    </div>
  );
}

function createPastedElement(source: QuoteDesignElement): QuoteDesignElement {
  const clone = structuredClone(source);
  clone.id = crypto.randomUUID();
  clone.x = Math.max(0, Math.min(QUOTE_CANVAS_WIDTH - clone.width, clone.x + GRID_SIZE * 2));
  clone.y = Math.max(0, Math.min(QUOTE_CANVAS_HEIGHT - clone.height, clone.y + GRID_SIZE * 2));
  return clone;
}

function orderedElements(elements: QuoteDesignElement[]): QuoteDesignElement[] {
  const depth = (element: QuoteDesignElement) => {
    let current = element;
    let value = 0;
    const visited = new Set<string>();
    while (current.parentId && !visited.has(current.parentId)) {
      visited.add(current.parentId);
      const parent = elements.find((item) => item.id === current.parentId);
      if (!parent) break;
      current = parent;
      value += 1;
    }
    return value;
  };
  return [...elements].sort((left, right) => {
    const depthDifference = depth(left) - depth(right);
    if (depthDifference !== 0) return depthDifference;
    if (left.kind === "container" && right.kind !== "container") return -1;
    if (right.kind === "container" && left.kind !== "container") return 1;
    return elements.indexOf(left) - elements.indexOf(right);
  });
}

function isDescendant(candidateId: string, ancestorId: string, elements: QuoteDesignElement[]): boolean {
  let current = elements.find((item) => item.id === candidateId);
  const visited = new Set<string>();
  while (current?.parentId && !visited.has(current.parentId)) {
    if (current.parentId === ancestorId) return true;
    visited.add(current.parentId);
    current = elements.find((item) => item.id === current?.parentId);
  }
  return false;
}

function findContainingContainer(rect: ElementRect, elements: QuoteDesignElement[], excludedId: string) {
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return elements
    .filter((item) => item.kind === "container" && item.id !== excludedId && !isDescendant(item.id, excludedId, elements))
    .filter((item) => centerX >= item.x && centerX <= item.x + item.width && centerY >= item.y && centerY <= item.y + item.height)
    .sort((left, right) => left.width * left.height - right.width * right.height)[0];
}

function applyElementPatch(elements: QuoteDesignElement[], elementId: string, patch: Partial<QuoteDesignElement>) {
  const target = elements.find((item) => item.id === elementId);
  if (!target) return;
  const previousX = target.x;
  const previousY = target.y;
  Object.assign(target, patch);
  if (target.kind !== "container") return;
  const deltaX = target.x - previousX;
  const deltaY = target.y - previousY;
  if (deltaX === 0 && deltaY === 0) return;
  for (const child of elements) {
    if (!isDescendant(child.id, target.id, elements)) continue;
    child.x = Math.max(0, Math.min(QUOTE_CANVAS_WIDTH - child.width, child.x + deltaX));
    child.y = Math.max(0, Math.min(QUOTE_CANVAS_HEIGHT - child.height, child.y + deltaY));
  }
}

function alignmentTargets(elements: QuoteDesignElement[], excludedId: string) {
  const vertical = [0, PAGE_MARGIN, QUOTE_CANVAS_WIDTH / 2, QUOTE_CANVAS_WIDTH - PAGE_MARGIN, QUOTE_CANVAS_WIDTH];
  const horizontal = [0, PAGE_MARGIN, QUOTE_CANVAS_HEIGHT / 2, QUOTE_CANVAS_HEIGHT - PAGE_MARGIN, QUOTE_CANVAS_HEIGHT];
  for (const element of elements) {
    if (element.id === excludedId) continue;
    vertical.push(element.x, element.x + element.width / 2, element.x + element.width);
    horizontal.push(element.y, element.y + element.height / 2, element.y + element.height);
  }
  return { vertical, horizontal };
}

function nearestAlignment(anchors: number[], targets: number[]) {
  let best: { delta: number; guide: number } | undefined;
  for (const anchor of anchors) {
    for (const target of targets) {
      const delta = target - anchor;
      if (Math.abs(delta) <= SNAP_THRESHOLD && (!best || Math.abs(delta) < Math.abs(best.delta))) {
        best = { delta, guide: target };
      }
    }
  }
  return best;
}

function snapRect(rect: ElementRect, elementId: string, elements: QuoteDesignElement[], enabled: boolean): SnapResult {
  if (!enabled) return { ...rect, x: Math.round(rect.x), y: Math.round(rect.y) };
  const targets = alignmentTargets(elements, elementId);
  const vertical = nearestAlignment([rect.x, rect.x + rect.width / 2, rect.x + rect.width], targets.vertical);
  const horizontal = nearestAlignment([rect.y, rect.y + rect.height / 2, rect.y + rect.height], targets.horizontal);
  const x = vertical ? rect.x + vertical.delta : Math.round(rect.x / GRID_SIZE) * GRID_SIZE;
  const y = horizontal ? rect.y + horizontal.delta : Math.round(rect.y / GRID_SIZE) * GRID_SIZE;
  return {
    ...rect,
    x: Math.max(0, Math.min(QUOTE_CANVAS_WIDTH - rect.width, Math.round(x))),
    y: Math.max(0, Math.min(QUOTE_CANVAS_HEIGHT - rect.height, Math.round(y))),
    verticalGuide: vertical?.guide,
    horizontalGuide: horizontal?.guide,
  };
}

function snapResizedRect(rect: ElementRect, direction: string, elementId: string, elements: QuoteDesignElement[], enabled: boolean): SnapResult {
  if (!enabled) return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) };
  const targets = alignmentTargets(elements, elementId);
  const lowerDirection = direction.toLowerCase();
  let { x, y, width, height } = rect;
  let verticalGuideValue: number | undefined;
  let horizontalGuideValue: number | undefined;

  if (lowerDirection.includes("left")) {
    const right = x + width;
    const snap = nearestAlignment([x], targets.vertical);
    const nextX = snap ? x + snap.delta : Math.round(x / GRID_SIZE) * GRID_SIZE;
    x = nextX;
    width = right - nextX;
    verticalGuideValue = snap?.guide;
  } else if (lowerDirection.includes("right")) {
    const edge = x + width;
    const snap = nearestAlignment([edge], targets.vertical);
    const nextEdge = snap ? edge + snap.delta : Math.round(edge / GRID_SIZE) * GRID_SIZE;
    width = nextEdge - x;
    verticalGuideValue = snap?.guide;
  }

  if (lowerDirection.includes("top")) {
    const bottom = y + height;
    const snap = nearestAlignment([y], targets.horizontal);
    const nextY = snap ? y + snap.delta : Math.round(y / GRID_SIZE) * GRID_SIZE;
    y = nextY;
    height = bottom - nextY;
    horizontalGuideValue = snap?.guide;
  } else if (lowerDirection.includes("bottom")) {
    const edge = y + height;
    const snap = nearestAlignment([edge], targets.horizontal);
    const nextEdge = snap ? edge + snap.delta : Math.round(edge / GRID_SIZE) * GRID_SIZE;
    height = nextEdge - y;
    horizontalGuideValue = snap?.guide;
  }

  width = Math.max(8, Math.min(QUOTE_CANVAS_WIDTH - x, Math.round(width)));
  height = Math.max(8, Math.min(QUOTE_CANVAS_HEIGHT - y, Math.round(height)));
  return { x: Math.round(x), y: Math.round(y), width, height, verticalGuide: verticalGuideValue, horizontalGuide: horizontalGuideValue };
}
