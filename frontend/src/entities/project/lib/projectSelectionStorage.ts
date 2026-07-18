function getSelectionKey(userId: string): string {
  return `monetiq-flow.selected-project.${userId}`;
}

export function getStoredProjectId(userId: string): string | null {
  return window.sessionStorage.getItem(getSelectionKey(userId));
}

export function storeProjectId(userId: string, projectId: string): void {
  window.sessionStorage.setItem(getSelectionKey(userId), projectId);
}

export function clearStoredProjectId(userId: string): void {
  window.sessionStorage.removeItem(getSelectionKey(userId));
}
