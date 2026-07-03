import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleUpdate } from "./demo-data.js";
import { MemoryService } from "./memory-service.js";

test("the full memory lifecycle changes and repairs the answer", async () => {
  const service = new MemoryService();

  assert.equal(service.snapshot().nodes.length, 6);

  const before = await service.recall(
    "Why are enterprise signups blocked, and what is at risk?",
  );
  assert.match(before.answer, /Aurora auth migration/i);
  assert.match(before.answer, /immediate blocker/i);

  const remembered = await service.remember(sampleUpdate);
  assert.equal(remembered.nodes.length, 7);
  assert.equal(
    remembered.nodes.find((node) => node.id === "assumption-aurora")?.status,
    "superseded",
  );
  assert.equal(
    remembered.nodes.find((node) => node.id === "commitment-pilot")?.status,
    "active",
  );

  const after = await service.recall("Can the July 8 pilot still launch?");
  assert.match(after.answer, /SAML bridge/i);
  assert.match(after.answer, /now viable/i);

  const confidenceBefore = remembered.nodes[0]?.confidence ?? 0;
  const improved = await service.improve({
    recallId: after.id,
    helpful: true,
  });
  assert.equal(improved.nodes[0]?.confidence, confidenceBefore + 3);
  assert.equal(improved.activity[0]?.operation, "improve");

  const update = improved.nodes.find(
    (node) => node.title === sampleUpdate.title,
  );
  assert.ok(update);

  const forgotten = await service.forget({ nodeId: update.id });
  assert.equal(forgotten.nodes.length, 6);
  assert.equal(forgotten.activity[0]?.operation, "forget");
  assert.equal(
    forgotten.nodes.find((node) => node.id === "assumption-aurora")?.status,
    "at-risk",
  );
});

