export type MemoryKind =
  | "decision"
  | "evidence"
  | "assumption"
  | "commitment"
  | "outcome"
  | "source";

export type MemoryStatus = "active" | "at-risk" | "superseded" | "resolved";

export interface MemoryNode {
  id: string;
  title: string;
  summary: string;
  kind: MemoryKind;
  status: MemoryStatus;
  confidence: number;
  occurredAt: string;
  source: string;
  dataId?: string;
  x: number;
  y: number;
}

export interface MemoryEdge {
  id: string;
  source: string;
  target: string;
  relation:
    | "supports"
    | "depends on"
    | "contradicts"
    | "produced"
    | "blocks";
  active: boolean;
}

export interface ActivityEvent {
  id: string;
  operation: "remember" | "recall" | "improve" | "forget";
  title: string;
  detail: string;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  dataset: string;
  sessionId: string;
  mode: "cognee" | "demo";
  ready: boolean;
  seeded: boolean;
  nodes: MemoryNode[];
  edges: MemoryEdge[];
  activity: ActivityEvent[];
}

export interface RecallRequest {
  query: string;
}

export interface RecallResponse {
  id: string;
  query: string;
  answer: string;
  route: "graph" | "session" | "hybrid";
  confidence: number;
  latencyMs: number;
  sources: Array<{
    nodeId: string;
    label: string;
    excerpt: string;
  }>;
  affectedNodeIds: string[];
  qaId?: string;
}

export interface RememberRequest {
  title: string;
  content: string;
  source?: string;
  kind?: MemoryKind;
  durable?: boolean;
}

export interface ImproveRequest {
  recallId?: string;
  helpful: boolean;
  note?: string;
}

export interface ForgetRequest {
  nodeId: string;
}

export interface ApiError {
  error: string;
  detail?: string;
}
