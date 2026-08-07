import type { FollowUpStatus, FollowUpTask } from "./follow-up.types";

const STATUS_PRIORITY: Record<FollowUpStatus, number> = {
  pending_approval: 0,
  sending: 0,
  scheduled: 1,
  sent: 2,
  skipped: 3,
  cancelled: 4,
};

export function compareFollowUpPriority(
  left: FollowUpTask,
  right: FollowUpTask,
): number {
  return (
    STATUS_PRIORITY[left.status] - STATUS_PRIORITY[right.status] ||
    new Date(left.scheduledAt).getTime() -
      new Date(right.scheduledAt).getTime()
  );
}

export function getLeadFollowUpSummary(
  tasks: FollowUpTask[],
  leadId: string,
  quoteId?: string,
) {
  const related = tasks
    .filter(
      (task) =>
        task.leadId === leadId || Boolean(quoteId && task.quoteId === quoteId),
    )
    .sort(compareFollowUpPriority);
  const pending = related.find((task) =>
    ["pending_approval", "sending"].includes(task.status),
  );
  const nextScheduled = related.find((task) => task.status === "scheduled");
  const sent = related
    .filter((task) => task.status === "sent")
    .sort(
      (left, right) =>
        new Date(right.sentAt ?? right.scheduledAt).getTime() -
        new Date(left.sentAt ?? left.scheduledAt).getTime(),
    );
  const hasActive = related.some((task) =>
    ["scheduled", "pending_approval", "sending"].includes(task.status),
  );

  return {
    tasks: related,
    pending,
    nextScheduled,
    sent,
    cycleComplete:
      related.length > 0 &&
      !hasActive &&
      related.every((task) =>
        ["sent", "skipped", "cancelled"].includes(task.status),
      ),
  };
}

export function formatFollowUpDay(delayDays: number | null): string {
  return typeof delayDays === "number" ? `J${delayDays}` : "programmée";
}
