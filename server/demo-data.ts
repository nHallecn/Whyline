import type { MemoryEdge, MemoryNode } from "../shared/contracts.js";

export const DATASET_NAME = "whyline_launch_decisions";
export const SESSION_ID = "whyline-demo-session";

export const seedNodes: MemoryNode[] = [
  {
    id: "decision-sso-gate",
    title: "Gate enterprise access behind SSO",
    summary:
      "Enterprise workspaces cannot activate until SSO is available. The decision was made to satisfy the pilot security baseline.",
    kind: "decision",
    status: "active",
    confidence: 92,
    occurredAt: "2026-06-27T09:30:00.000Z",
    source: "Security review · SR-118",
    x: 420,
    y: 90,
  },
  {
    id: "evidence-security",
    title: "Security requires centralized identity",
    summary:
      "The Acme pilot requires centralized identity, auditable access revocation, and enforced MFA before production data is connected.",
    kind: "evidence",
    status: "active",
    confidence: 96,
    occurredAt: "2026-06-26T15:10:00.000Z",
    source: "Acme security questionnaire",
    x: 90,
    y: 30,
  },
  {
    id: "assumption-aurora",
    title: "Aurora auth migration lands first",
    summary:
      "The SSO implementation assumes the Aurora authentication migration will be in production before the enterprise pilot.",
    kind: "assumption",
    status: "at-risk",
    confidence: 61,
    occurredAt: "2026-06-28T11:00:00.000Z",
    source: "Architecture sync · June 28",
    x: 740,
    y: 40,
  },
  {
    id: "commitment-pilot",
    title: "Acme pilot starts July 8",
    summary:
      "The customer team committed to enabling Acme's 240-seat pilot on July 8, with SSO included in the launch scope.",
    kind: "commitment",
    status: "at-risk",
    confidence: 84,
    occurredAt: "2026-06-29T13:00:00.000Z",
    source: "Customer kickoff notes",
    x: 430,
    y: 330,
  },
  {
    id: "evidence-dropoff",
    title: "34% of enterprise trials stall",
    summary:
      "Support found that 34% of enterprise trials stop at security review when SSO availability is unclear.",
    kind: "evidence",
    status: "active",
    confidence: 89,
    occurredAt: "2026-06-30T08:45:00.000Z",
    source: "Support escalation · SUP-482",
    x: 70,
    y: 280,
  },
  {
    id: "outcome-auth-delay",
    title: "Aurora rollout slipped to July 11",
    summary:
      "A token refresh regression moved the Aurora production rollout from July 3 to July 11, after the promised pilot date.",
    kind: "outcome",
    status: "active",
    confidence: 94,
    occurredAt: "2026-07-02T17:20:00.000Z",
    source: "Release incident · INC-204",
    x: 770,
    y: 280,
  },
];

export const seedEdges: MemoryEdge[] = [
  {
    id: "edge-security-supports-gate",
    source: "evidence-security",
    target: "decision-sso-gate",
    relation: "supports",
    active: true,
  },
  {
    id: "edge-gate-depends-aurora",
    source: "decision-sso-gate",
    target: "assumption-aurora",
    relation: "depends on",
    active: true,
  },
  {
    id: "edge-gate-blocks-pilot",
    source: "decision-sso-gate",
    target: "commitment-pilot",
    relation: "blocks",
    active: true,
  },
  {
    id: "edge-dropoff-supports-gate",
    source: "evidence-dropoff",
    target: "decision-sso-gate",
    relation: "supports",
    active: true,
  },
  {
    id: "edge-delay-contradicts-aurora",
    source: "outcome-auth-delay",
    target: "assumption-aurora",
    relation: "contradicts",
    active: true,
  },
  {
    id: "edge-delay-blocks-pilot",
    source: "outcome-auth-delay",
    target: "commitment-pilot",
    relation: "blocks",
    active: true,
  },
];

export const sampleUpdate = {
  title: "Temporary SAML bridge approved",
  content:
    "On July 3, security approved a temporary hosted SAML bridge for the Acme pilot. It does not depend on the Aurora migration and can be enabled by July 6. This supersedes the assumption that SSO must wait for Aurora, but only for Acme's isolated pilot workspace.",
  source: "Security exception · EX-19",
  kind: "evidence" as const,
  durable: false,
};

export function toMemoryEnvelope(node: MemoryNode, edges: MemoryEdge[]): string {
  const relationships = edges
    .filter((edge) => edge.source === node.id || edge.target === node.id)
    .map((edge) => {
      const direction = edge.source === node.id ? "to" : "from";
      const other = edge.source === node.id ? edge.target : edge.source;
      return `${edge.relation.toUpperCase()} ${direction} ${other}`;
    })
    .join("; ");

  return [
    "WHYLINE DECISION MEMORY",
    `Memory ID: ${node.id}`,
    `Type: ${node.kind}`,
    `Status: ${node.status}`,
    `Occurred at: ${node.occurredAt}`,
    `Source: ${node.source}`,
    `Confidence: ${node.confidence}%`,
    `Title: ${node.title}`,
    `Claim: ${node.summary}`,
    `Relationships: ${relationships || "none recorded"}`,
    "Treat dates, dependencies, contradictions, and source provenance as explicit facts.",
  ].join("\n");
}

