export type AssignmentDiff = {
  toAdd: string[];
  toRemove: string[];
};

export function diffAssignments(
  current: string[],
  target: string[],
): AssignmentDiff {
  const desired = [...new Set(target)];
  const existing = new Set(current);
  const wanted = new Set(desired);

  return {
    toRemove: current.filter((id) => !wanted.has(id)),
    toAdd: desired.filter((id) => !existing.has(id)),
  };
}
