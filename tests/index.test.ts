import { describe, it, expect } from "bun:test";
import {
  deepMerge,
  isPlainObject,
  isArray,
  shallowClone,
  createCircularRefMap,
  getUnionArray,
} from "../src/index";

describe("deepMerge", () => {
  it("merges simple objects", () => {
    const target = { a: 1, b: 2 };
    const source = { b: 3, c: 4 };
    const result = deepMerge(target, source);
    expect(result).toEqual({ a: 1, b: 3, c: 4 });
  });

  it("merges nested objects", () => {
    const target = { a: { b: 1 } };
    const source = { a: { c: 2 } };
    const result = deepMerge(target, source);
    expect(result).toEqual({ a: { b: 1, c: 2 } });
  });

  it("merges arrays by concatenation by default", () => {
    const target = { arr: [1, 2] };
    const source = { arr: [3, 4] };
    const result = deepMerge(target, source);
    expect(result.arr).toEqual([1, 2, 3, 4]);
  });

  it("replaces arrays when strategy is replace", () => {
    const target = { arr: [1, 2] };
    const source = { arr: [3, 4] };
    const result = deepMerge(target, source, { arrayStrategy: "replace" });
    expect(result.arr).toEqual([3, 4]);
  });

  it("unions arrays when strategy is union", () => {
    const target = { arr: [1, 2, 3] };
    const source = { arr: [2, 3, 4] };
    const result = deepMerge(target, source, { arrayStrategy: "union" });
    expect(result.arr).toEqual([1, 2, 3, 4]);
  });

  it("merges arrays of objects by common ID field", () => {
    const target = { items: [{ id: 1, name: "a" }, { id: 2, name: "b" }] };
    const source = { items: [{ id: 1, score: 100 }, { id: 3, name: "c" }] };
    const result = deepMerge(target, source, { 
      arrayStrategy: "merge-by-key",
      arrayMergeKey: "id"
    });
    expect(result.items).toEqual([
      { id: 1, name: "a", score: 100 },
      { id: 2, name: "b" },
      { id: 3, name: "c" }
    ]);
  });

  it("handles mixed objects and primitives when merging by key", () => {
    const target = { items: [{ id: 1 }, 2, { noKey: "x" }] };
    const source = { items: [{ id: 1, val: 10 }, 3, { noKey: "y" }] };
    const result = deepMerge(target, source, {
      arrayStrategy: "merge-by-key",
      arrayMergeKey: "id"
    });
    expect(result.items).toEqual([
      { id: 1, val: 10 },
      2,
      { noKey: "x" },
      3,
      { noKey: "y" }
    ]);
  });

  it("preserves duplicates for non-keyed items", () => {
    const target = { list: [1, { id: 1 }, "test"] };
    const source = { list: [1, { id: 1 }, "test"] };
    const result = deepMerge(target, source, {
      arrayStrategy: "merge-by-key",
      arrayMergeKey: "id"
    });
    // Keyed objects are merged (appear once), primitives are preserved (appear twice)
    expect(result.list).toEqual([
      { id: 1 },
      1,
      "test",
      1,
      "test"
    ]);
  });

  it("handles empty arrays with merge-by-key", () => {
    const target = { items: [] };
    const source = { items: [{ id: 1, name: "a" }] };
    const result = deepMerge(target, source, {
      arrayStrategy: "merge-by-key",
      arrayMergeKey: "id"
    });
    expect(result.items).toEqual([{ id: 1, name: "a" }]);
  });

  it("handles multiple sources", () => {
    const result = deepMerge({ a: 1 }, { b: 2 }, { c: 3 });
    expect(result).toEqual({ a: 1, b: 2, c: 3 });
  });

  it("handles circular references", () => {
    const target: any = { a: 1 };
    target.self = target;
    const source: any = { b: 2 };
    source.self = source;
    
    const result = deepMerge(target, source);
    expect(result.a).toBe(1);
    expect(result.b).toBe(2);
    expect(result.self).toBe(result);
  });
});

describe("isPlainObject", () => {
  it("returns true for plain objects", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ a: 1 })).toBe(true);
  });

  it("returns false for arrays", () => {
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject([1, 2, 3])).toBe(false);
  });

  it("returns false for null", () => {
    expect(isPlainObject(null)).toBe(false);
  });

  it("returns false for class instances", () => {
    expect(isPlainObject(new Date())).toBe(false);
    expect(isPlainObject(new Map())).toBe(false);
  });

  it("returns false for primitives", () => {
    expect(isPlainObject("string")).toBe(false);
    expect(isPlainObject(123)).toBe(false);
    expect(isPlainObject(true)).toBe(false);
  });
});

describe("isArray", () => {
  it("returns true for arrays", () => {
    expect(isArray([])).toBe(true);
    expect(isArray([1, 2, 3])).toBe(true);
  });

  it("returns false for objects", () => {
    expect(isArray({})).toBe(false);
    expect(isArray({ a: 1 })).toBe(false);
  });

  it("returns false for primitives", () => {
    expect(isArray("test")).toBe(false);
    expect(isArray(123)).toBe(false);
    expect(isArray(null)).toBe(false);
  });
});

describe("shallowClone", () => {
  it("creates a shallow copy of an object", () => {
    const original = { a: 1, b: { c: 2 } };
    const clone = shallowClone(original);
    
    expect(clone).toEqual(original);
    expect(clone).not.toBe(original);
    
    // Shallow clone: nested objects are shared
    clone.b.c = 3;
    expect(original.b.c).toBe(3);
  });
});

describe("createCircularRefMap", () => {
  it("creates a new Map instance", () => {
    const map = createCircularRefMap();
    expect(map).toBeInstanceOf(Map);
    expect(map.size).toBe(0);
  });
});

describe("getUnionArray", () => {
  it("deduplicates primitives", () => {
    const result = getUnionArray([1, 2], [2, 3]);
    expect(result).toEqual([1, 2, 3]);
  });

  it("merges objects by index", () => {
    const result = getUnionArray([{ a: 1 }], [{ b: 2 }]);
    expect(result).toEqual([{ a: 1, b: 2 }]);
  });

  it("handles mixed arrays", () => {
    const result = getUnionArray([1, { a: 1 }], [2, { b: 2 }]);
    expect(result).toEqual([1, { a: 1, b: 2 }, 2]);
  });
});
