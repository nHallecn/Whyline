import type {
  ForgetRequest,
  ImproveRequest,
  RecallRequest,
  RecallResponse,
  RememberRequest,
  WorkspaceSnapshot,
} from "../shared/contracts";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string; detail?: string }
      | null;
    throw new Error(body?.detail || body?.error || `Request failed (${response.status})`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  workspace: () => request<WorkspaceSnapshot>("/api/workspace"),
  seed: () =>
    request<WorkspaceSnapshot>("/api/seed", {
      method: "POST",
      body: "{}",
    }),
  recall: (body: RecallRequest) =>
    request<RecallResponse>("/api/recall", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  remember: (body: RememberRequest) =>
    request<WorkspaceSnapshot>("/api/remember", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  improve: (body: ImproveRequest) =>
    request<WorkspaceSnapshot>("/api/improve", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forget: (body: ForgetRequest) =>
    request<WorkspaceSnapshot>("/api/forget", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  reset: () =>
    request<WorkspaceSnapshot>("/api/reset", {
      method: "POST",
      body: "{}",
    }),
};

