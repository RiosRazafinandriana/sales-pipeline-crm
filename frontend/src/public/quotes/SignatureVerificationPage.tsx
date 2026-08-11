import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useParams } from "react-router-dom";
import { verifySignature } from "@/features/quotes/api/signature.api";
import type { DocumentIntegrity } from "@/features/quotes/model/signature.types";
import styles from "./SignatureVerificationPage.module.css";

/**
 * Le verdict porte sur le fichier réellement archivé, relu et rehaché à chaque
 * consultation. Il est donc énoncé, pas laissé à l'interprétation du lecteur.
 */
function integrityLabel(state: DocumentIntegrity): string {
  switch (state) {
    case "intact":
      return "Le document archivé a été relu : il correspond exactement à cette empreinte.";
    case "altered":
      return "Alerte : le document archivé ne correspond plus à cette empreinte. Il a été modifié depuis la signature.";
    case "missing":
      return "Alerte : le document archivé est introuvable. Son intégrité ne peut pas être confirmée.";
    case "not_sealed":
      return "Aucun document n’a encore été archivé pour cette signature.";
  }
}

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

  // Un document absent ou modifié invalide le verdict au même titre qu'un
  // journal rompu : c'est précisément ce que le lecteur vient contrôler.
  const documentsCompromised =
    result.sourceDocumentIntegrity === "altered" ||
    result.sourceDocumentIntegrity === "missing" ||
    result.signedDocumentIntegrity === "altered" ||
    result.signedDocumentIntegrity === "missing";

  const isValid =
    result.chainValid && result.status === "signed" && !documentsCompromised;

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
          {isValid &&
            "Le journal d’audit est cohérent et les documents archivés correspondent aux empreintes enregistrées lors de la signature."}
          {!isValid &&
            documentsCompromised &&
            "Un document archivé ne correspond plus à l’empreinte enregistrée lors de la signature, ou il a disparu. Ne vous fiez pas au fichier en votre possession sans vérification auprès de votre interlocuteur."}
          {!isValid &&
            !documentsCompromised &&
            "Le journal d’audit de cette signature présente une incohérence, ou la signature n’a jamais été menée à son terme. Rapprochez-vous de votre interlocuteur."}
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
              <dt>Empreinte du devis avant signature</dt>
              <dd className={styles.hash}>{result.sourceDocumentSha256}</dd>
              <p className={styles.hint}>
                {integrityLabel(result.sourceDocumentIntegrity)}
              </p>
            </div>
          )}
          {result.signedDocumentSha256 && (
            <div className={styles.wide}>
              <dt>Empreinte du devis signé</dt>
              <dd className={styles.hash}>{result.signedDocumentSha256}</dd>
              <p className={styles.hint}>
                C’est celle du fichier que vous avez téléchargé.{" "}
                {integrityLabel(result.signedDocumentIntegrity)}
              </p>
            </div>
          )}
        </dl>

        <p className={styles.legal}>
          <ShieldCheck size={14} />
          Pour contrôler vous-même le fichier en votre possession, calculez son
          empreinte SHA-256 et comparez-la à celle du{" "}
          <strong>devis signé</strong> ci-dessus. Sous Windows :{" "}
          <code>certutil -hashfile devis-signe.pdf SHA256</code>. Sous macOS ou
          Linux : <code>shasum -a 256 devis-signe.pdf</code>.
        </p>
      </div>
    </main>
  );
}
