/**
 * Type definition for primitive values (used by types.ts).
 * Represents all JavaScript primitive types.
 */
export type Primitive =
  | null
  | undefined
  | string
  | number
  | boolean
  | bigint
  | symbol;

/**
 * Checks if a value is a plain JavaScript object (not null, array, or class instance).
 * Uses prototype chain check: Object.getPrototypeOf(value) === Object.prototype or null.
 * @param value - The value to check
 * @returns True if value is a plain object
 * @example
 * isPlainObject({}) // true
 * isPlainObject({ a: 1 }) // true
 * isPlainObject([]) // false
 * isPlainObject(null) // false
 * isPlainObject(new Date()) // false
 * isPlainObject("string") // false
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Type guard to check if a value is an array.
 * @param value - The value to check
 * @returns True if value is an array
 * @example
 * isArray([]) // true
 * isArray([1, 2, 3]) // true
 * isArray({}) // false
 * isArray("test") // false
 */
export function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

/**
 * Creates a shallow clone of an object using spread operator.
 * @param obj - Object to clone
 * @returns Shallow clone of the object
 * @example
 * const original = { a: 1, b: { c: 2 } };
 * const clone = shallowClone(original);
 * clone.b.c = 3;
 * original.b.c // 2 (unchanged)
 */
export function shallowClone<T extends Record<string, unknown>>(obj: T): T {
  return { ...obj };
}

/**
 * Factory function to create a new Map for tracking circular references during deep merge.
 * Maps original objects to their resolved values to prevent infinite recursion.
 * @returns A new empty Map for circular reference tracking
 * @example
 * const refMap = createCircularRefMap();
 * const obj = { a: 1 };
 * refMap.set(obj, "circular");
 */
export function createCircularRefMap(): Map<object, unknown> {
  return new Map();
}

/**
 * Merges two arrays using union strategy.
 * - For primitives: deduplicates using Set-based comparison
 * - For objects: merges by index position (shallow merge of properties)
 * @param target - Target array (base)
 * @param source - Source array (to merge from)
 * @returns New merged array with union strategy applied
 * @example
 * // Primitives: deduplication
 * getUnionArray([1, 2], [2, 3]) // [1, 2, 3]
 * // Objects: index-based merge
 * getUnionArray([{ a: 1 }], [{ b: 2 }]) // [{ a: 1, b: 2 }]
 */
export function getUnionArray<T>(target: T[], source: T[]): T[] {
  const result: T[] = [...target];
  const seenPrimitives = new Set<T>();

  // Collect primitives from target to avoid duplicates
  for (const item of target) {
    if (!isPlainObject(item)) {
      seenPrimitives.add(item);
    }
  }

  // Merge source into result
  for (let i = 0; i < source.length; i++) {
    const sourceItem = source[i];

    if (i < result.length) {
      const targetItem = result[i];

      // Both are plain objects: merge by index
      if (isPlainObject(sourceItem) && isPlainObject(targetItem)) {
        result[i] = { ...targetItem, ...sourceItem } as T;
      }
      // Source is plain object, target is not: replace
      else if (isPlainObject(sourceItem)) {
        result[i] = sourceItem;
      }
      // Source is primitive: append if not seen
      else if (!seenPrimitives.has(sourceItem)) {
        seenPrimitives.add(sourceItem);
        result.push(sourceItem);
      }
    } else {
      // Beyond target length: always append objects, append primitives if new
      if (isPlainObject(sourceItem)) {
        result.push(sourceItem);
      } else if (!seenPrimitives.has(sourceItem)) {
        seenPrimitives.add(sourceItem);
        result.push(sourceItem);
      }
    }
  }

  return result;
}
