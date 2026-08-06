import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  FileCheck2,
  LoaderCircle,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import {
  confirmSignature,
  downloadSignedQuote,
  requestSignatureOtp,
  startSignature,
} from "@/features/quotes/api/signature.api";
import { getQuoteApiErrorMessage } from "@/features/quotes/api/quote.api";
import type { QuoteSignatureState } from "@/features/quotes/model/signature.types";
import { queryKeys } from "@/shared/api/queryKeys";
import SignaturePad from "./SignaturePad";
import styles from "./SignatureTunnel.module.css";

type SignatureTunnelProps = {
  token: string;
  state: QuoteSignatureState;
  disabled?: boolean;
};

type Step = 1 | 2 | 3;

function stepFromState(state: QuoteSignatureState): Step {
  if (state.status === "otp_sent") return 3;
  if (state.status === "identified") return 2;
  return 1;
}

export default function SignatureTunnel({
  token,
  state,
  disabled,
}: SignatureTunnelProps) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>(() => stepFromState(state));
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(state.signerFullName ?? "");
  const [role, setRole] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");

  const [mention, setMention] = useState("");
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [otp, setOtp] = useState("");

  function cacheState(next: QuoteSignatureState) {
    queryClient.setQueryData(queryKeys.publicQuotes.signature(token), next);
  }

  const startMutation = useMutation({
    mutationFn: () =>
      startSignature(token, { fullName, role, phoneLast4 }),
    onSuccess: (next) => {
      cacheState(next);
      setError(null);
      setStep(2);
    },
    onError: (cause) =>
      setError(
        getQuoteApiErrorMessage(
          cause,
          "Vos informations n'ont pas pu être vérifiées.",
        ),
      ),
  });

  const otpMutation = useMutation({
    mutationFn: () => requestSignatureOtp(token),
    onSuccess: (next) => {
      cacheState(next);
      setError(null);
      setStep(3);
    },
    onError: (cause) =>
      setError(
        getQuoteApiErrorMessage(cause, "Le code n'a pas pu être envoyé."),
      ),
  });

  const confirmMutation = useMutation({
    mutationFn: () =>
      confirmSignature(token, {
        otp,
        handwrittenMention: mention,
        signatureImage: signatureImage ?? "",
        consentAccepted,
      }),
    onSuccess: (next) => {
      cacheState(next);
      setError(null);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.publicQuotes.detail(token),
      });
    },
    onError: (cause) =>
      setError(
        getQuoteApiErrorMessage(cause, "La signature n'a pas pu être finalisée."),
      ),
  });

  const isBusy =
    startMutation.isPending || otpMutation.isPending || confirmMutation.isPending;

  if (state.status === "signed") {
    return (
      <section className={styles.panel} data-state="signed">
        <div className={styles.successHead}>
          <BadgeCheck size={22} />
          <div>
            <span className={styles.eyebrow}>Signature enregistrée</span>
            <h2>Votre devis est signé</h2>
          </div>
        </div>
        <p className={styles.description}>
          Le devis signé et son dossier de preuve{" "}
          <strong>vous ont été envoyés par courriel</strong>
          {state.signerEmail ? ` à ${state.signerEmail}` : ""}. Vous n’avez rien
          d’autre à faire : conservez ces deux documents, ils attestent de votre
          engagement.
        </p>
        {state.hasSignedDocument && (
          <>
            {/* Le téléchargement n'est qu'un raccourci. Sans cette précision,
                deux boutons sous un message de confirmation laissent croire
                qu'une action reste requise. */}
            <p className={styles.optional}>
              Besoin de les récupérer tout de suite ? Ces téléchargements sont
              facultatifs, ils reprennent exactement les pièces jointes du
              courriel.
            </p>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => void downloadSignedQuote(token, "signed")}
            >
              <FileCheck2 size={16} />
              Télécharger le devis signé
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => void downloadSignedQuote(token, "evidence")}
            >
              <ShieldCheck size={16} />
              Télécharger le dossier de preuve
            </button>
          </>
        )}
      </section>
    );
  }

  const canStart =
    fullName.trim().length >= 3 &&
    role.trim().length >= 2 &&
    /^\d{4}$/.test(phoneLast4);
  const canConfirm =
    /^\d{6}$/.test(otp) &&
    mention.trim().length > 0 &&
    Boolean(signatureImage) &&
    consentAccepted;

  return (
    <section className={styles.panel}>
      <div className={styles.head}>
        <div>
          <span className={styles.eyebrow}>Signature électronique</span>
          <h2>Signer ce devis</h2>
        </div>
        <ShieldCheck size={20} />
      </div>

      <ol className={styles.steps} aria-label="Étapes de la signature">
        {(["Identité", "Engagement", "Validation"] as const).map(
          (label, index) => (
            <li
              key={label}
              data-state={
                step === index + 1
                  ? "current"
                  : step > index + 1
                    ? "done"
                    : "todo"
              }
            >
              <span>{index + 1}</span>
              {label}
            </li>
          ),
        )}
      </ol>

      {step === 1 && (
        <div className={styles.stepBody}>
          <p className={styles.description}>
            Indiquez qui signe. Ces informations figureront sur le document
            signé.
          </p>
          <div className={styles.field}>
            <label htmlFor="signer-name">Nom et prénom</label>
            <input
              id="signer-name"
              className={styles.input}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              disabled={disabled || isBusy}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="signer-role">Qualité (fonction)</label>
            <input
              id="signer-role"
              className={styles.input}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="Gérant, directrice, particulier…"
              disabled={disabled || isBusy}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="signer-phone">
              4 derniers chiffres de votre téléphone
            </label>
            <input
              id="signer-phone"
              className={styles.input}
              value={phoneLast4}
              onChange={(event) =>
                setPhoneLast4(event.target.value.replace(/\D/g, "").slice(0, 4))
              }
              inputMode="numeric"
              maxLength={4}
              disabled={disabled || isBusy}
            />
            <small className={styles.hint}>
              Le numéro que vous avez communiqué à votre interlocuteur
              commercial.
            </small>
          </div>
          <button
            type="button"
            className={styles.primary}
            disabled={disabled || isBusy || !canStart}
            onClick={() => startMutation.mutate()}
          >
            {startMutation.isPending ? (
              <LoaderCircle size={16} className={styles.spinner} />
            ) : (
              <FileCheck2 size={16} />
            )}
            Continuer
          </button>
        </div>
      )}

      {step === 2 && (
        <div className={styles.stepBody}>
          <p className={styles.description}>
            Recopiez la mention ci-dessous, puis tracez votre signature.
          </p>
          <blockquote className={styles.mentionModel}>
            {state.expectedMention}
          </blockquote>
          <div className={styles.field}>
            <label htmlFor="signer-mention">Recopiez la mention</label>
            <textarea
              id="signer-mention"
              className={styles.textarea}
              value={mention}
              onChange={(event) => setMention(event.target.value)}
              rows={3}
              disabled={disabled || isBusy}
            />
          </div>
          <div className={styles.field}>
            <span className={styles.label}>Votre signature</span>
            <SignaturePad
              disabled={disabled || isBusy}
              onChange={setSignatureImage}
            />
          </div>
          <label className={styles.consent}>
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(event) => setConsentAccepted(event.target.checked)}
              disabled={disabled || isBusy}
            />
            <span>{state.consentText}</span>
          </label>
          <button
            type="button"
            className={styles.primary}
            disabled={
              disabled ||
              isBusy ||
              !mention.trim() ||
              !signatureImage ||
              !consentAccepted
            }
            onClick={() => otpMutation.mutate()}
          >
            {otpMutation.isPending ? (
              <LoaderCircle size={16} className={styles.spinner} />
            ) : (
              <MailCheck size={16} />
            )}
            Recevoir mon code de validation
          </button>
        </div>
      )}

      {step === 3 && (
        <div className={styles.stepBody}>
          <p className={styles.description}>
            Un code à 6 chiffres vient de vous être envoyé par courriel. Il est
            valable {state.otpTtlMinutes} minutes.
          </p>
          <div className={styles.field}>
            <label htmlFor="signer-otp">Code de validation</label>
            <input
              id="signer-otp"
              className={`${styles.input} ${styles.otpInput}`}
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              disabled={disabled || isBusy}
            />
          </div>
          <button
            type="button"
            className={styles.primary}
            disabled={disabled || isBusy || !canConfirm}
            onClick={() => confirmMutation.mutate()}
          >
            {confirmMutation.isPending ? (
              <LoaderCircle size={16} className={styles.spinner} />
            ) : (
              <BadgeCheck size={16} />
            )}
            Signer le devis
          </button>
          <button
            type="button"
            className={styles.secondary}
            disabled={disabled || isBusy}
            onClick={() => otpMutation.mutate()}
          >
            Renvoyer un code
          </button>
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
