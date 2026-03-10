import type { Primitive } from "./utils";
import type { ArrayMergeStrategy, CustomMerge, MergeOptions, UnionToIntersection } from "./types";
import { isPlainObject, isArray, createCircularRefMap } from "./utils";

/**
 * Context for tracking circular references during deep merge.
 */
interface MergeContext {
  readonly circularRefMap: Map<object, unknown>;
}

/**
 * Creates a new merge context for tracking circular references.
 */
function createMergeContext(): MergeContext {
  return {
    circularRefMap: createCircularRefMap(),
  };
}

/**
 * Check if a value is a primitive (not an object).
 */
function isPrimitiveValue(value: unknown): value is Primitive {
  return value === null || (typeof value !== "object" && typeof value !== "function");
}

/**
 * Merge arrays according to the specified strategy.
 */
function mergeArrays(
  targetArr: unknown[],
  sourceArr: unknown[],
  strategy: ArrayMergeStrategy,
  context: MergeContext,
  options: MergeOptions
): unknown[] {
  switch (strategy) {
    case "concat":
      return [...targetArr, ...sourceArr];

    case "replace":
      return [...sourceArr];

    case "union":
      return unionArrays(targetArr, sourceArr, context, options);

    default:
      return [...targetArr, ...sourceArr];
  }
}

/**
 * Union strategy: deduplicate primitives, merge objects by index.
 */
function unionArrays(
  targetArr: unknown[],
  sourceArr: unknown[],
  context: MergeContext,
  options: MergeOptions
): unknown[] {
  const result: unknown[] = [...targetArr];

  for (let i = 0; i < sourceArr.length; i++) {
    const sourceItem = sourceArr[i];

    if (i < result.length) {
      const targetItem = result[i];

      if (isPrimitiveValue(sourceItem) && isPrimitiveValue(targetItem)) {
        if (sourceItem !== targetItem && !result.includes(sourceItem)) {
          result.push(sourceItem);
        }
      } else if (!isPrimitiveValue(sourceItem) && !isPrimitiveValue(targetItem)) {
        result[i] = mergeDeep(targetItem, sourceItem, context, options);
      } else {
        result[i] = sourceItem;
      }
    } else {
      if (isPrimitiveValue(sourceItem)) {
        if (!result.includes(sourceItem)) {
          result.push(sourceItem);
        }
      } else {
        result.push(sourceItem);
      }
    }
  }

  return result;
}

/**
 * Recursively merge source into target within the given context.
 */
function mergeDeep(
  target: unknown,
  source: unknown,
  context: MergeContext,
  options: MergeOptions
): unknown {
  // Source is primitive: always overwrite
  if (isPrimitiveValue(source)) {
    return source;
  }

  // Source is array: delegate to mergeArrays
  if (isArray(source)) {
    const targetArr = isArray(target) ? target : [];
    const strategy = options.arrayStrategy ?? "concat";
    return mergeArrays(targetArr, source, strategy, context, options);
  }

  // Source is not a plain object: overwrite with source
  if (!isPlainObject(source)) {
    return source;
  }

  // Source is plain object
  if (!isPlainObject(target)) {
    // Check for circular reference in source
    if (context.circularRefMap.has(source)) {
      return context.circularRefMap.get(source);
    }
    const result = copyObject(source, context, options);
    context.circularRefMap.set(source, result);
    return result;
  }

  // Both target and source are plain objects
  // Check for circular reference in source
  if (context.circularRefMap.has(source)) {
    return context.circularRefMap.get(source);
  }

  const result: Record<string, unknown> = { ...target };

  const keys = Object.keys(source);
  for (const key of keys) {
    const sourceValue = source[key];
    const targetValue = target[key];

    // Check for custom merge function
    if (options.customMerge) {
      const merged = options.customMerge(targetValue, sourceValue, key);
      if (merged !== undefined) {
        result[key] = merged;
        continue;
      }
    }

    result[key] = mergeDeep(targetValue, sourceValue, context, options);
  }

  return result;
}

/**
 * Copy an object while recursively merging nested structures.
 */
function copyObject(
  source: Record<string, unknown>,
  context: MergeContext,
  options: MergeOptions
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const key of Object.keys(source)) {
    const value = source[key];
    result[key] = isPlainObject(value)
      ? mergeDeep({}, value, context, options)
      : isArray(value)
      ? mergeDeep([], value, context, options)
      : value;
  }

  return result;
}

/**
 * Internal function to merge two objects deeply.
 */
function mergeTwo<T, U>(
  target: T,
  source: U,
  options: MergeOptions
): T & U {
  if (target === null || target === undefined) {
    return source as T & U;
  }
  if (source === null || source === undefined) {
    return target as T & U;
  }

  const context = createMergeContext();
  const result = mergeDeep(target, source, context, options);

  return result as T & U;
}

/**
 * Deeply merge one or more source objects into a target object with configurable options.
 * Supports merging an arbitrary number of sources, with later sources overwriting earlier ones.
 * 
 * @param target - The target object to merge into
 * @returns The target object if no sources provided
 * 
 * @example
 * // Merge single source
 * const result = deepMerge({ a: 1 }, { b: 2 });
 * // result: { a: 1, b: 2 }
 * 
 * @example
 * // Merge multiple sources
 * const result = deepMerge({ a: 1 }, { b: 2 }, { c: 3 });
 * // result: { a: 1, b: 2, c: 3 }
 * 
 * @example
 * // Merge with options (options must be last argument)
 * const result = deepMerge({ a: [1] }, { a: [2] }, { a: [3] }, { arrayStrategy: "concat" });
 * // result: { a: [1, 2, 3] }
 */
export function deepMerge<T>(target: T): T;
export function deepMerge<T, U>(target: T, source: U, options?: MergeOptions): T & U;
export function deepMerge<T, Sources extends readonly unknown[]>(
  target: T,
  ...sources: [...Sources, MergeOptions?]
): T & UnionToIntersection<Sources[number]>;

export function deepMerge(
  target: unknown,
  ...rest: unknown[]
): unknown {
  if (rest.length === 0) {
    return target;
  }

  // Check if last argument is options by looking for MergeOptions-specific keys
  const lastArg = rest[rest.length - 1];
  const isLastArgOptions = 
    typeof lastArg === 'object' && 
    lastArg !== null && 
    !Array.isArray(lastArg) &&
    (
      'arrayStrategy' in lastArg || 
      'customMerge' in lastArg || 
      'mergeSymbols' in lastArg
    );

  let sources: unknown[];
  let options: MergeOptions;

  if (isLastArgOptions) {
    sources = rest.slice(0, -1);
    options = lastArg as MergeOptions;
  } else {
    sources = rest;
    options = {};
  }

  // Sequentially merge all sources into target
  return sources.reduce((acc, source) => mergeTwo(acc, source, options), target);
}
