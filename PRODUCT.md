# Whyline

**The AI that remembers why.**

Teams rarely lose the final decision. They lose the evidence, assumptions, tradeoffs,
and promises around it. Whyline turns those fragments into a living decision graph.
When new evidence contradicts an old assumption, it shows which downstream decisions
have become unsafe.

## The demo sentence

“Why are enterprise signups blocked?” starts as a simple answer. A new launch update
is remembered, the dependency chain changes, human feedback improves the memory, and
a compromised source is forgotten. The answer and its proof path visibly repair
themselves after every lifecycle operation.

## Cognee is the product, not a checkbox

- **remember** ingests durable artifacts and fast session notes.
- **recall** auto-routes temporal and relationship questions across session + graph memory.
- **improve** promotes validated session knowledge and applies feedback to the graph.
- **forget** removes a source item and its exclusively derived graph/vector memory.
- Session feedback and provenance make every answer inspectable.

## MVP

1. A decision graph with evidence, assumptions, commitments, and outcomes.
2. A recall panel that highlights the proof path behind an answer.
3. A drift alert created by remembering a contradictory update.
4. A “make memory smarter” action backed by session feedback + improve.
5. A forget preview showing the source and memories that will disappear.

## Stack

TypeScript, React, Vite, Express, React Flow, and the official
`@cognee/cognee-ts` SDK. Cognee runs in the Node process with its embedded graph,
vector, and metadata stores.
