import { useCallback, useEffect, useRef } from "react";
import {
  heartbeatLeadTreatment,
  releaseLeadTreatment,
} from "./commercialDashboard.api";

export function useActionTreatmentLease(
  leadId: string | null,
  mode: "manual" | "action" | null,
  actionId: string | null,
) {
  const releasedRef = useRef(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    releasedRef.current = false;
  }, [actionId, leadId, mode]);

  const release = useCallback(async () => {
    if (
      !leadId ||
      mode !== "action" ||
      !actionId ||
      releasedRef.current
    ) {
      return;
    }
    releasedRef.current = true;
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    try {
      await releaseLeadTreatment(leadId, {
        mode: "action",
        actionId,
      });
    } catch {
      // Le TTL serveur reste le filet de sécurité si la page se ferme hors ligne.
    }
  }, [actionId, leadId, mode]);

  useEffect(() => {
    if (!leadId || !mode || (mode === "action" && !actionId)) return;

    intervalRef.current = window.setInterval(() => {
      void heartbeatLeadTreatment(leadId).catch(() => undefined);
    }, 30_000);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      void release();
    };
  }, [actionId, leadId, mode, release]);

  return { release };
}
