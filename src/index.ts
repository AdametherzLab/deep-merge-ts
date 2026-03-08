import type { Primitive } from "./utils";
import { deepMerge } from "./merge";
import {
  isPlainObject,
  isArray,
  shallowClone,
  createCircularRefMap,
  getUnionArray,
} from "./utils";
import type {
  ArrayMergeStrategy,
  CustomMerge,
  MergeOptions,
} from "./types";

export { deepMerge };

export type { ArrayMergeStrategy, CustomMerge, MergeOptions };

export type { Primitive };

export {
  isPlainObject,
  isArray,
  shallowClone,
  createCircularRefMap,
  getUnionArray,
};
