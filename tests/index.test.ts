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

  // ... keep existing tests below ...
});

// ... rest of existing test suites ...
