import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { SendMailDto } from './dto/send-mail.dto';
import { MailController } from './mail.controller';
import { MailService } from './mail.service';

describe('MailController', () => {
  it('uses the authenticated user when sending mail', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'message-1' });
    const controller = new MailController({
      sendMail,
    } as unknown as MailService);
    const user: AuthenticatedUser = {
      id: '845db62f-b0a8-47f7-9dd5-d15bd9bf3ddc',
      email: 'commercial@example.com',
    };
    const dto: SendMailDto = {
      to: 'lead@example.com',
      subject: 'Proposition',
      body: 'Bonjour',
    };

    await controller.sendMail(dto, user, []);

    expect(sendMail).toHaveBeenCalledWith(user, dto, []);
  });
});
