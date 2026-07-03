import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import {
  AlertTriangle,
  Check,
  FileText,
  Flag,
  GitBranch,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { MemoryNode } from "../../shared/contracts";

export type DecisionNodeData = MemoryNode &
  Record<string, unknown> & {
    highlighted: boolean;
    muted: boolean;
  };

export type DecisionFlowNode = Node<DecisionNodeData, "decision">;

const icons = {
  decision: GitBranch,
  evidence: FileText,
  assumption: Lightbulb,
  commitment: Flag,
  outcome: ShieldCheck,
  source: Sparkles,
};

export function DecisionNode({ data, selected }: NodeProps<DecisionFlowNode>) {
  const Icon = icons[data.kind];
  const isRisk = data.status === "at-risk";
  const isSuperseded = data.status === "superseded";

  return (
    <div
      className={[
        "decision-node",
        `decision-node--${data.kind}`,
        data.highlighted ? "is-highlighted" : "",
        data.muted ? "is-muted" : "",
        selected ? "is-selected" : "",
      ].join(" ")}
    >
      <Handle type="target" position={Position.Left} className="node-handle" />
      <div className="decision-node__topline">
        <span className="decision-node__kind">
          <Icon size={12} strokeWidth={2} />
          {data.kind}
        </span>
        <span
          className={[
            "decision-node__status",
            isRisk ? "is-risk" : "",
            isSuperseded ? "is-superseded" : "",
          ].join(" ")}
        >
          {isRisk ? (
            <AlertTriangle size={11} />
          ) : isSuperseded ? (
            <Sparkles size={11} />
          ) : (
            <Check size={11} />
          )}
          {data.status}
        </span>
      </div>
      <strong>{data.title}</strong>
      <p>{data.summary}</p>
      <div className="decision-node__footer">
        <span>{data.source}</span>
        <span>{data.confidence}%</span>
      </div>
      <Handle type="source" position={Position.Right} className="node-handle" />
    </div>
  );
}
