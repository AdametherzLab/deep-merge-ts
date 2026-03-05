# deep-merge-ts

[![CI](https://github.com/AdametherzLab/deep-merge-ts/actions/workflows/ci.yml/badge.svg)](https://github.com/AdametherzLab/deep-merge-ts/actions) [![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

# 🧩 deep-merge-ts

A rock-solid TypeScript deep merge utility that recursively merges objects with full control over array handling and circular reference safety. No dependencies, just pure TypeScript power.

## Features

- 🔀 **Multiple Array Strategies** — Choose how to handle arrays: concatenate, replace, or union (dedupe)
- 🔄 **Circular Reference Safe** — Handles objects that reference themselves without infinite loops
- 🛡️ **Type-Safe Generics** — Full TypeScript inference with strict mode support
- ⚡ **Zero Dependencies** — Lightweight, fast, and no external packages needed
- 🎯 **Custom Merge Functions** — Plug in your own merge logic for specific keys

## Installation

```bash
# npm
npm install @adametherzlab/deep-merge-ts

# bun
bun add @adametherzlab/deep-merge-ts

# yarn
yarn add @adametherzlab/deep-merge-ts

# pnpm
pnpm add @adametherzlab/deep-merge-ts
```

## Quick Start

```typescript
// REMOVED external import: import { deepMerge } from "@adametherzlab/deep-merge-ts";

const target = { name: "Alice", settings: { theme: "dark" } };
const source = { age: 30, settings: { theme: "light", notifications: true } };

const result = deepMerge(target, source);
// result: { name: "Alice", age: 30, settings: { theme: "light", notifications: true } }
```

## API Reference

### `deepMerge<T, U>(target: T, source: U, options?: MergeOptions): T & U`

**Parameters:**
- `target: T` — The target object to merge into
- `source: U` — The source object to merge from  
- `options?: MergeOptions` — Optional merge configuration

**Returns:** `T & U` — Merged result of both objects

**Example:**
```typescript
const result = deepMerge({ a: 1 }, { b: 2 });
// result: { a: 1, b: 2 }
```

---

### `MergeOptions`

| Property | Type | Description |
|----------|------|-------------|
| `arrayStrategy` | `ArrayMergeStrategy` | How to merge arrays: `"concat"` (default), `"replace"`, or `"union"` |
| `customMerge` | `CustomMerge<T>` | Custom merge function for specific keys |

**Example:**
```typescript
const options: MergeOptions = {
  arrayStrategy: "union",
  customMerge: (target, source, key) => {
    if (key === "tags") return deepMerge(target, source, { arrayStrategy: "union" });
    return undefined; // use default
  }
};
```

---

### `ArrayMergeStrategy`

Type alias for array merge behavior: `"concat" | "replace" | "union"`

- `"concat"` — Concatenate arrays, preserving duplicates (default)
- `"replace"` — Use source array entirely, discarding target
- `"union"` — Merge arrays, removing duplicates

---

### `CustomMerge<T>`

```typescript
type CustomMerge<T> = (
  target: unknown,
  source: unknown,
  key: string
) => T | undefined;
```

Return `undefined` to use default merging behavior.

---

### `isPlainObject(value: unknown): value is Record<string, unknown>`

**Example:**
```typescript
isPlainObject({}) // true
isPlainObject({ a: 1 }) // true
isPlainObject([]) // false
isPlainObject(null) // false
isPlainObject(new Date()) // false
```

---

### `isArray(value: unknown): value is unknown[]`

**Example:**
```typescript
isArray([]) // true
isArray([1, 2, 3]) // true
isArray({}) // false
```

---

### `shallowClone<T extends Record<string, unknown>>(obj: T): T`

**Example:**
```typescript
const original = { a: 1, b: { c: 2 } };
const clone = shallowClone(original);
clone.b.c = 3;
original.b.c // 2 (unchanged)
```

---

### `createCircularRefMap(): Map<object, unknown>`

**Example:**
```typescript
const refMap = createCircularRefMap();
const obj = { a: 1 };
refMap.set(obj, "circular");
```

---

### `getUnionArray<T>(target: T[], source: T[]): T[]`

**Example:**
```typescript
// Primitives: deduplication
getUnionArray([1, 2], [2, 3]) // [1, 2, 3]

// Objects: index-based merge
getUnionArray([{ a: 1 }], [{ b: 2 }]) // [{ a: 1, b: 2 }]
```

---

### `Primitive`

Type representing all JavaScript primitive values: `string | number | boolean | null | undefined | symbol | bigint`

---

## Advanced Usage

### Array Strategy Examples

**Concat Strategy (default):**
```typescript
const result = deepMerge(
  { tags: ["a", "b"] },
  { tags: ["b", "c"] },
  { arrayStrategy: "concat" }
);
// result: { tags: ["a", "b", "b", "c"] }
```

**Replace Strategy:**
```typescript
const result = deepMerge(
  { tags: ["a", "b"] },
  { tags: ["b", "c"] },
  { arrayStrategy: "replace" }
);
// result: { tags: ["b", "c"] }
```

**Union Strategy:**
```typescript
const result = deepMerge(
  { tags: ["a", "b"] },
  { tags: ["b", "c"] },
  { arrayStrategy: "union" }
);
// result: { tags: ["a", "b", "c"] }
```

### Circular Reference Handling

```typescript
const circularObj: Record<string, unknown> = { value: 1 };
circularObj.self = circularObj; // circular reference!

const result = deepMerge({ other: "data" }, circularObj);
// Safely handles without infinite recursion
// result: { other: "data", value: 1, self: [Circular] }
```

### Type-Safe Generic Usage

```typescript
interface User {
  name: string;
  age: number;
  preferences: {
    theme: "light" | "dark";
    notifications: boolean;
  };
}

interface UserUpdate {
  age?: number;
  preferences?: {
    theme?: "light" | "dark";
    notifications?: boolean;
  };
}

const currentUser: User = {
  name: "Alice",
  age: 25,
  preferences: { theme: "dark", notifications: true }
};

const updates: UserUpdate = {
  age: 26,
  preferences: { theme: "light" }
};

const updatedUser = deepMerge(currentUser, updates);
// TypeScript infers: User
// result: { name: "Alice", age: 26, preferences: { theme: "light", notifications: true } }
```

### Custom Merge Function

```typescript
const result = deepMerge(
  { config: { debug: false, timeout: 1000 } },
  { config: { debug: true } },
  {
    customMerge: (target, source, key) => {
      if (key === "config") {
        // Custom logic: only update existing keys, don't add new ones
        const t = target as Record<string, unknown>;
        const s = source as Record<string, unknown>;
        return Object.keys(t).reduce((acc, k) => {
          if (k in s) acc[k] = s[k];
          else acc[k] = t[k];
          return acc;
        }, {} as Record<string, unknown>);
      }
      return undefined; // use default behavior
    }
  }
);
// result: { config: { debug: true, timeout: 1000 } }
```

## Limitations

- **Class Instances** — Only plain objects are merged. Class instances, `Date`, `Map`, `Set`, `RegExp`, and other built-in objects are treated as primitives and replaced entirely.
- **Non-Enumerable Properties** — Only enumerable own properties are merged. Properties defined with `Object.defineProperty` that are non-enumerable will be ignored.
- **Symbol Keys** — Object keys that are Symbols are not currently merged. Only string keys are handled.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

## License

MIT (c) [AdametherzLab](https://github.com/AdametherzLab)