import type { QuoteDesign, QuoteDesignElement, QuoteDesignElementKind } from "../model/quote.types";

export const QUOTE_CANVAS_WIDTH = 794;
export const QUOTE_CANVAS_HEIGHT = 1123;

export const QUOTE_VARIABLES = [
  ["Numéro du devis", "{{quote_number}}"],
  ["Objet", "{{subject}}"],
  ["Introduction", "{{introduction}}"],
  ["Conditions", "{{terms}}"],
  ["Nom du client", "{{client_name}}"],
  ["E-mail client", "{{client_email}}"],
  ["Téléphone client", "{{client_phone}}"],
  ["Entreprise", "{{issuer_name}}"],
  ["Adresse entreprise", "{{issuer_address}}"],
  ["Date de création", "{{created_at}}"],
  ["Date de validité", "{{valid_until}}"],
  ["Total HT", "{{total_ht}}"],
  ["Total TTC", "{{total_ttc}}"],
] as const;

export function createQuoteElement(kind: QuoteDesignElementKind): QuoteDesignElement {
  const base = {
    id: crypto.randomUUID(),
    kind,
    x: 70,
    y: 80,
    width: 300,
    height: 60,
    style: {
      color: "#1A2420",
      backgroundColor: "#FFFFFF",
      borderColor: "#DCE3DF",
      fontSize: 16,
      fontWeight: "normal" as const,
      textAlign: "left" as const,
      borderWidth: 0,
      borderRadius: 0,
      opacity: 1,
    },
  };
  if (kind === "heading") return { ...base, content: "Nouveau titre", level: 1, height: 70, style: { ...base.style, fontSize: 32, fontWeight: "bold" } };
  if (kind === "text") return { ...base, content: "Votre texte ici. Double-cliquez ou utilisez le panneau de droite pour le modifier.", height: 90 };
  if (kind === "variable") return { ...base, content: "{{client_name}}", height: 42, style: { ...base.style, fontWeight: "bold" } };
  if (kind === "box") return { ...base, width: 360, height: 180, style: { ...base.style, backgroundColor: "#F3F7F5", borderWidth: 1, borderRadius: 8 } };
  if (kind === "container") return { ...base, width: 500, height: 280, style: { ...base.style, backgroundColor: "#F8FAF9", borderColor: "#9EAEA5", borderWidth: 1, borderRadius: 10 } };
  if (kind === "divider") return { ...base, width: 500, height: 20, style: { ...base.style, borderColor: "#1F7A5C", borderWidth: 2 } };
  if (kind === "line") return { ...base, width: 300, height: 120, style: { ...base.style, borderColor: "#1F7A5C", borderWidth: 3, lineDirection: "ascending" as const } };
  if (kind === "image") return { ...base, width: 260, height: 180, src: "" };
  if (kind === "lineItems") return { ...base, x: 55, y: 430, width: 684, height: 260, style: { ...base.style, backgroundColor: "#1F7A5C" } };
  if (kind === "totals") return { ...base, x: 445, y: 720, width: 294, height: 130, style: { ...base.style, backgroundColor: "#1F7A5C" } };
  return { ...base, x: 55, y: 900, width: 300, height: 130, style: { ...base.style, borderWidth: 1 } };
}

export function createDefaultQuoteDesign(): QuoteDesign {
  const title = createQuoteElement("heading");
  title.content = "DEVIS {{quote_number}}";
  title.x = 55;
  title.y = 55;
  title.width = 500;
  const issuer = createQuoteElement("variable");
  issuer.content = "{{issuer_name}}\n{{issuer_address}}\n{{issuer_email}}";
  issuer.x = 55;
  issuer.y = 145;
  issuer.height = 90;
  const client = createQuoteElement("variable");
  client.content = "DESTINATAIRE\n{{client_name}}\n{{client_email}}\n{{client_phone}}";
  client.x = 470;
  client.y = 145;
  client.width = 270;
  client.height = 110;
  const subject = createQuoteElement("heading");
  subject.content = "{{subject}}";
  subject.level = 2;
  subject.x = 55;
  subject.y = 290;
  subject.width = 684;
  subject.style = { ...subject.style, fontSize: 24 };
  const intro = createQuoteElement("variable");
  intro.content = "{{introduction}}";
  intro.x = 55;
  intro.y = 350;
  intro.width = 684;
  return {
    version: 1,
    pages: [{
      id: crypto.randomUUID(),
      name: "Page 1",
      elements: [title, issuer, client, subject, intro, createQuoteElement("lineItems"), createQuoteElement("totals"), createQuoteElement("signature")],
    }],
  };
}

export function cloneQuoteDesign(design: QuoteDesign): QuoteDesign {
  return structuredClone(design);
}
