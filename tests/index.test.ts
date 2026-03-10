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
  it("merges nested objects and preserves non-overlapping keys", () => {
    const target = { a: 1, b: { c: 2, d: 3 }, e: "hello" };
    const source = { b: { c: 10, f: 4 }, g: "world" };
    const result = deepMerge(target, source);
    expect(result.a).toBe(1);
    expect(result.b.c).toBe(10);
    expect(result.b.d).toBe(3);
    expect(result.b.f).toBe(4);
    expect(result.e).toBe("hello");
    expect(result.g).toBe("world");
  });

  it("applies concat array strategy by appending source elements to target", () => {
    const target = { items: [1, 2, 3] };
    const source = { items: [4, 5] };
    const result = deepMerge(target, source, { arrayStrategy: "concat" });
    expect(result.items).toEqual([1, 2, 3, 4, 5]);
  });

  it("applies replace array strategy by overwriting target array entirely", () => {
    const target = { items: [1, 2, 3] };
    const source = { items: [4, 5, 6] };
    const result = deepMerge(target, source, { arrayStrategy: "replace" });
    expect(result.items).toEqual([4, 5, 6]);
  });

  it("applies union array strategy by deduplicating primitive values", () => {
    const target = { items: [1, 2, 3, 5] };
    const source = { items: [3, 4, 5, 6] };
    const result = deepMerge(target, source, { arrayStrategy: "union" });
    expect(result.items).toContain(1);
    expect(result.items).toContain(2);
    expect(result.items).toContain(3);
    expect(result.items).toContain(4);
    expect(result.items).toContain(5);
    expect(result.items).toContain(6);
    const uniqueItems = new Set(result.items);
    expect(uniqueItems.size).toBe(result.items.length);
  });

  it("handles circular references without throwing or infinite looping", () => {
    const target: Record<string, unknown> = { a: 1 };
    const source: Record<string, unknown> = { b: 2 };
    target.self = target;
    source.self = source;
    const result = deepMerge(target, source);
    expect(result.a).toBe(1);
    expect(result.b).toBe(2);
    expect(result.self).toBeDefined();
  });

  // --- Edge case: null and undefined handling ---

  it("returns source when target is null", () => {
    const result = deepMerge(null, { a: 1 });
    expect(result).toEqual({ a: 1 });
  });

  it("returns source when target is undefined", () => {
    const result = deepMerge(undefined, { a: 1 });
    expect(result).toEqual({ a: 1 });
  });

  it("returns target when source is null", () => {
    const result = deepMerge({ a: 1 }, null);
    expect(result).toEqual({ a: 1 });
  });

  it("returns target when source is undefined", () => {
    const result = deepMerge({ a: 1 }, undefined);
    expect(result).toEqual({ a: 1 });
  });

  // --- Edge case: empty objects ---

  it("merges empty target with non-empty source", () => {
    const result = deepMerge({}, { a: 1, b: { c: 2 } });
    expect(result).toEqual({ a: 1, b: { c: 2 } });
  });

  it("merges non-empty target with empty source", () => {
    const result = deepMerge({ a: 1, b: { c: 2 } }, {});
    expect(result).toEqual({ a: 1, b: { c: 2 } });
  });

  it("merges two empty objects", () => {
    const result = deepMerge({}, {});
    expect(result).toEqual({});
  });

  // --- Edge case: deeply nested (3+ levels) ---

  it("merges deeply nested objects (4 levels deep)", () => {
    const target = { a: { b: { c: { d: 1, e: 2 } } } };
    const source = { a: { b: { c: { d: 99, f: 3 }, g: 4 } } };
    const result = deepMerge(target, source);
    expect(result.a.b.c.d).toBe(99);
    expect(result.a.b.c.e).toBe(2);
    expect(result.a.b.c.f).toBe(3);
    expect(result.a.b.g).toBe(4);
  });

  // --- Edge case: source overwrites primitive with object and vice versa ---

  it("overwrites a primitive target value with an object from source", () => {
    const target = { a: 42 };
    const source = { a: { nested: true } };
    const result = deepMerge(target, source);
    expect(result.a).toEqual({ nested: true });
  });

  it("overwrites an object target value with a primitive from source", () => {
    const target = { a: { nested: true } };
    const source = { a: 42 };
    const result = deepMerge(target, source);
    expect(result.a).toBe(42);
  });

  it("overwrites an array with a primitive from source", () => {
    const target = { a: [1, 2, 3] };
    const source = { a: "replaced" };
    const result = deepMerge(target, source);
    expect(result.a).toBe("replaced");
  });

  it("overwrites a primitive with an array from source", () => {
    const target = { a: "old" };
    const source = { a: [1, 2, 3] };
    const result = deepMerge(target, source);
    expect(result.a).toEqual([1, 2, 3]);
  });

  // --- Edge case: non-plain objects (Date, RegExp) ---

  it("replaces Date instances from source (not merging as plain object)", () => {
    const target = { d: new Date("2020-01-01") };
    const source = { d: new Date("2025-06-15") };
    const result = deepMerge(target, source);
    expect(result.d).toBeInstanceOf(Date);
    expect((result.d as Date).getFullYear()).toBe(2025);
  });

  it("replaces RegExp instances from source", () => {
    const target = { r: /foo/i };
    const source = { r: /bar/g };
    const result = deepMerge(target, source);
    expect(result.r).toBeInstanceOf(RegExp);
    expect((result.r as RegExp).source).toBe("bar");
  });

  // --- Edge case: arrays inside nested objects ---

  it("concatenates nested arrays inside deep objects", () => {
    const target = { config: { plugins: ["a", "b"] } };
    const source = { config: { plugins: ["c"] } };
    const result = deepMerge(target, source, { arrayStrategy: "concat" });
    expect(result.config.plugins).toEqual(["a", "b", "c"]);
  });

  it("replaces nested arrays inside deep objects", () => {
    const target = { config: { plugins: ["a", "b"] } };
    const source = { config: { plugins: ["x"] } };
    const result = deepMerge(target, source, { arrayStrategy: "replace" });
    expect(result.config.plugins).toEqual(["x"]);
  });

  // --- Edge case: custom merge function ---

  it("uses customMerge to override specific key behavior", () => {
    const target = { a: 10, b: 20 };
    const source = { a: 5, b: 30 };
    const result = deepMerge(target, source, {
      customMerge: (targetVal, sourceVal, key) => {
        if (key === "a") {
          return (targetVal as number) + (sourceVal as number);
        }
        return undefined; // default merge for other keys
      },
    });
    expect(result.a).toBe(15);
    expect(result.b).toBe(30);
  });

  it("customMerge returning undefined falls back to default behavior", () => {
    const target = { a: { x: 1 }, b: 2 };
    const source = { a: { y: 2 }, b: 99 };
    const result = deepMerge(target, source, {
      customMerge: () => undefined,
    });
    expect(result.a).toEqual({ x: 1, y: 2 });
    expect(result.b).toBe(99);
  });

  // --- Edge case: arrays of objects with union ---

  it("merges arrays of objects by index with union strategy", () => {
    const target = { items: [{ id: 1, name: "a" }] };
    const source = { items: [{ id: 1, score: 100 }] };
    const result = deepMerge(target, source, { arrayStrategy: "union" });
    expect(result.items[0]).toEqual({ id: 1, name: "a", score: 100 });
  });

  // --- Edge case: empty arrays ---

  it("concat with empty target array returns source array", () => {
    const result = deepMerge({ a: [] }, { a: [1, 2] }, { arrayStrategy: "concat" });
    expect(result.a).toEqual([1, 2]);
  });

  it("concat with empty source array returns target array", () => {
    const result = deepMerge({ a: [1, 2] }, { a: [] }, { arrayStrategy: "concat" });
    expect(result.a).toEqual([1, 2]);
  });

  it("union with empty arrays returns empty array", () => {
    const result = deepMerge({ a: [] }, { a: [] }, { arrayStrategy: "union" });
    expect(result.a).toEqual([]);
  });

  // --- Edge case: boolean, number zero, empty string values ---

  it("preserves falsy values: false, 0, empty string", () => {
    const target = { a: true, b: 1, c: "hello" };
    const source = { a: false, b: 0, c: "" };
    const result = deepMerge(target, source);
    expect(result.a).toBe(false);
    expect(result.b).toBe(0);
    expect(result.c).toBe("");
  });

  // --- Edge case: source has null values for existing keys ---

  it("overwrites existing keys with null from source", () => {
    const target = { a: { b: 1 }, c: [1, 2] };
    const source = { a: null, c: null };
    const result = deepMerge(target, source);
    expect(result.a).toBeNull();
    expect(result.c).toBeNull();
  });

  // --- Edge case: no mutation of inputs ---

  it("does not mutate the target object", () => {
    const target = { a: 1, b: { c: 2 } };
    const targetCopy = JSON.parse(JSON.stringify(target));
    deepMerge(target, { a: 99, b: { d: 3 } });
    expect(target).toEqual(targetCopy);
  });

  it("does not mutate the source object", () => {
    const source = { a: 99, b: { d: 3 } };
    const sourceCopy = JSON.parse(JSON.stringify(source));
    deepMerge({ a: 1, b: { c: 2 } }, source);
    expect(source).toEqual(sourceCopy);
  });

  // --- Edge case: many keys ---

  it("handles objects with many keys correctly", () => {
    const target: Record<string, number> = {};
    const source: Record<string, number> = {};
    for (let i = 0; i < 100; i++) {
      target[`key${i}`] = i;
      source[`key${i}`] = i * 10;
    }
    source["extra"] = 999;
    const result = deepMerge(target, source);
    expect(result["key0"]).toBe(0);
    expect(result["key50"]).toBe(500);
    expect(result["key99"]).toBe(990);
    expect(result["extra"]).toBe(999);
  });

  // --- Edge case: mixed array types in union ---

  it("union array with mixed primitive types deduplicates correctly", () => {
    const target = { a: [1, "two", true] };
    const source = { a: [1, "three", false] };
    const result = deepMerge(target, source, { arrayStrategy: "union" });
    expect(result.a).toContain(1);
    expect(result.a).toContain("two");
    expect(result.a).toContain(true);
    expect(result.a).toContain("three");
    expect(result.a).toContain(false);
  });

  // --- Edge case: nested circular references ---

  it("handles nested circular references in source", () => {
    const inner: Record<string, unknown> = { x: 10 };
    inner.ref = inner;
    const source = { nested: inner };
    const target = { other: 1 };
    const result = deepMerge(target, source);
    expect(result.other).toBe(1);
    expect((result as any).nested.x).toBe(10);
  });

  // --- Feature: Merge multiple sources ---

  it("merges multiple sources into target", () => {
    const target = { a: 1, b: 1 };
    const source1 = { b: 2, c: 2 };
    const source2 = { c: 3, d: 3 };
    const result = deepMerge(target, source1, source2);
    expect(result.a).toBe(1);
    expect(result.b).toBe(2);
    expect(result.c).toBe(3);
    expect(result.d).toBe(3);
  });

  it("merges multiple sources with options", () => {
    const target = { items: [1] };
    const source1 = { items: [2] };
    const source2 = { items: [3] };
    const result = deepMerge(target, source1, source2, { arrayStrategy: "concat" });
    expect(result.items).toEqual([1, 2, 3]);
  });

  it("returns target when no sources provided", () => {
    const target = { a: 1 };
    const result = deepMerge(target);
    expect(result).toEqual({ a: 1 });
    expect(result).toBe(target);
  });

  it("handles null/undefined sources in multiple source merge", () => {
    const target = { a: 1 };
    const source1 = null;
    const source2 = { b: 2 };
    const source3 = undefined;
    const result = deepMerge(target, source1, source2, source3);
    expect(result).toEqual({ a: 1, b: 2 });
  });

  it("merges deeply nested objects with multiple sources", () => {
    const target = { a: { b: { c: 1 } } };
    const source1 = { a: { b: { d: 2 } } };
    const source2 = { a: { e: 3 } };
    const result = deepMerge(target, source1, source2);
    expect(result.a.b.c).toBe(1);
    expect(result.a.b.d).toBe(2);
    expect(result.a.e).toBe(3);
  });

  it("applies options correctly with multiple sources (union array strategy)", () => {
    const target = { items: [1, 2] };
    const source1 = { items: [2, 3] };
    const source2 = { items: [3, 4] };
    const result = deepMerge(target, source1, source2, { arrayStrategy: "union" });
    expect(result.items).toContain(1);
    expect(result.items).toContain(2);
    expect(result.items).toContain(3);
    expect(result.items).toContain(4);
    const uniqueItems = new Set(result.items);
    expect(uniqueItems.size).toBe(result.items.length);
  });

  it("later sources overwrite earlier sources with same keys", () => {
    const target = { a: 1 };
    const source1 = { a: 2, b: 2 };
    const source2 = { a: 3, b: 3 };
    const result = deepMerge(target, source1, source2);
    expect(result.a).toBe(3);
    expect(result.b).toBe(3);
  });
});

// --- Utility function tests ---

describe("isPlainObject", () => {
  it("returns true for plain objects", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ a: 1 })).toBe(true);
    expect(isPlainObject(Object.create(null))).toBe(true);
  });

  it("returns false for non-plain objects", () => {
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject(undefined)).toBe(false);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(new Date())).toBe(false);
    expect(isPlainObject(new Map())).toBe(false);
    expect(isPlainObject(new Set())).toBe(false);
    expect(isPlainObject(/regex/)).toBe(false);
    expect(isPlainObject(42)).toBe(false);
    expect(isPlainObject("string")).toBe(false);
    expect(isPlainObject(true)).toBe(false);
    expect(isPlainObject(() => {})).toBe(false);
  });
});

describe("isArray", () => {
  it("returns true for arrays", () => {
    expect(isArray([])).toBe(true);
    expect(isArray([1, 2])).toBe(true);
    expect(isArray(new Array(3))).toBe(true);
  });

  it("returns false for non-arrays", () => {
    expect(isArray({})).toBe(false);
    expect(isArray("string")).toBe(false);
    expect(isArray(null)).toBe(false);
    expect(isArray(undefined)).toBe(false);
    expect(isArray(42)).toBe(false);
  });
});

describe("shallowClone", () => {
  it("creates a shallow copy of an object", () => {
    const original = { a: 1, b: { c: 2 } };
    const clone = shallowClone(original);
    expect(clone).toEqual(original);
    expect(clone).not.toBe(original);
  });

  it("shares nested references (shallow, not deep)", () => {
    const nested = { c: 2 };
    const original = { a: 1, b: nested };
    const clone = shallowClone(original);
    expect(clone.b).toBe(nested);
  });
});

describe("createCircularRefMap", () => {
  it("returns a new empty Map", () => {
    const map = createCircularRefMap();
    expect(map).toBeInstanceOf(Map);
    expect(map.size).toBe(0);
  });

  it("each call returns a distinct Map", () => {
    const map1 = createCircularRefMap();
    const map2 = createCircularRefMap();
    expect(map1).not.toBe(map2);
  });
});

describe("getUnionArray", () => {
  it("deduplicates primitive values", () => {
    const result = getUnionArray([1, 2, 3], [2, 3, 4]);
    expect(result).toContain(1);
    expect(result).toContain(2);
    expect(result).toContain(3);
    expect(result).toContain(4);
    expect(new Set(result).size).toBe(result.length);
  });

  it("merges objects by index position", () => {
    const result = getUnionArray([{ a: 1 }], [{ b: 2 }]);
    expect(result[0]).toEqual({ a: 1, b: 2 });
  });

  it("appends objects beyond target length", () => {
    const result = getUnionArray([{ a: 1 }], [{ b: 2 }, { c: 3 }]);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ a: 1, b: 2 });
    expect(result[1]).toEqual({ c: 3 });
  });

  it("handles empty arrays", () => {
    expect(getUnionArray([], [])).toEqual([]);
    expect(getUnionArray([1], [])).toEqual([1]);
    expect(getUnionArray([], [1])).toEqual([1]);
  });

  it("handles string primitives", () => {
    const result = getUnionArray(["a", "b"], ["b", "c"]);
    expect(result).toContain("a");
    expect(result).toContain("b");
    expect(result).toContain("c");
    expect(new Set(result).size).toBe(result.length);
  });
});
