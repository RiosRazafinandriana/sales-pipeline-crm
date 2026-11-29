export type QuoteLineItem = {
  description: string;
  quantity: number;
  unitPriceHt: number;
};

export type QuoteDesignElementKind =
  | "text"
  | "heading"
  | "image"
  | "box"
  | "container"
  | "divider"
  | "line"
  | "variable"
  | "lineItems"
  | "totals"
  | "signature";

export type QuoteDesignElement = {
  id: string;
  kind: QuoteDesignElementKind;
  x: number;
  y: number;
  width: number;
  height: number;
  parentId?: string;
  content?: string;
  src?: string;
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  style?: {
    color?: string;
    backgroundColor?: string;
    borderColor?: string;
    fontSize?: number;
    fontWeight?: "normal" | "bold";
    textAlign?: "left" | "center" | "right";
    borderWidth?: number;
    borderRadius?: number;
    opacity?: number;
    lineDirection?: "ascending" | "descending";
  };
};

export type QuoteDesign = {
  version: 1;
  pages: Array<{
    id: string;
    name: string;
    elements: QuoteDesignElement[];
  }>;
};

export type QuoteTemplate = {
  id: string;
  projectId: string;
  name: string;
  issuerName: string;
  issuerAddress: string;
  issuerEmail: string;
  issuerPhone: string;
  issuerRegistration: string;
  defaultSubject: string;
  defaultIntroduction: string;
  defaultTerms: string;
  footerText: string;
  currency: string;
  defaultTaxRate: number;
  validityDays: number;
  accentColor: string;
  defaultLineItems: QuoteLineItem[];
  logoUrl: string | null;
  coverImageUrl: string | null;
  isDefault: boolean;
  design: QuoteDesign | null;
  updatedAt: string;
};

export type SaveQuoteTemplateInput = Omit<
  QuoteTemplate,
  "id" | "projectId" | "updatedAt" | "logoUrl" | "coverImageUrl" | "isDefault"
>;

export type CreateQuoteInput = {
  templateId?: string;
  design?: QuoteDesign;
  subject: string;
  introduction?: string;
  terms?: string;
  taxRate: number;
  validityDays: number;
  lineItems: QuoteLineItem[];
};

export type QuoteAttachment = {
  id: string;
  number: string;
  status: string;
  amountHt?: number;
  taxRate?: number;
  amountTtc?: number;
  currency: string;
  validUntil?: string;
  documentUrl: string;
  fileName: string;
  createdAt: string;
  sentAt?: string;
  publicUrl?: string;
  paidAmount?: number;
  paymentStatus?: QuotePaymentStatus;
  lastPaymentAt?: string;
};

export type QuotePaymentStatus = "unpaid" | "partial" | "paid";
export type QuotePaymentMethod =
  | "bank_transfer"
  | "card"
  | "cash"
  | "check"
  | "other";

export type QuotePayment = {
  id: string;
  amount: number;
  currency: string;
  paidAt: string;
  method: QuotePaymentMethod;
  reference?: string;
  note?: string;
  createdAt: string;
};

export type QuotePaymentSummary = {
  quoteId: string;
  currency: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: QuotePaymentStatus;
  payments: QuotePayment[];
};

export type RecordQuotePaymentInput = {
  amount: number;
  paidAt: string;
  method: QuotePaymentMethod;
  reference?: string;
  note?: string;
  requestId: string;
};

export type PublicQuoteConsultation = {
  id: string;
  number: string;
  status: string;
  amountHt: number;
  amountTtc: number;
  taxRate: number;
  currency: string;
  validUntil: string;
  createdAt: string;
  documentUrl: string;
  fileName: string;
  lead: {
    id?: string;
    name: string;
    email: string;
    phone: string;
  };
  consultation: {
    viewedAt: string | null;
    acceptedAt: string | null;
    rejectedAt: string | null;
    rejectionReason: string | null;
  };
  editable: boolean;
  editor: {
    templateId: string | null;
    templateSnapshot: QuoteTemplate | null;
    subject: string;
    introduction: string;
    terms: string;
    validityDays: number;
    lineItems: QuoteLineItem[];
    design: QuoteDesign | null;
  } | null;
};
