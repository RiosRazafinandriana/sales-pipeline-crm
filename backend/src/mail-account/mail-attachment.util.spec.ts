import { BadRequestException } from '@nestjs/common';
import {
  MAX_MAIL_ATTACHMENT_SIZE,
  type UploadedMailAttachment,
  validateMailAttachments,
} from './mail-attachment.util';

function uploadedFile(
  originalname: string,
  buffer: Buffer,
): UploadedMailAttachment {
  return {
    originalname,
    mimetype: 'application/octet-stream',
    size: buffer.length,
    buffer,
  };
}

describe('validateMailAttachments', () => {
  it.each([
    ['devis.pdf', Buffer.from('%PDF-1.7 contenu'), 'application/pdf'],
    [
      'photo.png',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      'image/png',
    ],
    ['photo.jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'],
    [
      'proposition.docx',
      Buffer.concat([
        Buffer.from([0x50, 0x4b, 0x03, 0x04]),
        Buffer.from('word/document.xml'),
      ]),
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    [
      'tarifs.xlsx',
      Buffer.concat([
        Buffer.from([0x50, 0x4b, 0x03, 0x04]),
        Buffer.from('xl/workbook.xml'),
      ]),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  ])('accepts a valid %s', (filename, content, contentType) => {
    const [attachment] = validateMailAttachments([
      uploadedFile(`C:\\fakepath\\${filename}`, content),
    ]);

    expect(attachment).toMatchObject({ filename, contentType, content });
  });

  it('rejects a file whose content does not match its extension', () => {
    expect(() =>
      validateMailAttachments([
        uploadedFile('faux-devis.pdf', Buffer.from('MZ executable')),
      ]),
    ).toThrow(BadRequestException);
  });

  it('rejects files larger than 5 MB', () => {
    expect(() =>
      validateMailAttachments([
        uploadedFile(
          'devis.pdf',
          Buffer.concat([
            Buffer.from('%PDF-'),
            Buffer.alloc(MAX_MAIL_ATTACHMENT_SIZE),
          ]),
        ),
      ]),
    ).toThrow('dépasse la limite de 5 Mo');
  });

  it('rejects more than five files', () => {
    const files = Array.from({ length: 6 }, (_, index) =>
      uploadedFile(`devis-${index}.pdf`, Buffer.from('%PDF-1.7')),
    );

    expect(() => validateMailAttachments(files)).toThrow(
      'au maximum 5 fichiers',
    );
  });
});
