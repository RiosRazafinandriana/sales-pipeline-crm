import apiClient from "@/shared/api/apiClient";
import type {
  ConfirmSignatureInput,
  QuoteSignatureState,
  SignatureVerification,
  StartSignatureInput,
} from "../model/signature.types";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

function signatureUrl(token: string, path = ""): string {
  return `/api/public/quotes/${token}/signature${path}`;
}

export async function getSignatureState(
  token: string,
): Promise<QuoteSignatureState> {
  const { data } = await apiClient.get<ApiEnvelope<QuoteSignatureState>>(
    signatureUrl(token),
  );
  return data.data;
}

export async function startSignature(
  token: string,
  input: StartSignatureInput,
): Promise<QuoteSignatureState> {
  const { data } = await apiClient.post<ApiEnvelope<QuoteSignatureState>>(
    signatureUrl(token, "/start"),
    input,
  );
  return data.data;
}

export async function requestSignatureOtp(
  token: string,
): Promise<QuoteSignatureState> {
  const { data } = await apiClient.post<ApiEnvelope<QuoteSignatureState>>(
    signatureUrl(token, "/otp"),
  );
  return data.data;
}

export async function confirmSignature(
  token: string,
  input: ConfirmSignatureInput,
): Promise<QuoteSignatureState> {
  const { data } = await apiClient.post<ApiEnvelope<QuoteSignatureState>>(
    signatureUrl(token, "/confirm"),
    input,
  );
  return data.data;
}

/**
 * Vérification d'intégrité par identifiant de signature, hors du chemin
 * `:token` : ce lien circule et ne doit pas donner accès au devis.
 */
export async function verifySignature(
  signatureId: string,
): Promise<SignatureVerification> {
  const { data } = await apiClient.get<ApiEnvelope<SignatureVerification>>(
    `/api/public/signatures/${signatureId}/verify`,
  );
  return data.data;
}

export async function downloadSignedQuote(
  token: string,
  kind: "signed" | "evidence",
): Promise<void> {
  const { data } = await apiClient.get<Blob>(
    signatureUrl(token, `/documents/${kind}`),
    { responseType: "blob" },
  );

  const url = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = kind === "signed" ? "devis-signe.pdf" : "dossier-preuve.pdf";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
