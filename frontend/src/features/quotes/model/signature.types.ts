export type QuoteSignatureStatus =
  | "pending"
  | "identified"
  | "otp_sent"
  | "signed"
  | "refused"
  | "expired"
  | "legacy";

export type QuoteSignatureState = {
  status: QuoteSignatureStatus;
  signerFullName: string | null;
  /** Adresse à laquelle les documents signés sont remis. */
  signerEmail: string | null;
  /**
   * Texte que le signataire doit recopier. Calculé par le serveur, qui le
   * revérifie à la confirmation : le pré-remplir côté client lui retirerait
   * toute valeur probante.
   */
  expectedMention: string;
  consentText: string;
  otpSentCount: number;
  otpTtlMinutes: number;
  signedAt: string | null;
  hasSignedDocument: boolean;
};

export type SignatureVerification = {
  signatureId: string;
  status: QuoteSignatureStatus;
  signedAt: string | null;
  signerFullName: string | null;
  /** Devis seul, avant fusion : c'est l'empreinte imprimée sur l'attestation. */
  sourceDocumentSha256: string | null;
  /** Devis + attestation, soit le fichier réellement téléchargé. */
  signedDocumentSha256: string | null;
  chainValid: boolean;
  eventCount: number;
  timestampAuthority: string | null;
};

export type StartSignatureInput = {
  fullName: string;
  role: string;
  phoneLast4: string;
};

export type ConfirmSignatureInput = {
  otp: string;
  handwrittenMention: string;
  signatureImage: string;
  consentAccepted: boolean;
};
