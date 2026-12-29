import { NO_ONCE_LIMITS, type PrefixRule } from '@goodboy/core/permissions';
import { askReader } from '../../../shared/platform/askReader';
import { openPermissionAsksOf } from '../../permissions/openPermissionAsksOf';
import type { PermissionDecision } from '../contract/decisions';
import { permissionHashOf } from '../actions/versions';
import { actionIdOf } from './actionIdOf';
import { phoneRequestOf } from './phoneRequestOf';
import { safeTextOf } from './safeTextOf';
import type { WorkspaceScope } from './workspaceScope';

type Params = {
  readonly scope: WorkspaceScope;
  readonly sessionId: string;
};

type RuleParams = {
  readonly rule: PrefixRule;
};

const patternTextOf = ({ rule }: RuleParams): string =>
  rule.pattern.argsMatcher == null
    ? rule.pattern.tool
    : `${rule.pattern.tool}(${rule.pattern.argsMatcher})`;

export const permissionDecisionOf = ({ scope, sessionId }: Params): PermissionDecision | null => {
  for (const agent of scope.agents[sessionId] ?? []) {
    const asks = openPermissionAsksOf({
      events: scope.transcripts[agent.id] ?? [],
      turnState: scope.turnStates[agent.id],
    });
    const ask = asks[0];
    if (ask === undefined) {
      continue;
    }
    const folder = scope.runFolders?.[agent.id] ?? null;
    const limits = scope.onceLimits?.[agent.id] ?? NO_ONCE_LIMITS;
    const inputHash = permissionHashOf({
      toolName: ask.toolName,
      input: ask.input,
      folder: folder?.path,
      limits,
    });
    const rule = askReader().prefixRuleFor({ toolName: ask.toolName, input: ask.input });
    const command = phoneRequestOf({
      toolName: ask.toolName,
      input: ask.input,
      folder,
      limits,
    }).text;
    return {
      kind: 'permission',
      actionId: actionIdOf({
        kind: 'answerPermission',
        objectId: ask.toolUseId,
        version: inputHash,
      }),
      agentId: agent.id,
      requestId: ask.toolUseId,
      inputHash,
      toolName: safeTextOf({ text: ask.toolName, max: 80 }),
      inputSummary: safeTextOf({ text: command, max: 160 }),
      command,
      alwaysRule: {
        scope: 'workspace',
        label: safeTextOf({ text: rule.label, max: 160 }),
        pattern: safeTextOf({ text: patternTextOf({ rule }), max: 200 }),
      },
    };
  }
  return null;
};
