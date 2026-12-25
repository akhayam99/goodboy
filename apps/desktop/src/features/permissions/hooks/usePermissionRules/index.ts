import { toError } from '../../../../shared/utils/toError';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ruleRefusalOf } from '@goodboy/core/permissions';
import type { PermissionRule, WorkspaceId } from '@goodboy/types';
import {
  invokePermissionRuleDelete,
  invokePermissionRuleList,
  invokePermissionRuleUpsert,
} from '../../permissions';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type NewRule = {
  readonly decision: 'allow' | 'deny';
  readonly command: string;
  readonly where: 'workspace' | 'global';
};

export type PermissionRules = {
  readonly rules: ReadonlyArray<PermissionRule>;
  readonly isLoading: boolean;
  readonly error: Error | null;
  readonly retry: () => void;
  readonly remove: (rule: PermissionRule) => Promise<void>;
  readonly add: (rule: NewRule) => Promise<void>;
  readonly restore: (rule: PermissionRule) => Promise<void>;
};

export const usePermissionRules = ({ workspaceId }: Params): PermissionRules => {
  const [rules, setRules] = useState<ReadonlyArray<PermissionRule>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const generation = useRef(0);

  const load = useCallback(async () => {
    generation.current += 1;
    const active = generation.current;
    setIsLoading(true);
    setError(null);
    try {
      const [workspaceRules, globalRules] = await Promise.all([
        invokePermissionRuleList({ scope: 'workspace', workspaceId }),
        invokePermissionRuleList({ scope: 'global' }),
      ]);
      if (generation.current !== active) {
        return;
      }
      setRules([...workspaceRules, ...globalRules]);
    } catch (value) {
      if (generation.current !== active) {
        return;
      }
      setError(toError({ value }));
    } finally {
      if (generation.current === active) {
        setIsLoading(false);
      }
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
    return () => {
      generation.current += 1;
    };
  }, [load]);

  const retry = useCallback(() => {
    void load();
  }, [load]);

  const remove = useCallback(async (rule: PermissionRule) => {
    await invokePermissionRuleDelete({ id: rule.id });
    setRules((current) => current.filter((candidate) => candidate.id !== rule.id));
  }, []);

  const add = useCallback(
    async ({ decision, command, where }: NewRule) => {
      const patternArgsMatcher = `${command.trim()} *`;
      const refusal = ruleRefusalOf({
        pattern: { tool: 'Bash', argsMatcher: patternArgsMatcher },
        decision,
      });
      if (refusal !== null) {
        throw new Error(refusal);
      }
      const created = await invokePermissionRuleUpsert({
        scope: where,
        ...(where === 'workspace' ? { workspaceId } : {}),
        patternTool: 'Bash',
        patternArgsMatcher,
        decision,
        priority: 100,
      });
      setRules((current) => [created, ...current.filter((rule) => rule.id !== created.id)]);
    },
    [workspaceId],
  );

  const restore = useCallback(async (rule: PermissionRule) => {
    const restored = await invokePermissionRuleUpsert({
      id: rule.id,
      scope: rule.scope,
      ...(rule.workspaceId === undefined ? {} : { workspaceId: rule.workspaceId }),
      ...(rule.sessionId === undefined ? {} : { sessionId: rule.sessionId }),
      patternTool: rule.pattern.tool,
      ...(rule.pattern.argsMatcher === undefined
        ? {}
        : { patternArgsMatcher: rule.pattern.argsMatcher }),
      decision: rule.decision,
      priority: rule.priority,
    });
    setRules((current) => [
      restored,
      ...current.filter((candidate) => candidate.id !== restored.id),
    ]);
  }, []);

  return { rules, isLoading, error, retry, remove, add, restore };
};
