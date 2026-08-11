import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useParams } from "react-router-dom";
import { verifySignature } from "@/features/quotes/api/signature.api";
import styles from "./SignatureVerificationPage.module.css";

function formatDate(value: string | null): string {
  if (!value) return "Date inconnue";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "full",
    timeStyle: "long",
  }).format(date);
}

/**
 * Page publique de vérification, cible du QR code apposé sur le devis signé.
 *
 * Volontairement dissociée du lien de consultation : ce lien est destiné à
 * circuler (conseil, expert-comptable, juridiction) et ne doit jamais donner
 * accès au devis lui-même. Elle n'expose qu'un verdict et des empreintes.
 */
export default function SignatureVerificationPage() {
  const { signatureId } = useParams<{ signatureId: string }>();

  const verification = useQuery({
    queryKey: ["signature-verification", signatureId],
    queryFn: () => verifySignature(signatureId as string),
    enabled: Boolean(signatureId),
    retry: false,
  });

  if (verification.isLoading) {
    return (
      <main className={styles.page}>
        <div className={styles.card}>
          <LoaderCircle size={20} className={styles.spinner} />
          Vérification en cours…
        </div>
      </main>
    );
  }

  if (verification.isError || !verification.data) {
    return (
      <main className={styles.page}>
        <div className={styles.card} data-state="unknown">
          <ShieldAlert size={26} />
          <h1>Signature introuvable</h1>
          <p>
            Aucune signature ne correspond à cet identifiant. Vérifiez le lien
            ou le code figurant sur le document.
          </p>
        </div>
      </main>
    );
  }

  const result = verification.data;
  const isValid = result.chainValid && result.status === "signed";

  return (
    <main className={styles.page}>
      <div className={styles.card} data-state={isValid ? "valid" : "broken"}>
        {isValid ? <BadgeCheck size={30} /> : <ShieldAlert size={30} />}

        <h1>
          {isValid
            ? "Signature authentique"
            : "Cette signature ne peut pas être confirmée"}
        </h1>

        <p>
          {isValid
            ? "Le journal d’audit de cette signature est cohérent : aucune de ses étapes n’a été modifiée depuis la signature."
            : "Le journal d’audit de cette signature présente une incohérence, ou la signature n’a jamais été menée à son terme. Rapprochez-vous de votre interlocuteur."}
        </p>

        <dl className={styles.facts}>
          <div>
            <dt>Signataire</dt>
            <dd>{result.signerFullName ?? "Non renseigné"}</dd>
          </div>
          <div>
            <dt>Signé le</dt>
            <dd>{formatDate(result.signedAt)}</dd>
          </div>
          <div>
            <dt>Étapes journalisées</dt>
            <dd>{result.eventCount}</dd>
          </div>
          {result.timestampAuthority && (
            <div>
              <dt>Horodatage qualifié</dt>
              <dd>{result.timestampAuthority}</dd>
            </div>
          )}
          {result.sourceDocumentSha256 && (
            <div className={styles.wide}>
              <dt>Empreinte du devis présenté au signataire</dt>
              <dd className={styles.hash}>{result.sourceDocumentSha256}</dd>
              <p className={styles.hint}>
                C’est celle imprimée sur la page d’attestation de votre PDF.
              </p>
            </div>
          )}
          {result.signedDocumentSha256 && (
            <div className={styles.wide}>
              <dt>Empreinte du document signé final</dt>
              <dd className={styles.hash}>{result.signedDocumentSha256}</dd>
              <p className={styles.hint}>
                C’est celle du fichier que vous avez téléchargé, attestation
                incluse.
              </p>
            </div>
          )}
        </dl>

        <p className={styles.legal}>
          <ShieldCheck size={14} />
          Ces deux empreintes sont différentes, et c’est normal : celle imprimée
          sur la page d’attestation porte sur le devis <strong>avant</strong>{" "}
          fusion avec cette page, un document ne pouvant pas contenir sa propre
          empreinte. Elle ne peut donc jamais être identique à celle du PDF
          final. Pour contrôler le fichier en votre possession, calculez son
          empreinte SHA-256 et comparez-la à celle du{" "}
          <strong>document signé final</strong> : si elle diffère, le document a
          été modifié après signature.
        </p>
      </div>
    </main>
  );
}
