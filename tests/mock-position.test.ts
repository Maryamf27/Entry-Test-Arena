// Unit tests for last-viewed-question persistence. Run: npm run test:unit
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clearPosition, parsePosition, positionKey, readPosition, writePosition } from "@/lib/mock-tests/position";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
    data,
  };
}
const throwing = {
  getItem: () => { throw new Error("blocked"); },
  setItem: () => { throw new Error("quota"); },
  removeItem: () => { throw new Error("blocked"); },
};

describe("mock position persistence", () => {
  it("restores a saved position (question 35 of 100 survives a reload)", () => {
    const storage = fakeStorage();
    writePosition("attempt-a", 34, storage);
    assert.equal(readPosition("attempt-a", 100, storage), 34);
  });

  it("keeps attempts independent via the attempt id", () => {
    const storage = fakeStorage();
    writePosition("attempt-a", 59, storage);
    writePosition("attempt-b", 3, storage);
    assert.equal(readPosition("attempt-a", 100, storage), 59);
    assert.equal(readPosition("attempt-b", 100, storage), 3);
    assert.equal(readPosition("attempt-c", 100, storage), 0);
  });

  it("defaults to question 1 for missing, malformed or out-of-range values", () => {
    for (const bad of ["", "abc", "-1", "1.5", "1e2", "100", "999", " 5", "5 ", "0x10", "NaN", "9999999999999999999"]) {
      assert.equal(readPosition("a", 100, fakeStorage({ [positionKey("a")]: bad })), 0, `value ${JSON.stringify(bad)}`);
    }
    assert.equal(readPosition("a", 100, fakeStorage()), 0);
  });

  it("accepts the full valid range, including the last question", () => {
    assert.equal(parsePosition("0", 100), 0);
    assert.equal(parsePosition("99", 100), 99);
    assert.equal(parsePosition("100", 100), null);
    assert.equal(parsePosition("0", 0), null);
  });

  it("a shortened question list invalidates a stale index", () => {
    const storage = fakeStorage({ [positionKey("a")]: "70" });
    assert.equal(readPosition("a", 50, storage), 0);
  });

  it("never throws when storage is unavailable", () => {
    assert.equal(readPosition("a", 100, throwing), 0);
    assert.equal(readPosition("a", 100, null), 0);
    assert.doesNotThrow(() => writePosition("a", 5, throwing));
    assert.doesNotThrow(() => writePosition("a", 5, null));
    assert.doesNotThrow(() => clearPosition("a", throwing));
  });

  it("refuses to write invalid indices and clears on request", () => {
    const storage = fakeStorage();
    writePosition("a", -1, storage);
    writePosition("a", 1.5, storage);
    writePosition("a", Number.NaN, storage);
    assert.equal(storage.data.size, 0);
    writePosition("a", 7, storage);
    clearPosition("a", storage);
    assert.equal(storage.data.size, 0);
  });
});
