import { describe, expect, it } from "vitest";
import {
  EXAMPLE_WORKLOAD_LINES,
  WORKLOAD_STORAGE_KEY,
  loadWorkloadFromStorage,
  saveWorkloadToStorage,
  validateWorkloadLines,
  type StorageLike,
} from "./workload-storage";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe("workload validation and persistence", () => {
  it("round-trips valid workload lines through storage", () => {
    const storage = createMemoryStorage();
    const saved = saveWorkloadToStorage(EXAMPLE_WORKLOAD_LINES, storage);
    expect(saved).toBe(true);

    const loaded = loadWorkloadFromStorage(storage);
    expect(loaded.recoveredFromError).toBe(false);
    expect(loaded.lines).toHaveLength(2);
    expect(loaded.lines[0].label).toBe("Customer Support Bot");
    expect(loaded.lines[1].batchEligibleShare).toBe(1.0);
  });

  it("recovers cleanly from corrupt JSON in storage", () => {
    const storage = createMemoryStorage();
    storage.setItem(WORKLOAD_STORAGE_KEY, "{not valid json!!!");

    const loaded = loadWorkloadFromStorage(storage);
    expect(loaded.recoveredFromError).toBe(true);
    expect(loaded.lines).toHaveLength(1);
    expect(storage.getItem(WORKLOAD_STORAGE_KEY)).toBeNull();
  });

  it("recovers cleanly from outdated schema version or deprecated modelId", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({
        version: 0,
        lines: EXAMPLE_WORKLOAD_LINES,
      }),
    );

    const wrongVersion = loadWorkloadFromStorage(storage);
    expect(wrongVersion.recoveredFromError).toBe(true);

    storage.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        lines: [
          {
            ...EXAMPLE_WORKLOAD_LINES[0],
            provider: "together",
            modelId: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
          },
        ],
      }),
    );

    const deprecatedModel = loadWorkloadFromStorage(storage);
    expect(deprecatedModel.recoveredFromError).toBe(true);
    expect(deprecatedModel.lines[0].modelId).toBe("gpt-6.3-astra");
  });

  it("rejects invalid workload inputs via Zod validation", () => {
    const empty = validateWorkloadLines([]);
    expect(empty.ok).toBe(false);

    const badTokens = validateWorkloadLines([
      { ...EXAMPLE_WORKLOAD_LINES[0], avgInputTokens: 0 },
    ]);
    expect(badTokens.ok).toBe(false);

    const badShare = validateWorkloadLines([
      { ...EXAMPLE_WORKLOAD_LINES[0], repeatedPrefixShare: 1.5 },
    ]);
    expect(badShare.ok).toBe(false);
  });
});
