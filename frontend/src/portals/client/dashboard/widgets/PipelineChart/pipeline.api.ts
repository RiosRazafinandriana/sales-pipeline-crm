import apiClient from "@/shared/api/apiClient";
import type { PipelineData } from "./pipeline.types";

type PipelineApiResponse = {
  success: boolean;
  data: PipelineData;
};

export async function getPipeline(projectId: string): Promise<PipelineData> {
  const response = await apiClient.get<PipelineApiResponse>(
    "/api/devis/pipeline",
    { params: { projectId } },
  );

  if (!response.data.success) {
    throw new Error("La récupération du pipeline devis a échoué");
  }

  return response.data.data;
}
