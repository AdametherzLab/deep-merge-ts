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

  it("uses custom merge function for specific key", () => {
    const target = { a: 1, b: { value: 10 } };
    const source = { a: 2, b: { value: 20 } };
    const result = deepMerge(target, source, {
      customMerges: {
        a: (t, s) => (t as number) + (s as number),
      },
    });
    expect(result.a).toBe(3);
    expect(result.b.value).toBe(20);
  });

  it("uses custom merge function for specific path", () => {
    const target = { a: { b: { c: 1 } } };
    const source = { a: { b: { c: 2 } } };
    const result = deepMerge(target, source, {
      customMerges: {
        'a.b.c': (t, s) => (t as number) * (s as number),
      },
    });
    expect(result.a.b.c).toBe(2);
  });

  it("prefers path merge over key merge", () => {
    const target = { a: { b: 5 } };
    const source = { a: { b: 10 } };
    const result = deepMerge(target, source, {
      customMerges: {
        'a.b': (t: any, s: any) => t + s,
        b: (t: any, s: any) => t - s,
      },
    });
    expect(result.a.b).toBe(15);
  });

  it("does not modify the original target object by default (immutable: false)", () => {
    const target = { a: 1, b: { c: 2 }, d: [1, 2] };
    const source = { b: { c: 3, e: 4 }, d: [3, 4] };
    const originalTarget = JSON.parse(JSON.stringify(target)); // Deep clone for comparison

    const result = deepMerge(target, source);

    expect(result).toEqual({ a: 1, b: { c: 3, e: 4 }, d: [1, 2, 3, 4] });
    // Verify original target is NOT modified
    expect(target).toEqual(originalTarget);
  });

  it("does not modify the original target object when immutable option is true", () => {
    const target = { a: 1, b: { c: 2 }, d: [1, 2] };
    const source = { b: { c: 3, e: 4 }, d: [3, 4] };
    const originalTarget = JSON.parse(JSON.stringify(target)); // Deep clone for comparison

    const result = deepMerge(target, source, { immutable: true });

    expect(result).toEqual({ a: 1, b: { c: 3, e: 4 }, d: [1, 2, 3, 4] });
    // Verify original target is NOT modified
    expect(target).toEqual(originalTarget);
  });

  it("modifies the original target object when immutable option is false", () => {
    const target = { a: 1, b: { c: 2 }, d: [1, 2] };
    const source = { b: { c: 3, e: 4 }, d: [3, 4] };
    const originalTarget = JSON.parse(JSON.stringify(target)); // Deep clone for comparison

    const result = deepMerge(target, source, { immutable: false });

    expect(result).toEqual({ a: 1, b: { c: 3, e: 4 }, d: [1, 2, 3, 4] });
    // Verify original target IS modified
    expect(target).not.toEqual(originalTarget);
    expect(target).toEqual(result);
  });

  it("handles circular references correctly with immutable option", () => {
    const obj1: any = { a: 1 };
    const obj2: any = { b: 2 };
    obj1.c = obj2;
    obj2.d = obj1;

    const source: any = { a: 10, c: { b: 20, d: { a: 100 } } };

    const originalObj1 = JSON.parse(JSON.stringify(obj1));

    const result = deepMerge(obj1, source, { immutable: true });

    expect(result.a).toBe(10);
    expect(result.c.b).toBe(20);
    expect(result.c.d).toBe(result);
    expect(obj1).toEqual(originalObj1);
  });

  // ... keep existing tests below ...
});

// ... rest of existing test suites ...
