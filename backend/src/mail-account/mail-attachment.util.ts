import { BadRequestException } from '@nestjs/common';
import { extname } from 'node:path';

export const MAX_MAIL_ATTACHMENTS = 5;
export const MAX_MAIL_ATTACHMENT_SIZE = 5 * 1024 * 1024;
export const MAX_MAIL_ATTACHMENTS_TOTAL_SIZE = 20 * 1024 * 1024;

export interface UploadedMailAttachment {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface MailAttachment {
  filename: string;
  contentType: string;
  content: Buffer;
}

type AttachmentSpecification = {
  contentType: string;
  matchesContent: (content: Buffer) => boolean;
};

const ZIP_SIGNATURES = [
  Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  Buffer.from([0x50, 0x4b, 0x05, 0x06]),
  Buffer.from([0x50, 0x4b, 0x07, 0x08]),
];

const ATTACHMENT_SPECIFICATIONS: Record<string, AttachmentSpecification> = {
  '.pdf': {
    contentType: 'application/pdf',
    matchesContent: (content) =>
      content.subarray(0, 5).equals(Buffer.from('%PDF-')),
  },
  '.png': {
    contentType: 'image/png',
    matchesContent: (content) =>
      content
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  '.jpg': {
    contentType: 'image/jpeg',
    matchesContent: matchesJpeg,
  },
  '.jpeg': {
    contentType: 'image/jpeg',
    matchesContent: matchesJpeg,
  },
  '.docx': {
    contentType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    matchesContent: (content) =>
      matchesZip(content) && content.includes(Buffer.from('word/')),
  },
  '.xlsx': {
    contentType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    matchesContent: (content) =>
      matchesZip(content) && content.includes(Buffer.from('xl/')),
  },
};

export const MAIL_ATTACHMENT_ACCEPT = Object.keys(
  ATTACHMENT_SPECIFICATIONS,
).join(',');

function matchesZip(content: Buffer): boolean {
  return ZIP_SIGNATURES.some((signature) =>
    content.subarray(0, signature.length).equals(signature),
  );
}

function matchesJpeg(content: Buffer): boolean {
  return (
    content.length >= 3 &&
    content[0] === 0xff &&
    content[1] === 0xd8 &&
    content[2] === 0xff
  );
}

function sanitizeFilename(value: string): string {
  const basename =
    value
      .replaceAll('\\', '/')
      .split('/')
      .pop()
      ?.replace(/[\u0000-\u001f\u007f]/g, '')
      .trim() ?? '';
  const extension = extname(basename).toLowerCase();
  const stem = basename.slice(
    0,
    Math.max(0, basename.length - extension.length),
  );
  const safeStem = stem.slice(0, 170).trim() || 'piece-jointe';

  return `${safeStem}${extension}`;
}

export function validateMailAttachments(
  files: UploadedMailAttachment[],
): MailAttachment[] {
  if (files.length > MAX_MAIL_ATTACHMENTS) {
    throw new BadRequestException(
      `Vous pouvez joindre au maximum ${MAX_MAIL_ATTACHMENTS} fichiers.`,
    );
  }

  const totalSize = files.reduce((sum, file) => sum + file.buffer.length, 0);
  if (totalSize > MAX_MAIL_ATTACHMENTS_TOTAL_SIZE) {
    throw new BadRequestException(
      'La taille totale des pièces jointes ne doit pas dépasser 20 Mo.',
    );
  }

  return files.map((file) => {
    const filename = sanitizeFilename(file.originalname);
    const extension = extname(filename).toLowerCase();
    const specification = ATTACHMENT_SPECIFICATIONS[extension];

    if (!specification) {
      throw new BadRequestException(
        `Le format du fichier « ${filename} » n'est pas autorisé.`,
      );
    }

    if (file.buffer.length === 0) {
      throw new BadRequestException(`Le fichier « ${filename} » est vide.`);
    }

    if (file.buffer.length > MAX_MAIL_ATTACHMENT_SIZE) {
      throw new BadRequestException(
        `Le fichier « ${filename} » dépasse la limite de 5 Mo.`,
      );
    }

    if (!specification.matchesContent(file.buffer)) {
      throw new BadRequestException(
        `Le contenu du fichier « ${filename} » ne correspond pas à son format.`,
      );
    }

    return {
      filename,
      contentType: specification.contentType,
      content: file.buffer,
    };
  });
}
