export { PermissionEngine, type PermissionEngineDeps } from './engine';
export { formatToolPattern, parseToolPattern, type ToolMatcher } from './matcher';
export { ruleRefusalOf } from './ruleRefusalOf';
export { exactGrantOf } from './exactGrantOf';
export { onceReachOf, type OnceReach } from './onceReachOf';
export { buildClaudeFlags, type ClaudeFlagSet } from './claude-flags';
export {
  modeSupportFor,
  resolveModeFor,
  type ModeSupport,
  type ModeSupportLevel,
} from './modeSupport';
export { stricterModeOf } from './stricterModeOf';
export {
  actionNounOf,
  commandPrefix,
  isFilePathTool,
  oncePatternText,
  prefixRuleFor,
  toolClassOf,
  type ActionTarget,
  type PrefixRule,
  type ToolClass,
} from './permissionActionPatterns';
