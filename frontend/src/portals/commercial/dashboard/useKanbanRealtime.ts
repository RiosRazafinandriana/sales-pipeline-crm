import { useEffect, useEffectEvent, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { env } from "@/app/config/env";
import { queryKeys } from "@/shared/api/queryKeys";
import { getAccessToken } from "@/shared/auth/tokenStorage";
import { commercialApiConfig } from "./commercialApiConfig";
import { ALL_PIPELINE_STATUS_KEYS } from "./commercialDashboard.constants";
import type { LeadStatus } from "./commercialDashboard.types";

export type KanbanRealtimeStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline";

export type KanbanRealtimeEvent = {
  entity: "lead" | "interaction" | "quote" | "appointment";
  operation: "insert" | "update" | "delete";
  projectId: string;
  leadId: string;
  previousStatus: LeadStatus | null;
  nextStatus: LeadStatus | null;
  version: number;
  occurredAt: string;
};

type StreamPayload =
  | { kind: "change"; event: KanbanRealtimeEvent }
  | { kind: "heartbeat"; occurredAt: string };

const PIPELINE_STATUSES = new Set<string>(ALL_PIPELINE_STATUS_KEYS);

export function useKanbanRealtime(
  projectId: string | undefined,
  onLeadChanged?: (event: KanbanRealtimeEvent) => void,
): KanbanRealtimeStatus {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<KanbanRealtimeStatus>("connecting");
  const notifyLeadChanged = useEffectEvent((event: KanbanRealtimeEvent) => {
    onLeadChanged?.(event);
  });

  useEffect(() => {
    if (!projectId) {
      return;
    }

    const controller = new AbortController();
    const pendingStatuses = new Set<LeadStatus>();
    let flushTimer: number | undefined;
    let reconnectTimer: number | undefined;
    let reconnectAttempt = 0;
    let connectedOnce = false;

    const flushChanges = () => {
      const statuses = [...pendingStatuses];
      pendingStatuses.clear();
      flushTimer = undefined;
      void Promise.all(
        statuses.map((leadStatus) =>
          queryClient.invalidateQueries({
            queryKey: queryKeys.leads.dashboard(projectId, {
              status: leadStatus,
            }),
            exact: true,
          }),
        ),
      );
    };

    const scheduleColumnRefresh = (event: KanbanRealtimeEvent) => {
      [event.previousStatus, event.nextStatus].forEach((leadStatus) => {
        if (leadStatus && PIPELINE_STATUSES.has(leadStatus)) {
          pendingStatuses.add(leadStatus);
        }
      });
      if (event.entity === "interaction") {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.interactions.byLead(event.leadId),
        });
      }
      if (event.entity === "appointment") {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.appointments.all(projectId),
        });
      }
      if (flushTimer === undefined) {
        flushTimer = window.setTimeout(flushChanges, 80);
      }
      notifyLeadChanged(event);
    };

    const processBlock = (block: string) => {
      const data = block
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (!data) return;
      try {
        const payload = JSON.parse(data) as StreamPayload;
        if (payload.kind === "change") {
          scheduleColumnRefresh(payload.event);
        }
      } catch {
        // Ignore un bloc incomplet ou non JSON; la prochaine trame reste lisible.
      }
    };

    const connect = async (): Promise<void> => {
      const accessToken = getAccessToken();
      if (!accessToken) {
        setStatus("offline");
        return;
      }

      setStatus(connectedOnce ? "reconnecting" : "connecting");
      try {
        const url = new URL(commercialApiConfig.realtimeEventsPath, env.apiUrl);
        url.searchParams.set("projectId", projectId);
        const response = await fetch(url, {
          headers: {
            Accept: "text/event-stream",
            Authorization: `Bearer ${accessToken}`,
          },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          throw new Error(`Flux Kanban indisponible (${response.status}).`);
        }

        if (connectedOnce) {
          await queryClient.invalidateQueries({
            queryKey: queryKeys.leads.dashboard(projectId),
          });
        }
        connectedOnce = true;
        reconnectAttempt = 0;
        setStatus("connected");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (!controller.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) throw new Error("Flux Kanban interrompu.");
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() ?? "";
          blocks.forEach(processBlock);
        }
      } catch {
        if (controller.signal.aborted) return;
        setStatus("reconnecting");
        reconnectAttempt += 1;
        const delay = Math.min(1_000 * 2 ** (reconnectAttempt - 1), 15_000);
        reconnectTimer = window.setTimeout(() => void connect(), delay);
      }
    };

    void connect();
    return () => {
      controller.abort();
      if (flushTimer !== undefined) window.clearTimeout(flushTimer);
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
    };
  }, [projectId, queryClient]);

  return projectId ? status : "offline";
}
