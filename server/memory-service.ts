import { randomUUID } from "node:crypto";
import type {
  ActivityEvent,
  ForgetRequest,
  ImproveRequest,
  MemoryEdge,
  MemoryKind,
  MemoryNode,
  RecallResponse,
  RememberRequest,
  WorkspaceSnapshot,
} from "../shared/contracts.js";
import {
  DATASET_NAME,
  SESSION_ID,
  seedEdges,
  seedNodes,
  toMemoryEnvelope,
} from "./demo-data.js";

interface CogneeDataRecord {
  id: string;
  created_at?: string;
}

interface CogneeRecallResult {
  items: Array<{
    source: "session" | "graph" | "trace" | "graph_context";
    content: Record<string, unknown>;
    score: number;
  }>;
  searchTypeUsed: string | null;
  autoRouted: boolean;
  searchResponse: {
    result: { kind: string; data: unknown };
    context: Record<string, Array<{ id?: string; score?: number; payload?: Record<string, unknown> }>> | null;
    graphs:
      | Record<
          string,
          {
            nodes: Array<{ id: string; label: string }>;
            edges: Array<{ source: string; target: string; relationship: string }>;
          }
        >
      | null;
  } | null;
}

interface CogneeClient {
  warm(): Promise<void>;
  remember(
    input:
      | { type: "text"; text: string }
      | Array<{ type: "text"; text: string }>,
    dataset: string,
    options?: { sessionId?: string; selfImprovement?: boolean },
  ): Promise<Record<string, unknown>>;
  rememberEntry(
    entry: {
      type: "qa";
      question: string;
      answer: string;
      context?: string;
      usedGraphElementIds?: { node_ids: string[]; edge_ids: string[] };
    },
    dataset: string,
    sessionId: string,
  ): Promise<Record<string, unknown>>;
  recall(
    query: string,
    options?: {
      sessionId?: string;
      datasets?: string[];
      scope?: "auto" | "all";
      autoRoute?: boolean;
      topK?: number;
    },
  ): Promise<CogneeRecallResult>;
  improve(options: {
    datasetName: string;
    sessionIds?: string[];
    feedbackAlpha?: number;
  }): Promise<{
    stagesRun: string[];
    feedbackEntriesApplied: number;
    sessionsPersisted: number;
    edgesSynced: number;
  }>;
  forget(target: {
    kind: "item";
    dataId: string;
    dataset: { name: string };
  }): Promise<{
    deleteResult: {
      deleted_graph_nodes: number;
      deleted_vector_points: number;
      deleted_data: number;
    };
  }>;
  datasets: {
    list(): Promise<Array<{ id: string; name: string }>>;
    listData(datasetId: string): Promise<CogneeDataRecord[]>;
  };
  sessions: {
    get(
      sessionId: string,
      options?: { lastN?: number },
    ): Promise<Array<{ id: string; question: string; answer: string }>>;
    addFeedback(
      sessionId: string,
      qaId: string,
      text?: string,
      score?: number,
    ): Promise<boolean>;
  };
}

const now = () => new Date().toISOString();

function activity(
  operation: ActivityEvent["operation"],
  title: string,
  detail: string,
): ActivityEvent {
  return { id: randomUUID(), operation, title, detail, createdAt: now() };
}

function cloneSeedNodes(): MemoryNode[] {
  return seedNodes.map((node) => ({ ...node }));
}

function cloneSeedEdges(): MemoryEdge[] {
  return seedEdges.map((edge) => ({ ...edge }));
}

function normaliseText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(normaliseText).filter(Boolean).join("\n");
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["answer", "text", "content", "summary", "result"]) {
      if (key in record) {
        const candidate = normaliseText(record[key]);
        if (candidate) return candidate;
      }
    }
    return JSON.stringify(value);
  }
  return "";
}

function answerFromCognee(result: CogneeRecallResult): string {
  const output = result.searchResponse?.result;
  if (output) {
    const text = normaliseText(output.data);
    if (text) return text;
  }
  const itemText = result.items
    .map((item) => normaliseText(item.content))
    .filter(Boolean)
    .join("\n");
  return itemText || "No connected memory was found for that question yet.";
}

function extractRecordIds(value: unknown): string[] {
  const ids = new Set<string>();
  const visit = (current: unknown) => {
    if (Array.isArray(current)) {
      current.forEach(visit);
      return;
    }
    if (!current || typeof current !== "object") return;
    const record = current as Record<string, unknown>;
    if (
      typeof record.id === "string" &&
      ("content_hash" in record || "raw_data_location" in record)
    ) {
      ids.add(record.id);
    }
    Object.values(record).forEach(visit);
  };
  visit(value);
  return [...ids];
}

function deriveProofPath(nodes: MemoryNode[]): {
  sources: RecallResponse["sources"];
  ids: string[];
} {
  const preferred = [
    "evidence-security",
    "decision-sso-gate",
    "assumption-aurora",
    "outcome-auth-delay",
    "commitment-pilot",
  ];
  const live = preferred
    .map((id) => nodes.find((node) => node.id === id))
    .filter((node): node is MemoryNode => Boolean(node));
  return {
    ids: live.map((node) => node.id),
    sources: live.slice(0, 4).map((node) => ({
      nodeId: node.id,
      label: node.source,
      excerpt: node.summary,
    })),
  };
}

export class MemoryService {
  private readonly mode: "cognee" | "demo";
  private cognee: CogneeClient | null = null;
  private warming: Promise<void> | null = null;
  private nodes: MemoryNode[] = [];
  private edges: MemoryEdge[] = [];
  private events: ActivityEvent[] = [];
  private seeded = false;
  private ready = false;
  private recallToQa = new Map<string, string>();

  constructor() {
    const explicitlyCognee = process.env.WHYLINE_MEMORY_MODE === "cognee";
    this.mode = explicitlyCognee ? "cognee" : "demo";
    if (this.mode === "demo") {
      this.seedLocalState();
      this.ready = true;
    }
  }

  snapshot(): WorkspaceSnapshot {
    return {
      dataset: DATASET_NAME,
      sessionId: SESSION_ID,
      mode: this.mode,
      ready: this.ready,
      seeded: this.seeded,
      nodes: this.nodes.map((node) => ({ ...node })),
      edges: this.edges.map((edge) => ({ ...edge })),
      activity: this.events.map((event) => ({ ...event })),
    };
  }

  async seed(): Promise<WorkspaceSnapshot> {
    if (this.seeded) return this.snapshot();
    this.seedLocalState();

    if (this.mode === "cognee") {
      const client = await this.getCognee();
      const before = await this.listData(client);
      const result = await client.remember(
        this.nodes.map((node) => ({
          type: "text" as const,
          text: toMemoryEnvelope(node, this.edges),
        })),
        DATASET_NAME,
        { selfImprovement: true },
      );

      const returnedIds = extractRecordIds(result);
      const after = await this.listData(client);
      const beforeIds = new Set(before.map((record) => record.id));
      const created = after.filter((record) => !beforeIds.has(record.id));
      const candidateIds =
        returnedIds.length === this.nodes.length
          ? returnedIds
          : created.map((record) => record.id);
      this.nodes.forEach((node, index) => {
        node.dataId = candidateIds[index] ?? after[index]?.id;
      });
    }

    this.ready = true;
    this.events.unshift(
      activity(
        "remember",
        "Decision memory initialized",
        `${this.nodes.length} source memories were structured into ${DATASET_NAME}.`,
      ),
    );
    return this.snapshot();
  }

  async recall(query: string): Promise<RecallResponse> {
    if (!this.seeded) await this.seed();
    const started = performance.now();
    const recallId = randomUUID();
    const proof = deriveProofPath(this.nodes);
    let answer = this.demoAnswer();
    let route: RecallResponse["route"] = "hybrid";
    let confidence = 89;
    let qaId: string | undefined;

    if (this.mode === "cognee") {
      const client = await this.getCognee();
      const result = await client.recall(query, {
        sessionId: SESSION_ID,
        datasets: [DATASET_NAME],
        scope: "auto",
        autoRoute: true,
        topK: 8,
      });
      answer = answerFromCognee(result);
      const sources = new Set(result.items.map((item) => item.source));
      route =
        sources.has("session") && sources.has("graph")
          ? "hybrid"
          : sources.has("session")
            ? "session"
            : "graph";
      const scores = result.items.map((item) => item.score).filter(Number.isFinite);
      confidence =
        scores.length > 0
          ? Math.round(
              (scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100,
            )
          : 82;

      await client.rememberEntry(
        {
          type: "qa",
          question: query,
          answer,
          context: proof.sources.map((source) => source.excerpt).join("\n"),
          usedGraphElementIds: {
            node_ids: proof.ids,
            edge_ids: this.edges
              .filter(
                (edge) =>
                  proof.ids.includes(edge.source) && proof.ids.includes(edge.target),
              )
              .map((edge) => edge.id),
          },
        },
        DATASET_NAME,
        SESSION_ID,
      );
      const entries = await client.sessions.get(SESSION_ID, { lastN: 1 });
      qaId = entries.at(-1)?.id;
      if (qaId) this.recallToQa.set(recallId, qaId);
    } else {
      qaId = `demo-qa-${recallId}`;
      this.recallToQa.set(recallId, qaId);
    }

    const response: RecallResponse = {
      id: recallId,
      query,
      answer,
      route,
      confidence: Math.max(1, Math.min(99, confidence)),
      latencyMs: Math.max(42, Math.round(performance.now() - started)),
      sources: proof.sources,
      affectedNodeIds: proof.ids,
      qaId,
    };

    this.events.unshift(
      activity(
        "recall",
        "Reasoning path recalled",
        `${route} memory connected ${proof.ids.length} relevant nodes.`,
      ),
    );
    return response;
  }

  async remember(input: RememberRequest): Promise<WorkspaceSnapshot> {
    if (!this.seeded) await this.seed();
    const id = `memory-${randomUUID().slice(0, 8)}`;
    const kind: MemoryKind = input.kind ?? "evidence";
    const node: MemoryNode = {
      id,
      title: input.title,
      summary: input.content,
      kind,
      status: "active",
      confidence: input.durable ? 86 : 72,
      occurredAt: now(),
      source: input.source || "Live team update",
      x: 720,
      y: 420,
    };

    const isBridge =
      /saml|bridge|does not depend|supersedes|exception/i.test(
        `${input.title} ${input.content}`,
      );
    const newEdges: MemoryEdge[] = isBridge
      ? [
          {
            id: `edge-${id}-contradicts`,
            source: id,
            target: "assumption-aurora",
            relation: "contradicts",
            active: true,
          },
          {
            id: `edge-${id}-supports`,
            source: id,
            target: "commitment-pilot",
            relation: "supports",
            active: true,
          },
        ]
      : [
          {
            id: `edge-${id}-supports`,
            source: id,
            target: "decision-sso-gate",
            relation: "supports",
            active: true,
          },
        ];

    if (this.mode === "cognee") {
      const client = await this.getCognee();
      if (input.durable) {
        const before = await this.listData(client);
        const result = await client.remember(
          { type: "text", text: toMemoryEnvelope(node, newEdges) },
          DATASET_NAME,
          { selfImprovement: true },
        );
        const returned = extractRecordIds(result);
        const after = await this.listData(client);
        const beforeIds = new Set(before.map((record) => record.id));
        node.dataId =
          returned[0] ?? after.find((record) => !beforeIds.has(record.id))?.id;
      } else {
        await client.remember(
          { type: "text", text: toMemoryEnvelope(node, newEdges) },
          DATASET_NAME,
          { sessionId: SESSION_ID, selfImprovement: false },
        );
      }
    }

    this.nodes.push(node);
    this.edges.push(...newEdges);
    if (isBridge) {
      const assumption = this.nodes.find((item) => item.id === "assumption-aurora");
      const pilot = this.nodes.find((item) => item.id === "commitment-pilot");
      if (assumption) assumption.status = "superseded";
      if (pilot) pilot.status = "active";
    }
    this.events.unshift(
      activity(
        "remember",
        input.durable ? "Durable evidence remembered" : "Session update captured",
        `${input.title} created ${newEdges.length} graph relationships.`,
      ),
    );
    return this.snapshot();
  }

  async improve(input: ImproveRequest): Promise<WorkspaceSnapshot> {
    if (!this.seeded) await this.seed();
    let applied = 1;
    let stages = 4;

    if (this.mode === "cognee") {
      const client = await this.getCognee();
      const qaId = input.recallId
        ? this.recallToQa.get(input.recallId)
        : undefined;
      if (qaId) {
        await client.sessions.addFeedback(
          SESSION_ID,
          qaId,
          input.note || (input.helpful ? "Reasoning path validated" : "Needs correction"),
          input.helpful ? 5 : 1,
        );
      }
      const result = await client.improve({
        datasetName: DATASET_NAME,
        sessionIds: [SESSION_ID],
        feedbackAlpha: 0.35,
      });
      applied = result.feedbackEntriesApplied;
      stages = result.stagesRun.length;
    }

    const increment = input.helpful ? 3 : -6;
    this.nodes = this.nodes.map((node) => ({
      ...node,
      confidence: Math.max(10, Math.min(99, node.confidence + increment)),
    }));
    this.events.unshift(
      activity(
        "improve",
        input.helpful ? "Memory strengthened" : "Memory corrected",
        `${stages} improvement stages ran; ${applied} feedback signal${applied === 1 ? "" : "s"} applied.`,
      ),
    );
    return this.snapshot();
  }

  async forget(input: ForgetRequest): Promise<WorkspaceSnapshot> {
    if (!this.seeded) await this.seed();
    const target = this.nodes.find((node) => node.id === input.nodeId);
    if (!target) throw new Error("Memory node not found.");

    let graphNodes = 1;
    let vectors = 1;
    if (this.mode === "cognee") {
      if (!target.dataId) {
        throw new Error(
          "This memory is session-only. Improve it into durable memory before item-level forgetting.",
        );
      }
      const client = await this.getCognee();
      const result = await client.forget({
        kind: "item",
        dataId: target.dataId,
        dataset: { name: DATASET_NAME },
      });
      graphNodes = result.deleteResult.deleted_graph_nodes;
      vectors = result.deleteResult.deleted_vector_points;
    }

    this.nodes = this.nodes.filter((node) => node.id !== input.nodeId);
    this.edges = this.edges.filter(
      (edge) => edge.source !== input.nodeId && edge.target !== input.nodeId,
    );

    const bridgeStillExists = this.nodes.some((node) =>
      /saml bridge/i.test(`${node.title} ${node.summary}`),
    );
    if (!bridgeStillExists) {
      const assumption = this.nodes.find((node) => node.id === "assumption-aurora");
      const pilot = this.nodes.find((node) => node.id === "commitment-pilot");
      if (assumption) assumption.status = "at-risk";
      if (pilot) pilot.status = "at-risk";
    }
    this.events.unshift(
      activity(
        "forget",
        "Source memory forgotten",
        `${target.title}: ${graphNodes} graph nodes and ${vectors} vector points removed.`,
      ),
    );
    return this.snapshot();
  }

  async reset(): Promise<WorkspaceSnapshot> {
    this.nodes = [];
    this.edges = [];
    this.events = [];
    this.seeded = false;
    this.recallToQa.clear();
    if (this.mode === "demo") this.seedLocalState();
    return this.snapshot();
  }

  private seedLocalState() {
    this.nodes = cloneSeedNodes();
    this.edges = cloneSeedEdges();
    this.seeded = true;
  }

  private demoAnswer(): string {
    const bridge = this.nodes.find((node) =>
      /saml bridge/i.test(`${node.title} ${node.summary}`),
    );
    if (bridge) {
      return "Enterprise signups are gated behind SSO because Acme requires centralized identity. The Aurora delay originally put the July 8 pilot at risk, but the newly approved SAML bridge removes that dependency for Acme and can be ready by July 6. The pilot is now viable, although the exception is workspace-specific.";
    }
    const hasDelay = this.nodes.some((node) => node.id === "outcome-auth-delay");
    const hasSecurity = this.nodes.some((node) => node.id === "evidence-security");
    if (!hasSecurity) {
      return "Enterprise access is currently gated behind SSO, and the Aurora rollout delay blocks the July 8 pilot. The original security source has been forgotten, so the rationale for keeping the gate is now weak and should be revalidated.";
    }
    if (!hasDelay) {
      return "Enterprise access is gated behind SSO to meet Acme's security baseline. The pilot still depends on the Aurora migration, but no active memory currently proves that rollout is late.";
    }
    return "Enterprise signups are blocked because the team gated access behind SSO for Acme's security baseline. SSO depends on the Aurora auth migration, which slipped from July 3 to July 11—three days after the promised July 8 pilot. That broken assumption is the immediate blocker.";
  }

  private async getCognee(): Promise<CogneeClient> {
    if (this.cognee) return this.cognee;
    if (!this.warming) {
      this.warming = (async () => {
        if (!process.env.OPENAI_TOKEN) {
          throw new Error(
            "OPENAI_TOKEN is required when WHYLINE_MEMORY_MODE=cognee.",
          );
        }
        const sdk = await import("@cognee/cognee-ts");
        sdk.init();
        const client = new sdk.Cognee({
          llmModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
          llmApiKey: process.env.OPENAI_TOKEN,
          embeddingProvider: process.env.EMBEDDING_PROVIDER || "openai",
          embeddingModel:
            process.env.EMBEDDING_MODEL || "text-embedding-3-small",
          systemRootDirectory: ".whyline/cognee",
          dataRootDirectory: ".whyline/cognee/data",
          cacheRootDirectory: ".whyline/cognee/cache",
        }) as unknown as CogneeClient;
        await client.warm();
        this.cognee = client;
        this.ready = true;
      })();
    }
    await this.warming;
    if (!this.cognee) throw new Error("Cognee failed to initialize.");
    return this.cognee;
  }

  private async listData(client: CogneeClient): Promise<CogneeDataRecord[]> {
    const datasets = await client.datasets.list();
    const dataset = datasets.find((item) => item.name === DATASET_NAME);
    return dataset ? client.datasets.listData(dataset.id) : [];
  }
}

