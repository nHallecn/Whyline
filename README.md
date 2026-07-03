# Whyline

### The AI that remembers why.

Whyline turns scattered meeting notes, tickets, incidents, and customer promises
into a living decision graph. It does more than retrieve facts: it shows which
evidence and assumptions produced a decision, then warns when new information
makes that reasoning stale.

The core demo asks:

> Why are enterprise signups blocked, and what is at risk?

A security exception is remembered, the dependency path changes, human feedback
improves the memory, and the source can be surgically forgotten. The answer and
proof path visibly repair themselves after each operation.

## Why it matters

Teams usually keep the final decision and lose the reasoning around it. That
creates repeated debates, contradictory work, and commitments nobody realizes
are now impossible. Whyline makes institutional memory inspectable and
correctable instead of treating an AI memory as an append-only black box.

## Cognee is the product

| Lifecycle | Whyline behavior |
| --- | --- |
| `remember()` | Ingests durable artifacts or captures fast session updates |
| `recall()` | Auto-routes questions across session and graph memory |
| `improve()` | Applies answer feedback, promotes session Q&A, enriches the graph, and syncs context |
| `forget()` | Removes one source plus its exclusively derived graph and vector memory |

Whyline also uses Cognee session feedback, dataset management, provenance IDs,
hybrid graph/vector retrieval, and typed Q&A memory. It runs through the official
[`@cognee/cognee-ts`](https://www.npmjs.com/package/@cognee/cognee-ts) SDK—no
Python sidecar.

```mermaid
flowchart LR
  A[Notes, incidents, promises] -->|remember| B[Cognee session + graph memory]
  B -->|recall| C[Answer + proof path]
  C -->|human feedback| D[improve]
  D --> B
  B -->|source-level deletion| E[forget]
  E --> B
```

## Run it

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

The default mode is a deterministic lifecycle demo, so the complete interface
works without credentials.

### Use the real Cognee engine

Copy `.env.example` to `.env`, add your model key, and keep:

```env
WHYLINE_MEMORY_MODE=cognee
OPENAI_TOKEN=your_key
OPENAI_MODEL=gpt-4o-mini
EMBEDDING_PROVIDER=openai
EMBEDDING_MODEL=text-embedding-3-small
```

Cognee's embedded stores are written under `.whyline/`, which is gitignored.

## 90-second demo

1. Ask the prefilled question. The graph highlights the five-node proof path:
   security requirement → SSO gate → Aurora assumption → rollout delay → pilot.
2. Click **Remember** and submit the prefilled SAML bridge update as session
   memory. The stale assumption becomes superseded and the pilot recovers.
3. Ask whether the July 8 pilot can launch. The answer now cites the exception.
4. Click thumbs-up. Whyline records feedback and runs `improve()` to promote and
   enrich the validated session memory.
5. Select the new source, preview its blast radius, and click **Forget source**.
   Cognee deletes the item and its derived graph/vector memory; the original risk
   returns.

## Engineering

- React 19 + TypeScript + Vite
- Express API with Zod validation
- React Flow decision graph
- Official Cognee TypeScript SDK with native embedded storage
- Separate Cognee and deterministic demo adapters
- Source-level provenance and deletion preview
- Type checks, production build, and lifecycle test

```bash
npm run typecheck
npm test
npm run build
npm start
```

## Hackathon disclosure

AI assistance from OpenAI Codex was used for ideation, implementation, design
iteration, testing, and documentation. The project concept, product decisions,
and submitted work remain the team's responsibility.

## License

MIT

