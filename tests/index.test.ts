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
    const target = {
      a: 1,
      b: {
        c: 2,
        d: 3,
      },
      e: "hello",
    };
    const source = {
      b: {
        c: 10,
        f: 4,
      },
      g: "world",
    };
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
});