import type { Primitive } from "./utils";
import type { ArrayMergeStrategy, CustomMerge, MergeOptions, UnionToIntersection } from "./types";
import { isPlainObject, isArray, createCircularRefMap } from "./utils";

/**
 * Context for tracking circular references during deep merge.
 */
interface MergeContext {
  readonly circularRefMap: Map<object, unknown>;
  readonly immutable: boolean;
}

/**
 * Creates a new merge context for tracking circular references.
 */
function createMergeContext(immutable: boolean): MergeContext {
  return {
    circularRefMap: createCircularRefMap(),
    immutable,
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
  options: MergeOptions,
  currentPath: string
): unknown[] {
  switch (strategy) {
    case "concat":
      return [...targetArr, ...sourceArr];

    case "replace":
      return [...sourceArr];

    case "union":
      return unionArrays(targetArr, sourceArr, context, options, currentPath);

    case "merge-by-key": {
      const key = options.arrayMergeKey;
      if (!key) {
        throw new Error('arrayMergeKey must be provided when arrayStrategy is "merge-by-key"');
      }
      return mergeByKeyArrays(targetArr, sourceArr, key, context, options, currentPath);
    }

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
  options: MergeOptions,
  currentPath: string
): unknown[] {
  const result: unknown[] = [...targetArr];
  const seenPrimitives = new Set(targetArr.filter(isPrimitiveValue));

  for (let i = 0; i < sourceArr.length; i++) {
    const sourceItem = sourceArr[i];
    const elementPath = `${currentPath}.${i}`;

    if (i < result.length) {
      const targetItem = result[i];

      if (isPrimitiveValue(sourceItem) && isPrimitiveValue(targetItem)) {
        if (sourceItem !== targetItem && !seenPrimitives.has(sourceItem)) {
          seenPrimitives.add(sourceItem);
          result.push(sourceItem);
        }
      } else if (!isPrimitiveValue(sourceItem) && !isPrimitiveValue(targetItem)) {
        result[i] = mergeDeep(targetItem, sourceItem, context, options, elementPath);
      } else {
        result[i] = sourceItem;
      }
    } else {
      if (isPrimitiveValue(sourceItem)) {
        if (!seenPrimitives.has(sourceItem)) {
          seenPrimitives.add(sourceItem);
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
 * Merge arrays of objects by specified key identifier.
 * Objects with matching keys are deeply merged. Objects without the key or non-object items
 * are preserved in their original order after the merged objects.
 */
function mergeByKeyArrays(
  targetArr: unknown[],
  sourceArr: unknown[],
  key: string,
  context: MergeContext,
  options: MergeOptions,
  currentPath: string
): unknown[] {
  const targetMap = new Map<unknown, unknown>();
  const mergedKeys = new Set<unknown>();

  // Populate targetMap with keyed objects from target
  targetArr.forEach((item, index) => {
    if (isPlainObject(item) && item[key] !== undefined) {
      targetMap.set(item[key], item);
    }
  });

  // Merge source items into targetMap
  sourceArr.forEach((sourceItem, index) => {
    if (isPlainObject(sourceItem) && sourceItem[key] !== undefined) {
      const itemKey = sourceItem[key];
      const targetItem = targetMap.get(itemKey);
      const elementPath = `${currentPath}.${index}`;
      
      if (targetItem) {
        const merged = mergeDeep(targetItem, sourceItem, context, options, elementPath);
        targetMap.set(itemKey, merged);
        mergedKeys.add(itemKey);
      } else {
        targetMap.set(itemKey, sourceItem);
      }
    }
  });

  // Collect merged objects in order of first appearance (target order, then new source items)
  const mergedObjects: unknown[] = [];
  const processedKeys = new Set<unknown>();
  
  // First add merged objects from target order
  targetArr.forEach((item) => {
    if (isPlainObject(item) && item[key] !== undefined) {
      const itemKey = item[key];
      if (!processedKeys.has(itemKey)) {
        mergedObjects.push(targetMap.get(itemKey));
        processedKeys.add(itemKey);
      }
    }
  });
  
  // Then add new objects from source that weren't in target
  sourceArr.forEach((item) => {
    if (isPlainObject(item) && item[key] !== undefined) {
      const itemKey = item[key];
      if (!processedKeys.has(itemKey)) {
        mergedObjects.push(targetMap.get(itemKey));
        processedKeys.add(itemKey);
      }
    }
  });

  // Collect non-keyed items from target (preserve order)
  const targetNonKeyed: unknown[] = [];
  targetArr.forEach((item) => {
    if (!isPlainObject(item) || item[key] === undefined) {
      targetNonKeyed.push(item);
    }
  });

  // Collect non-keyed items from source (preserve order)
  const sourceNonKeyed: unknown[] = [];
  sourceArr.forEach((item) => {
    if (!isPlainObject(item) || item[key] === undefined) {
      sourceNonKeyed.push(item);
    }
  });

  return [...mergedObjects, ...targetNonKeyed, ...sourceNonKeyed];
}

/**
 * Recursively merge source into target within the given context.
 */
function mergeDeep(
  target: unknown,
  source: unknown,
  context: MergeContext,
  options: MergeOptions,
  currentPath: string = ''
): unknown {
  // Source is primitive: always overwrite
  if (isPrimitiveValue(source)) {
    return source;
  }

  // Source is array: delegate to mergeArrays
  if (isArray(source)) {
    const targetArr = isArray(target) ? target : [];
    const strategy = options.arrayStrategy ?? "concat";
    return mergeArrays(targetArr, source, strategy, context, options, currentPath);
  }

  // Source is not a plain object: overwrite with source
  if (!isPlainObject(source)) {
    return source;
  }

  // Source is plain object
  let result: Record<string, unknown>;

  if (!isPlainObject(target)) {
    // If target is not a plain object, create a new one based on source
    result = {};
  } else {
    // If immutable, clone the target; otherwise, use target directly
    result = context.immutable ? { ...target } : (target as Record<string, unknown>);
  }

  // Check for circular reference in source
  if (context.circularRefMap.has(source)) {
    return context.circularRefMap.get(source);
  }
  context.circularRefMap.set(source, result);

  const keys = Object.keys(source);
  for (const key of keys) {
    const sourceValue = source[key];
    const targetValue = (isPlainObject(target) ? target[key] : undefined);
    const newPath = currentPath ? `${currentPath}.${key}` : key;

    // Check for custom merge functions
    const pathMerge = options.customMerges?.[newPath];
    const keyMerge = options.customMerges?.[key];
    
    if (pathMerge || keyMerge) {
      const merged = pathMerge
        ? pathMerge(targetValue, sourceValue, key)
        : keyMerge!(targetValue, sourceValue, key);
      
      if (merged !== undefined) {
        result[key] = merged;
        continue;
      }
    }

    result[key] = mergeDeep(targetValue, sourceValue, context, options, newPath);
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
  if (source === null || source === undefined) {
    return target as T & U;
  }
  if (target === null || target === undefined) {
    // If target is null/undefined, and source is an object/array, we need to clone source
    // to respect the immutable option and prevent direct modification of source if it's mutable.
    if (options.immutable && (isPlainObject(source) || isArray(source))) {
      const context = createMergeContext(options.immutable);
      return mergeDeep(undefined, source, context, options) as T & U;
    }
    return source as T & U;
  }

  const context = createMergeContext(options.immutable ?? true); // Default to immutable: true
  const result = mergeDeep(target, source, context, options);

  return result as T & U;
}

/**
 * Deeply merge one or more source objects into a target object with configurable options.
 * Supports merging an arbitrary number of sources, with later sources overwriting earlier ones.
 * By default, the merge operation is immutable, meaning the original target object is not modified.
 * This behavior can be controlled via the `immutable` option.
 * 
 * @param target - The target object to merge into. If `immutable` is true, this object will not be modified.
 * @returns The target object if no sources provided, or a new object with merged properties.
 * 
 * @example
 * // Merge single source (immutable by default)
 * const target = { a: 1 };
 * const source = { b: 2 };
 * const result = deepMerge(target, source);
 * // result: { a: 1, b: 2 }
 * // target remains: { a: 1 }
 * 
 * @example
 * // Merge multiple sources
 * const target = { a: 1 };
 * const result = deepMerge(target, { b: 2 }, { c: 3 });
 * // result: { a: 1, b: 2, c: 3 }
 * 
 * @example
 * // Merge with options (options must be last argument)
 * const target = { a: [1] };
 * const result = deepMerge(target, { a: [2] }, { a: [3] }, { arrayStrategy: "concat" });
 * // result: { a: [1, 2, 3] }
 * 
 * @example
 * // Mutable merge (modifies target)
 * const targetMutable = { a: 1, b: { c: 2 } };
 * const sourceMutable = { b: { d: 3 } };
 * const resultMutable = deepMerge(targetMutable, sourceMutable, { immutable: false });
 * // resultMutable: { a: 1, b: { c: 2, d: 3 } }
 * // targetMutable is now: { a: 1, b: { c: 2, d: 3 } }
 * 
 * @example
 * // Merge arrays of objects by key
 * const targetItems = { items: [{ id: 1, name: "a" }] };
 * const sourceItems = { items: [{ id: 1, value: 10 }] };
 * const resultItems = deepMerge(
 *   targetItems,
 *   sourceItems,
 *   { arrayStrategy: "merge-by-key", arrayMergeKey: "id" }
 * );
 * // resultItems: { items: [{ id: 1, name: "a", value: 10 }] }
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
      'customMerges' in lastArg || 
      'mergeSymbols' in lastArg ||
      'arrayMergeKey' in lastArg ||
      'immutable' in lastArg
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
