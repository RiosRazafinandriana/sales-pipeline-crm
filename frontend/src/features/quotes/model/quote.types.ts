export type QuoteLineItem = {
  description: string;
  quantity: number;
  unitPriceHt: number;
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
  updatedAt: string;
};

export type SaveQuoteTemplateInput = Omit<
  QuoteTemplate,
  "id" | "projectId" | "updatedAt" | "logoUrl" | "coverImageUrl"
>;

export type CreateQuoteInput = {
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
  publicUrl?: string;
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
};
