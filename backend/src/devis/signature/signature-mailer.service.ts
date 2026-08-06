import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

export interface SignatureMailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface SignatureMail {
  to: string;
  subject: string;
  text: string;
  attachments?: SignatureMailAttachment[];
}

/**
 * Expéditeur transactionnel dédié au tunnel de signature.
 *
 * Volontairement distinct de `MailService` : celui-ci envoie depuis le compte
 * Gmail OAuth d'un commercial, ce qui est le bon comportement pour la
 * correspondance commerciale mais pas ici. Le code de validation et les preuves
 * partent d'endpoints publics, sans utilisateur connecté, et ne doivent pas
 * cesser de fonctionner parce qu'un commercial a déconnecté sa boîte ou quitté
 * l'entreprise.
 */
@Injectable()
export class SignatureMailerService {
  private readonly logger = new Logger(SignatureMailerService.name);
  private transporter: Transporter | null = null;

  isConfigured(): boolean {
    return Boolean(process.env.SIGNATURE_MAIL_HOST && this.from());
  }

  async send(mail: SignatureMail): Promise<void> {
    const transporter = this.getTransporter();

    try {
      await transporter.sendMail({
        from: this.from(),
        to: mail.to,
        subject: mail.subject,
        text: mail.text,
        attachments: mail.attachments,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Envoi transactionnel vers ${mail.to} échoué: ${reason}`,
      );
      throw new InternalServerErrorException(
        "L'envoi du message n'a pas abouti. Réessayez dans quelques instants.",
      );
    }
  }

  private from(): string | undefined {
    return process.env.SIGNATURE_MAIL_FROM;
  }

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const host = process.env.SIGNATURE_MAIL_HOST;
    const from = this.from();

    // Échec explicite plutôt que silencieux : sans expéditeur, aucun code de
    // validation ne peut partir, et laisser le tunnel se poursuivre donnerait au
    // signataire une erreur incompréhensible plus loin dans le parcours.
    if (!host || !from) {
      throw new InternalServerErrorException(
        "La signature électronique n'est pas configurée sur ce serveur.",
      );
    }

    const port = Number(process.env.SIGNATURE_MAIL_PORT ?? 587);
    const user = process.env.SIGNATURE_MAIL_USER;
    const pass = process.env.SIGNATURE_MAIL_PASSWORD;

    this.transporter = createTransport({
      host,
      port,
      // 465 est le port du SMTP implicitement chiffré ; les autres passent par
      // STARTTLS, que nodemailer négocie avec `secure: false`.
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });

    return this.transporter;
  }
}
