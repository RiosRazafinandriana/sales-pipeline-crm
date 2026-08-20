import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { ProjectsService } from '../projects/projects.service';
import { CallRecordingsRepository } from './call-recordings.repository';
import type { UploadedAudioFile } from './uploaded-audio-file.type';

const ALLOWED_AUDIO_TYPES = new Set(['audio/webm', 'audio/ogg', 'audio/mp4']);

@Injectable()
export class CallRecordingsService {
  constructor(
    private readonly repository: CallRecordingsRepository,
    private readonly projects: ProjectsService,
  ) {}

  async createSession(leadId: string, user: AuthenticatedUser) {
    const lead = await this.repository.findLead(leadId);
    if (!lead) throw new NotFoundException('Lead introuvable.');
    const project = await this.projects.requireAccessibleProject(
      user.id,
      lead.project_id,
    );
    if (project.callingMode !== 'browser_recording') {
      throw new BadRequestException(
        "L'enregistrement navigateur est désactivé pour ce projet.",
      );
    }
    return this.repository.create({
      project_id: lead.project_id,
      qualified_lead_id: leadId,
      commercial_id: user.id,
    });
  }

  async upload(
    id: string,
    file: UploadedAudioFile | undefined,
    durationSeconds: number,
    user: AuthenticatedUser,
  ) {
    const session = await this.requireOwnedSession(id, user);
    if (!file || !ALLOWED_AUDIO_TYPES.has(file.mimetype)) {
      await this.repository.markFailed(id);
      throw new BadRequestException('Fichier audio WebM, Ogg ou MP4 attendu.');
    }
    const extension =
      file.mimetype === 'audio/ogg'
        ? 'ogg'
        : file.mimetype === 'audio/mp4'
          ? 'm4a'
          : 'webm';
    const path = `${session.project_id}/${session.qualified_lead_id}/${session.id}.${extension}`;
    try {
      await this.repository.upload(path, file);
      await this.repository.markUploaded(id, {
        storage_path: path,
        mime_type: file.mimetype,
        size_bytes: file.size,
        duration_seconds: Math.max(0, Math.round(durationSeconds)),
      });
    } catch (error) {
      await this.repository.markFailed(id);
      throw error;
    }
    return { id, status: 'uploaded' as const };
  }

  async attach(
    id: string,
    interactionId: string | undefined,
    user: AuthenticatedUser,
  ) {
    const session = await this.requireOwnedSession(id, user);
    const resolvedInteractionId =
      interactionId ?? (await this.repository.findSessionCall(session));
    if (!resolvedInteractionId) {
      throw new BadRequestException(
        "Impossible d'identifier sans ambiguïté l'interaction de cet appel.",
      );
    }
    if (
      !(await this.repository.interactionBelongsToLead(
        resolvedInteractionId,
        session.qualified_lead_id,
      ))
    ) {
      throw new BadRequestException(
        "L'interaction ne correspond pas au lead enregistré.",
      );
    }
    await this.repository.attach(id, resolvedInteractionId);
    return { id, interactionId: resolvedInteractionId };
  }

  async listForLead(leadId: string, user: AuthenticatedUser) {
    const lead = await this.repository.findLead(leadId);
    if (!lead) throw new NotFoundException('Lead introuvable.');
    await this.projects.requireAccessibleProject(user.id, lead.project_id);
    const rows = await this.repository.listByLead(leadId);
    return Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        interactionId: row.interaction_id,
        durationSeconds: row.duration_seconds,
        mimeType: row.mime_type,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
        playbackUrl: await this.repository.signedUrl(row.storage_path!),
      })),
    );
  }

  async remove(id: string, user: AuthenticatedUser) {
    const session = await this.repository.findById(id);
    if (!session) throw new NotFoundException('Enregistrement introuvable.');
    await this.projects.requireAccessibleProject(user.id, session.project_id);
    if (session.storage_path)
      await this.repository.remove(session.storage_path);
    await this.repository.delete(id);
  }

  @Cron('0 25 3 * * *')
  async removeExpired(): Promise<void> {
    const expired = await this.repository.listExpired();
    for (const recording of expired) {
      if (recording.storage_path)
        await this.repository.remove(recording.storage_path);
      await this.repository.delete(recording.id);
    }
  }

  private async requireOwnedSession(id: string, user: AuthenticatedUser) {
    const session = await this.repository.findById(id);
    if (!session)
      throw new NotFoundException("Session d'enregistrement introuvable.");
    if (session.commercial_id !== user.id)
      throw new ForbiddenException('Session non autorisée.');
    await this.projects.requireAccessibleProject(user.id, session.project_id);
    return session;
  }
}
