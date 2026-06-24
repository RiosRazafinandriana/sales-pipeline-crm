import { mockStats } from "./stats.mock";
import type { StatCardProps } from "./StatCard";

export async function getStats(): Promise<StatCardProps[]> {
  return mockStats;
}
