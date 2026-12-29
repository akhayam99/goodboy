import type { PermissionRulePattern } from '@goodboy/types';
import { askedPathOf } from './askedPathOf';
import { isPlainRelativePath } from './isPlainRelativePath';
import { rulePathOf } from './rulePathOf';

type Params = {
  readonly pattern: PermissionRulePattern;
  readonly toolName: string;
  readonly input: unknown;
};

const SEARCH_TOOLS: ReadonlySet<string> = new Set(['Grep', 'Glob']);

export const holdsUnplacedPath = ({ pattern, toolName, input }: Params): boolean => {
  const path = askedPathOf({ toolName, input });
  const isOfTool =
    pattern.tool === toolName || (pattern.tool === 'Read' && SEARCH_TOOLS.has(toolName));
  const hasPath = (pattern.argsMatcher ?? '') !== '';
  const isUnplaced =
    path !== null &&
    rulePathOf({ path, isWindows: true }) === null &&
    !isPlainRelativePath({ path });
  return isOfTool && hasPath && isUnplaced;
};
