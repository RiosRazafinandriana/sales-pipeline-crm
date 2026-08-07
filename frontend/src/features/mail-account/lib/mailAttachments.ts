export const MAX_MAIL_ATTACHMENTS = 5;
export const MAX_MAIL_ATTACHMENT_SIZE = 5 * 1024 * 1024;
export const MAX_MAIL_ATTACHMENTS_TOTAL_SIZE = 20 * 1024 * 1024;

const ALLOWED_MAIL_ATTACHMENT_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".xlsx",
  ".png",
  ".jpg",
  ".jpeg",
];

export const MAIL_ATTACHMENT_ACCEPT =
  ALLOWED_MAIL_ATTACHMENT_EXTENSIONS.join(",");

export function formatMailAttachmentSize(size: number): string {
  if (size === 0) return "0 Ko";
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} Ko`;
  }
  return `${(size / (1024 * 1024)).toLocaleString("fr-FR", {
    maximumFractionDigits: 1,
  })} Mo`;
}

export function getMailAttachmentSelectionError(
  files: File[],
): string | null {
  if (files.length > MAX_MAIL_ATTACHMENTS) {
    return `Vous pouvez joindre au maximum ${MAX_MAIL_ATTACHMENTS} fichiers.`;
  }

  const oversizedFile = files.find(
    (file) => file.size > MAX_MAIL_ATTACHMENT_SIZE,
  );
  if (oversizedFile) {
    return `Le fichier « ${oversizedFile.name} » dépasse la limite de 5 Mo.`;
  }

  const emptyFile = files.find((file) => file.size === 0);
  if (emptyFile) {
    return `Le fichier « ${emptyFile.name} » est vide.`;
  }

  const unsupportedFile = files.find((file) => {
    const lowercaseName = file.name.toLowerCase();
    return !ALLOWED_MAIL_ATTACHMENT_EXTENSIONS.some((extension) =>
      lowercaseName.endsWith(extension),
    );
  });
  if (unsupportedFile) {
    return `Le format du fichier « ${unsupportedFile.name} » n’est pas autorisé.`;
  }

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  if (totalSize > MAX_MAIL_ATTACHMENTS_TOTAL_SIZE) {
    return "La taille totale des pièces jointes ne doit pas dépasser 20 Mo.";
  }

  return null;
}

export function getMailAttachmentIdentity(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}
