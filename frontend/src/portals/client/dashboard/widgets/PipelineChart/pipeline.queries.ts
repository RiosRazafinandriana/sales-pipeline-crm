import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getPipeline } from "./pipeline.api";

export function usePipeline(projectId: string | undefined) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.stats.pipeline(projectId)
      : ["dashboard", "pipeline", "disabled"],
    queryFn: () => {
      if (!projectId) {
        throw new Error("Le projet est requis pour charger le pipeline");
      }

      return getPipeline(projectId);
    },
    enabled: Boolean(projectId),
  });
}
