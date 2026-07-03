import { useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type NodeMouseHandler,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { MemoryEdge, MemoryNode } from "../../shared/contracts";
import { DecisionNode, type DecisionFlowNode } from "./DecisionNode";

interface MemoryGraphProps {
  nodes: MemoryNode[];
  edges: MemoryEdge[];
  highlightedIds: string[];
  selectedId?: string;
  onSelect: (node: MemoryNode) => void;
}

const nodeTypes = { decision: DecisionNode };

export function MemoryGraph({
  nodes,
  edges,
  highlightedIds,
  selectedId,
  onSelect,
}: MemoryGraphProps) {
  const flowNodes = useMemo<DecisionFlowNode[]>(() => {
    const hasHighlight = highlightedIds.length > 0;
    return nodes.map((node) => ({
      id: node.id,
      type: "decision",
      position: { x: node.x, y: node.y },
      selected: selectedId === node.id,
      data: {
        ...node,
        highlighted: highlightedIds.includes(node.id),
        muted: hasHighlight && !highlightedIds.includes(node.id),
      },
    }));
  }, [highlightedIds, nodes, selectedId]);

  const flowEdges = useMemo<Edge[]>(
    () =>
      edges.map((edge) => {
        const highlighted =
          highlightedIds.includes(edge.source) &&
          highlightedIds.includes(edge.target);
        const contradiction = edge.relation === "contradicts";
        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          label: edge.relation,
          animated: highlighted,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: contradiction ? "#d9604c" : highlighted ? "#1c6b56" : "#a7a39a",
          },
          className: [
            "memory-edge",
            contradiction ? "memory-edge--contradiction" : "",
            highlighted ? "is-highlighted" : "",
          ].join(" "),
          style: {
            stroke: contradiction
              ? "#d9604c"
              : highlighted
                ? "#1c6b56"
                : "#a7a39a",
            strokeWidth: highlighted ? 2.4 : 1.4,
            strokeDasharray: contradiction ? "6 5" : undefined,
          },
          labelStyle: {
            fontSize: 10,
            fontWeight: 650,
            fill: contradiction ? "#b74939" : "#77736b",
          },
          labelBgStyle: {
            fill: "#f4f1e9",
            fillOpacity: 0.95,
          },
          labelBgPadding: [5, 3] as [number, number],
          labelBgBorderRadius: 4,
        };
      }),
    [edges, highlightedIds],
  );

  const handleNodeClick: NodeMouseHandler<DecisionFlowNode> = (_event, node) => {
    const source = nodes.find((item) => item.id === node.id);
    if (source) onSelect(source);
  };

  return (
    <ReactFlow<DecisionFlowNode, Edge>
      nodes={flowNodes}
      edges={flowEdges}
      nodeTypes={nodeTypes}
      onNodeClick={handleNodeClick}
      fitView
      fitViewOptions={{ padding: 0.16, maxZoom: 1.15 }}
      minZoom={0.55}
      maxZoom={1.45}
      nodesDraggable={false}
      nodesConnectable={false}
      proOptions={{ hideAttribution: true }}
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={22}
        size={1}
        color="#d6d1c6"
      />
      <Controls showInteractive={false} position="bottom-left" />
    </ReactFlow>
  );
}
