import apiClient from "@/shared/api/apiClient";
import type {
  MailTemplate,
  MailTemplateKind,
  SaveMailTemplateInput,
} from "../model/mailTemplate.types";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export async function getMailTemplate(
  projectId: string,
  kind: MailTemplateKind,
): Promise<MailTemplate | null> {
  const { data } = await apiClient.get<ApiEnvelope<MailTemplate | null>>(
    `/api/commercial/mail-templates/${projectId}/${kind}`,
  );
  return data.data;
}

export async function saveMailTemplate(
  projectId: string,
  kind: MailTemplateKind,
  input: SaveMailTemplateInput,
): Promise<MailTemplate> {
  const { data } = await apiClient.put<ApiEnvelope<MailTemplate>>(
    `/api/commercial/mail-templates/${projectId}/${kind}`,
    input,
  );
  return data.data;
}

export async function importMailTemplate(
  projectId: string,
  kind: MailTemplateKind,
  file: File,
): Promise<MailTemplate> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  const { data } = await apiClient.postForm<ApiEnvelope<MailTemplate>>(
    `/api/commercial/mail-templates/${projectId}/${kind}/import`,
    formData,
  );
  return data.data;
}
