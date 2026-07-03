import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Check,
  ChevronRight,
  CircleDot,
  Clock3,
  Database,
  FilePlus2,
  GitFork,
  History,
  Layers3,
  LoaderCircle,
  MessageSquareText,
  Network,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import type {
  ActivityEvent,
  MemoryNode,
  RecallResponse,
  RememberRequest,
  WorkspaceSnapshot,
} from "../shared/contracts";
import { api } from "./api";
import { MemoryGraph } from "./components/MemoryGraph";
import { Modal } from "./components/Modal";

const SAMPLE_QUERY = "Why are enterprise signups blocked, and what is at risk?";

const SAMPLE_UPDATE: RememberRequest = {
  title: "Temporary SAML bridge approved",
  content:
    "On July 3, security approved a temporary hosted SAML bridge for the Acme pilot. It does not depend on the Aurora migration and can be enabled by July 6. This supersedes the assumption that SSO must wait for Aurora, but only for Acme's isolated pilot workspace.",
  source: "Security exception · EX-19",
  kind: "evidence",
  durable: false,
};

const operationIcons = {
  remember: FilePlus2,
  recall: Search,
  improve: Sparkles,
  forget: Trash2,
};

const operationDescriptions = {
  remember: "Ingest sources & session context",
  recall: "Route across graph + vectors",
  improve: "Apply feedback & enrich memory",
  forget: "Prune data and derived memory",
};

function timeAgo(value: string): string {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [query, setQuery] = useState(SAMPLE_QUERY);
  const [recall, setRecall] = useState<RecallResponse | null>(null);
  const [selected, setSelected] = useState<MemoryNode | null>(null);
  const [rememberDraft, setRememberDraft] =
    useState<RememberRequest>(SAMPLE_UPDATE);
  const [rememberOpen, setRememberOpen] = useState(false);
  const [forgetOpen, setForgetOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const run = useCallback(
    async <T,>(label: string, task: () => Promise<T>): Promise<T | null> => {
      setBusy(label);
      setError(null);
      try {
        return await task();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
        return null;
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  useEffect(() => {
    void (async () => {
      const snapshot = await run("workspace", api.workspace);
      if (!snapshot) return;
      if (!snapshot.seeded) {
        const seeded = await run("seed", api.seed);
        if (seeded) setWorkspace(seeded);
      } else {
        setWorkspace(snapshot);
      }
    })();
  }, [run]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const highlightedIds = recall?.affectedNodeIds ?? [];
  const atRiskCount =
    workspace?.nodes.filter((node) => node.status === "at-risk").length ?? 0;
  const sourceCount =
    new Set(workspace?.nodes.map((node) => node.source)).size || 0;
  const operationCounts = useMemo(
    () =>
      (workspace?.activity ?? []).reduce<Record<ActivityEvent["operation"], number>>(
        (counts, item) => {
          counts[item.operation] += 1;
          return counts;
        },
        { remember: 0, recall: 0, improve: 0, forget: 0 },
      ),
    [workspace?.activity],
  );

  async function handleRecall() {
    if (!query.trim()) return;
    const result = await run("recall", () => api.recall({ query }));
    if (!result) return;
    setRecall(result);
    const fresh = await api.workspace();
    setWorkspace(fresh);
  }

  async function handleRemember() {
    const snapshot = await run("remember", () => api.remember(rememberDraft));
    if (!snapshot) return;
    setWorkspace(snapshot);
    setRememberOpen(false);
    setRecall(null);
    setToast(
      rememberDraft.durable
        ? "Evidence added to durable graph memory"
        : "Update captured in session memory",
    );
  }

  async function handleImprove(helpful: boolean) {
    const snapshot = await run("improve", () =>
      api.improve({
        recallId: recall?.id,
        helpful,
        note: helpful
          ? "The dependency chain and conclusion are correct."
          : "The conclusion needs a human correction.",
      }),
    );
    if (!snapshot) return;
    setWorkspace(snapshot);
    setToast(
      helpful
        ? "Feedback applied and session memory promoted"
        : "Correction signal applied to memory weights",
    );
  }

  async function handleForget() {
    if (!selected) return;
    const snapshot = await run("forget", () =>
      api.forget({ nodeId: selected.id }),
    );
    if (!snapshot) return;
    setWorkspace(snapshot);
    setSelected(null);
    setForgetOpen(false);
    setRecall(null);
    setToast("Source and its derived memory were pruned");
  }

  async function handleReset() {
    const snapshot = await run("reset", api.reset);
    if (!snapshot) return;
    setWorkspace(snapshot);
    setRecall(null);
    setSelected(null);
    setToast("Demo memory restored");
  }

  const forgetEdges =
    workspace?.edges.filter(
      (edge) => edge.source === selected?.id || edge.target === selected?.id,
    ) ?? [];

  if (!workspace) {
    return (
      <main className="boot-screen">
        <div className="brand-mark brand-mark--large">
          <GitFork size={26} />
        </div>
        <span className="eyebrow">Building graph memory</span>
        <h1>Following the whyline…</h1>
        <LoaderCircle className="spin" size={22} />
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <GitFork size={17} />
          </div>
          <div>
            <span className="brand-name">whyline</span>
            <span className="brand-tagline">memory with consequences</span>
          </div>
        </div>
        <div className="topbar__center">
          <span className="dataset-label">Decision space</span>
          <strong>Project Aurora</strong>
          <ChevronRight size={14} />
          <span>{workspace.dataset.replaceAll("_", " ")}</span>
        </div>
        <div className="topbar__actions">
          <span
            className={`engine-status ${workspace.mode === "cognee" ? "is-live" : ""}`}
          >
            <CircleDot size={12} />
            {workspace.mode === "cognee" ? "Cognee live" : "Cognee demo"}
          </span>
          <button className="icon-button" onClick={handleReset} aria-label="Reset demo">
            <RotateCcw size={16} />
          </button>
          <button className="primary-button" onClick={() => setRememberOpen(true)}>
            <FilePlus2 size={15} />
            Remember
          </button>
        </div>
      </header>

      <aside className="sidebar">
        <nav aria-label="Workspace">
          <span className="sidebar-label">Workspace</span>
          <button className="nav-item is-active">
            <Network size={16} />
            Decision map
            <span className="nav-count">{workspace.nodes.length}</span>
          </button>
          <button className="nav-item">
            <BrainCircuit size={16} />
            Memory inbox
            <span className="nav-count">3</span>
          </button>
          <button className="nav-item">
            <AlertTriangle size={16} />
            Drift signals
            <span className="nav-count nav-count--risk">{atRiskCount}</span>
          </button>
          <button className="nav-item">
            <History size={16} />
            Activity
          </button>
        </nav>

        <section className="lifecycle-card">
          <div className="lifecycle-card__heading">
            <span className="sidebar-label">Memory lifecycle</span>
            <span className="powered-chip">
              <Zap size={10} />
              Cognee
            </span>
          </div>
          {(Object.keys(operationIcons) as ActivityEvent["operation"][]).map(
            (operation, index) => {
              const Icon = operationIcons[operation];
              return (
                <div className="lifecycle-step" key={operation}>
                  <div className="lifecycle-step__track">
                    <span>
                      <Icon size={13} />
                    </span>
                    {index < 3 && <i />}
                  </div>
                  <div>
                    <strong>{operation}()</strong>
                    <p>{operationDescriptions[operation]}</p>
                  </div>
                  <em>{operationCounts[operation]}</em>
                </div>
              );
            },
          )}
        </section>

        <div className="privacy-note">
          <ShieldCheck size={16} />
          <div>
            <strong>Source-safe memory</strong>
            <span>Every claim keeps its origin and deletion scope.</span>
          </div>
        </div>
      </aside>

      <main className="workspace">
        <section className="workspace-heading">
          <div>
            <span className="eyebrow">Living decision graph</span>
            <h1>What depends on what?</h1>
            <p>Trace the evidence, assumptions, and outcomes behind every decision.</p>
          </div>
          <div className="workspace-stats">
            <div>
              <span>Sources</span>
              <strong>{sourceCount}</strong>
            </div>
            <div>
              <span>Connections</span>
              <strong>{workspace.edges.length}</strong>
            </div>
            <div className={atRiskCount ? "is-risk" : ""}>
              <span>At risk</span>
              <strong>{atRiskCount}</strong>
            </div>
          </div>
        </section>

        <section className="graph-card">
          <div className="graph-toolbar">
            <div className="graph-legend">
              <span>
                <i className="legend-dot legend-dot--decision" />
                decision
              </span>
              <span>
                <i className="legend-dot legend-dot--evidence" />
                evidence
              </span>
              <span>
                <i className="legend-dot legend-dot--assumption" />
                assumption
              </span>
              <span>
                <i className="legend-line" />
                contradicts
              </span>
            </div>
            {recall && (
              <button className="clear-path" onClick={() => setRecall(null)}>
                <X size={13} />
                Clear proof path
              </button>
            )}
          </div>
          <div className="graph-canvas">
            <MemoryGraph
              nodes={workspace.nodes}
              edges={workspace.edges}
              highlightedIds={highlightedIds}
              selectedId={selected?.id}
              onSelect={setSelected}
            />
          </div>
          <div className="graph-caption">
            <span>
              <Layers3 size={13} />
              Cognee hybrid graph + vector memory
            </span>
            <span>Select any node to inspect its provenance</span>
          </div>
        </section>

        <section className="activity-strip">
          <div className="activity-strip__heading">
            <Activity size={15} />
            <strong>Memory activity</strong>
            <span>Every mutation is visible</span>
          </div>
          <div className="activity-events">
            {workspace.activity.length === 0 ? (
              <p className="empty-activity">Your lifecycle events will appear here.</p>
            ) : (
              workspace.activity.slice(0, 4).map((item) => {
                const Icon = operationIcons[item.operation];
                return (
                  <div className="activity-event" key={item.id}>
                    <span className={`activity-event__icon is-${item.operation}`}>
                      <Icon size={13} />
                    </span>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.detail}</p>
                    </div>
                    <time>{timeAgo(item.createdAt)}</time>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </main>

      <aside className="recall-panel">
        <div className="recall-panel__heading">
          <div>
            <span className="eyebrow">Ask the memory</span>
            <h2>Recall</h2>
          </div>
          <span className="auto-route">
            <Sparkles size={12} />
            auto-route
          </span>
        </div>

        <div className="recall-input">
          <MessageSquareText size={17} />
          <textarea
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            rows={3}
            aria-label="Ask Whyline"
          />
          <button
            onClick={handleRecall}
            disabled={busy === "recall" || !query.trim()}
            aria-label="Recall answer"
          >
            {busy === "recall" ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <ArrowRight size={17} />
            )}
          </button>
        </div>
        <div className="suggested-queries">
          <button onClick={() => setQuery(SAMPLE_QUERY)}>why is launch blocked?</button>
          <button
            onClick={() =>
              setQuery("Which assumption changed after the latest incident?")
            }
          >
            what changed?
          </button>
        </div>

        {!recall ? (
          <div className="recall-empty">
            <div className="recall-empty__visual">
              <span>
                <Search size={17} />
              </span>
              <i />
              <span>
                <Network size={17} />
              </span>
              <i />
              <span>
                <BrainCircuit size={17} />
              </span>
            </div>
            <strong>Ask for the reason, not just the fact.</strong>
            <p>
              Whyline will highlight the exact decision path that shaped its answer.
            </p>
          </div>
        ) : (
          <div className="recall-result">
            <div className="recall-result__meta">
              <span className="route-chip">
                <GitFork size={12} />
                {recall.route} route
              </span>
              <span>
                <Clock3 size={11} />
                {recall.latencyMs}ms
              </span>
              <span>{recall.confidence}% grounded</span>
            </div>
            <div className="answer-card">
              <span className="answer-card__label">Synthesized answer</span>
              <p>{recall.answer}</p>
            </div>
            <div className="proof-heading">
              <div>
                <strong>Proof path</strong>
                <span>{recall.sources.length} connected sources</span>
              </div>
              <Network size={15} />
            </div>
            <div className="proof-list">
              {recall.sources.map((source, index) => (
                <button
                  key={source.nodeId}
                  onClick={() => {
                    const node = workspace.nodes.find(
                      (item) => item.id === source.nodeId,
                    );
                    if (node) setSelected(node);
                  }}
                >
                  <span className="proof-list__index">{index + 1}</span>
                  <div>
                    <strong>{source.label}</strong>
                    <p>{source.excerpt}</p>
                  </div>
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
            <div className="feedback-card">
              <div>
                <Sparkles size={15} />
                <span>
                  <strong>Improve this memory</strong>
                  <small>Feedback reweights the graph, without retraining.</small>
                </span>
              </div>
              <span className="feedback-actions">
                <button
                  onClick={() => handleImprove(false)}
                  disabled={busy === "improve"}
                  aria-label="Answer needs correction"
                >
                  <ThumbsDown size={14} />
                </button>
                <button
                  onClick={() => handleImprove(true)}
                  disabled={busy === "improve"}
                  aria-label="Answer is helpful"
                >
                  <ThumbsUp size={14} />
                </button>
              </span>
            </div>
          </div>
        )}
      </aside>

      {selected && (
        <aside className="detail-drawer">
          <div className="detail-drawer__header">
            <span className={`node-type node-type--${selected.kind}`}>
              {selected.kind}
            </span>
            <button
              className="icon-button"
              onClick={() => setSelected(null)}
              aria-label="Close detail"
            >
              <X size={17} />
            </button>
          </div>
          <h2>{selected.title}</h2>
          <p>{selected.summary}</p>
          <dl>
            <div>
              <dt>Status</dt>
              <dd className={`status-text status-text--${selected.status}`}>
                {selected.status}
              </dd>
            </div>
            <div>
              <dt>Confidence</dt>
              <dd>{selected.confidence}%</dd>
            </div>
            <div>
              <dt>Occurred</dt>
              <dd>{formatDate(selected.occurredAt)}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{selected.source}</dd>
            </div>
          </dl>
          <div className="drawer-provenance">
            <Database size={15} />
            <div>
              <strong>Cognee provenance</strong>
              <span>
                {selected.dataId
                  ? `Data ID · ${selected.dataId.slice(0, 8)}…`
                  : workspace.mode === "demo"
                    ? "Simulated data ID in demo mode"
                    : "Session memory · not durable yet"}
              </span>
            </div>
          </div>
          <button className="danger-button" onClick={() => setForgetOpen(true)}>
            <Trash2 size={15} />
            Forget this source
          </button>
        </aside>
      )}

      <Modal
        open={rememberOpen}
        eyebrow="remember()"
        title="Give the graph new context"
        onClose={() => setRememberOpen(false)}
      >
        <div className="memory-form">
          <label>
            <span>Memory title</span>
            <input
              value={rememberDraft.title}
              onChange={(event) =>
                setRememberDraft((draft) => ({
                  ...draft,
                  title: event.target.value,
                }))
              }
            />
          </label>
          <label>
            <span>What changed?</span>
            <textarea
              rows={7}
              value={rememberDraft.content}
              onChange={(event) =>
                setRememberDraft((draft) => ({
                  ...draft,
                  content: event.target.value,
                }))
              }
            />
          </label>
          <div className="form-row">
            <label>
              <span>Source</span>
              <input
                value={rememberDraft.source}
                onChange={(event) =>
                  setRememberDraft((draft) => ({
                    ...draft,
                    source: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              <span>Type</span>
              <select
                value={rememberDraft.kind}
                onChange={(event) =>
                  setRememberDraft((draft) => ({
                    ...draft,
                    kind: event.target.value as RememberRequest["kind"],
                  }))
                }
              >
                <option value="evidence">Evidence</option>
                <option value="decision">Decision</option>
                <option value="assumption">Assumption</option>
                <option value="commitment">Commitment</option>
                <option value="outcome">Outcome</option>
              </select>
            </label>
          </div>
          <button
            className={`memory-scope ${rememberDraft.durable ? "is-durable" : ""}`}
            onClick={() =>
              setRememberDraft((draft) => ({
                ...draft,
                durable: !draft.durable,
              }))
            }
          >
            <span>
              {rememberDraft.durable ? (
                <Database size={16} />
              ) : (
                <Clock3 size={16} />
              )}
            </span>
            <div>
              <strong>
                {rememberDraft.durable ? "Durable graph memory" : "Fast session memory"}
              </strong>
              <p>
                {rememberDraft.durable
                  ? "Ingest, cognify, and enrich immediately."
                  : "Capture now, then promote with improve()."}
              </p>
            </div>
            <i>{rememberDraft.durable ? "permanent" : "session"}</i>
          </button>
          <div className="modal-actions">
            <button className="secondary-button" onClick={() => setRememberOpen(false)}>
              Cancel
            </button>
            <button
              className="primary-button"
              onClick={handleRemember}
              disabled={busy === "remember"}
            >
              {busy === "remember" ? (
                <LoaderCircle className="spin" size={15} />
              ) : (
                <FilePlus2 size={15} />
              )}
              Remember update
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={forgetOpen}
        eyebrow="forget()"
        title="Preview the memory blast radius"
        onClose={() => setForgetOpen(false)}
      >
        {selected && (
          <div className="forget-preview">
            <div className="forget-warning">
              <AlertTriangle size={19} />
              <div>
                <strong>This changes what future answers can know.</strong>
                <p>
                  Whyline will remove the source and Cognee will prune graph and
                  vector memory derived only from it.
                </p>
              </div>
            </div>
            <div className="forget-target">
              <span className={`node-type node-type--${selected.kind}`}>
                {selected.kind}
              </span>
              <strong>{selected.title}</strong>
              <p>{selected.source}</p>
            </div>
            <div className="blast-stats">
              <div>
                <strong>1</strong>
                <span>source item</span>
              </div>
              <div>
                <strong>{forgetEdges.length}</strong>
                <span>relationships</span>
              </div>
              <div>
                <strong>
                  {
                    forgetEdges.filter((edge) => edge.relation === "contradicts")
                      .length
                  }
                </strong>
                <span>drift signals</span>
              </div>
            </div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setForgetOpen(false)}>
                Keep memory
              </button>
              <button
                className="danger-button is-solid"
                onClick={handleForget}
                disabled={busy === "forget"}
              >
                {busy === "forget" ? (
                  <LoaderCircle className="spin" size={15} />
                ) : (
                  <Trash2 size={15} />
                )}
                Forget source
              </button>
            </div>
          </div>
        )}
      </Modal>

      {error && (
        <div className="error-toast">
          <AlertTriangle size={16} />
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}
      {toast && (
        <div className="success-toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}

