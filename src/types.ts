import type { Primitive } from "./utils";

/**
 * Strategy for merging arrays during deep merge operations.
 * - 'concat': Concatenate arrays, preserving duplicates
 * - 'replace': Use the source array entirely, discarding target
 * - 'union': Merge arrays, removing duplicates (uses Set-like behavior)
 * - 'merge-by-key': Merge arrays of objects by matching specified key
 */
export type ArrayMergeStrategy = "concat" | "replace" | "union" | "merge-by-key";

/**
 * Custom merge function for handling specific value types.
 * @param target - The target value being merged into
 * @param source - The source value being merged
 * @param key - The property key being merged
 * @returns The merged result, or undefined to use default merging
 */
export type CustomMerge<T> = (
  target: unknown,
  source: unknown,
  key: string | number | symbol
) => T | undefined;

/**
 * Configuration options for the deep merge operation.
 */
export interface MergeOptions {
  /**
   * Strategy for merging arrays. Defaults to 'concat'.
   */
  readonly arrayStrategy?: ArrayMergeStrategy;

  /**
   * Custom merge functions for specific keys or paths.
   * Keys are either property names or dot-separated paths.
   * When a path matches, the corresponding function is used.
   * If no path matches, the key is checked.
   */
  readonly customMerges?: Record<string, CustomMerge<unknown>>;

  /**
   * Whether to merge symbols as well. Defaults to false.
   */
  readonly mergeSymbols?: boolean;

  /**
   * Key to use when arrayStrategy is 'merge-by-key' to identify objects
   * for merging. Objects with matching key values will be deeply merged.
   */
  readonly arrayMergeKey?: string;

  /**
   * If true, the target object will not be modified. Instead, a new object
   * will be returned with the merged properties. Defaults to true.
   */
  readonly immutable?: boolean;
}

/**
 * Utility type to convert a union type to an intersection type.
 * Used for merging multiple source types into a single intersection type.
 * @example
 * type Union = { a: string } | { b: number };
 * type Intersection = UnionToIntersection<Union>; // { a: string } & { b: number }
 */
export type UnionToIntersection<U> = 
  (U extends any ? (x: U) => void : never) extends (x: infer I) => void ? I : never;
