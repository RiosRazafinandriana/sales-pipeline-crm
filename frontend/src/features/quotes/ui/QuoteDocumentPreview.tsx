import { useLayoutEffect, useRef, useState } from "react";
import {
  QUOTE_CANVAS_HEIGHT,
  QUOTE_CANVAS_WIDTH,
} from "../lib/quoteDesign";
import type {
  QuoteDesign,
  QuoteDesignElement,
  QuoteLineItem,
  QuoteTemplate,
} from "../model/quote.types";
import styles from "./QuoteDocumentPreview.module.css";

type QuoteTotals = {
  amountHt: number;
  taxAmount: number;
  amountTtc: number;
};

type QuoteDocumentPreviewProps = {
  design: QuoteDesign;
  template: QuoteTemplate;
  lead: { name: string; email: string };
  subject: string;
  introduction: string;
  terms: string;
  validityDays: number;
  taxRate: number;
  lineItems: QuoteLineItem[];
  totals: QuoteTotals;
};

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
  }).format(value || 0);
}

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("fr-FR").format(value);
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

function LineGraphic({ element }: { element: QuoteDesignElement }) {
  const divider = element.kind === "divider";
  const descending = element.style?.lineDirection === "descending";
  return (
    <svg className={styles.lineGraphic} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <line
        x1="0"
        y1={divider ? 50 : descending ? 0 : 100}
        x2="100"
        y2={divider ? 50 : descending ? 100 : 0}
        stroke={element.style?.borderColor ?? "#1F7A5C"}
        strokeWidth={element.style?.borderWidth ?? 2}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function QuoteDocumentPreview({
  design,
  template,
  lead,
  subject,
  introduction,
  terms,
  validityDays,
  taxRate,
  lineItems,
  totals,
}: QuoteDocumentPreviewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.72);
  const createdAt = new Date();
  const validUntil = new Date(createdAt);
  validUntil.setDate(validUntil.getDate() + (Number(validityDays) || 0));

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const updateScale = (width: number) => {
      setScale(Math.min(0.92, Math.max(0.28, (width - 56) / QUOTE_CANVAS_WIDTH)));
    };
    const observer = new ResizeObserver(([entry]) => updateScale(entry.contentRect.width));
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const replacements: Record<string, string> = {
    quote_number: "DEV-BROUILLON",
    subject: subject || "Objet du devis",
    introduction: introduction || "Votre introduction apparaîtra ici.",
    terms: terms || "Vos conditions apparaîtront ici.",
    client_name: lead.name,
    client_email: lead.email,
    client_phone: "",
    issuer_name: template.issuerName,
    issuer_address: template.issuerAddress,
    issuer_email: template.issuerEmail,
    issuer_phone: template.issuerPhone,
    created_at: formatDate(createdAt),
    valid_until: formatDate(validUntil),
    total_ht: formatMoney(totals.amountHt, template.currency),
    total_ttc: formatMoney(totals.amountTtc, template.currency),
  };
  const resolveText = (value = "") => value.replace(
    /\{\{([a-z_]+)\}\}/g,
    (_, key: string) => replacements[key] ?? `{{${key}}}`,
  );

  const lineItemsByElement = new Map<string, QuoteLineItem[]>();
  let nextLineItemIndex = 0;
  for (const page of design.pages) {
    for (const element of orderedElements(page.elements)) {
      if (element.kind !== "lineItems") continue;
      const capacity = Math.max(1, Math.floor((element.height - 29) / 29));
      const visibleItems = lineItems.slice(nextLineItemIndex, nextLineItemIndex + capacity);
      lineItemsByElement.set(element.id, visibleItems);
      nextLineItemIndex += visibleItems.length;
    }
  }

  const renderElement = (element: QuoteDesignElement) => {
    const elementStyle = element.style ?? {};
    const commonStyle = {
      left: element.x,
      top: element.y,
      width: element.width,
      height: element.height,
      color: elementStyle.color ?? "#1A2420",
      opacity: elementStyle.opacity ?? 1,
      fontSize: elementStyle.fontSize ?? 16,
      fontWeight: elementStyle.fontWeight ?? "normal",
      textAlign: elementStyle.textAlign ?? "left",
      borderRadius: elementStyle.borderRadius ?? 0,
    } as const;

    if (element.kind === "divider" || element.kind === "line") {
      return <div key={element.id} className={styles.element} style={commonStyle}><LineGraphic element={element} /></div>;
    }

    if (element.kind === "box" || element.kind === "container") {
      return (
        <div
          key={element.id}
          className={styles.element}
          style={{
            ...commonStyle,
            background: elementStyle.backgroundColor ?? "transparent",
            borderColor: elementStyle.borderColor ?? "#DCE3DF",
            borderWidth: elementStyle.borderWidth ?? 0,
            borderStyle: "solid",
          }}
        />
      );
    }

    if (element.kind === "image") {
      return (
        <div key={element.id} className={styles.element} style={commonStyle}>
          {element.src ? <img className={styles.image} src={element.src} alt="" /> : null}
        </div>
      );
    }

    if (element.kind === "lineItems") {
      const visibleItems = lineItemsByElement.get(element.id) ?? [];
      return (
        <div key={element.id} className={`${styles.element} ${styles.lineItems}`} style={{ ...commonStyle, borderColor: "#DCE3DF" }}>
          <div className={styles.tableHeader} style={{ background: elementStyle.backgroundColor ?? template.accentColor }}>
            <span>Description</span><span>Qté</span><span>Total HT</span>
          </div>
          {visibleItems.map((item, index) => (
            <div className={styles.tableRow} key={`${element.id}-${index}`}>
              <span>{item.description || "Prestation à renseigner"}</span>
              <span>{Number(item.quantity) || 0}</span>
              <strong>{formatMoney((Number(item.quantity) || 0) * (Number(item.unitPriceHt) || 0), template.currency)}</strong>
            </div>
          ))}
        </div>
      );
    }

    if (element.kind === "totals") {
      return (
        <div key={element.id} className={`${styles.element} ${styles.totalBox}`} style={commonStyle}>
          <div><span>Sous-total HT</span><strong>{formatMoney(totals.amountHt, template.currency)}</strong></div>
          <div><span>TVA ({Number(taxRate) || 0} %)</span><strong>{formatMoney(totals.taxAmount, template.currency)}</strong></div>
          <div className={styles.totalRow} style={{ background: elementStyle.backgroundColor ?? template.accentColor }}>
            <span>Total TTC</span><strong>{formatMoney(totals.amountTtc, template.currency)}</strong>
          </div>
        </div>
      );
    }

    if (element.kind === "signature") {
      return (
        <div
          key={element.id}
          className={`${styles.element} ${styles.signature}`}
          style={{
            ...commonStyle,
            borderColor: elementStyle.borderColor ?? "#DCE3DF",
          }}
        >
          <strong>Bon pour accord</strong><span>Date, nom et signature</span>
        </div>
      );
    }

    const content = resolveText(element.content);
    const text = <span className={styles.textContent}>{content}</span>;
    if (element.kind === "heading") {
      const level = element.level ?? 1;
      const Heading = `h${level}` as "h1";
      return <div key={element.id} className={styles.element} style={commonStyle}><Heading className={styles.heading}>{text}</Heading></div>;
    }
    return <div key={element.id} className={styles.element} style={commonStyle}>{text}</div>;
  };

  return (
    <div className={styles.viewport} ref={viewportRef}>
      <div className={styles.pages}>
        {design.pages.map((page, index) => (
          <article className={styles.pageGroup} key={page.id} aria-label={`${page.name}, page ${index + 1}`}>
            <div className={styles.pageLabel}>
              <span>Page {index + 1}</span>
              <small>{page.name}</small>
            </div>
            <div
              className={styles.pageShell}
              style={{
                width: QUOTE_CANVAS_WIDTH * scale,
                height: QUOTE_CANVAS_HEIGHT * scale,
              }}
            >
              <div
                className={styles.page}
                style={{
                  width: QUOTE_CANVAS_WIDTH,
                  height: QUOTE_CANVAS_HEIGHT,
                  transform: `scale(${scale})`,
                }}
              >
                {orderedElements(page.elements).map(renderElement)}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
