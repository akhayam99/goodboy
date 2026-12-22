import { useCallback, useMemo } from 'react';
import { runObjectActionShown } from '../../../../actions/runObjectActionShown';
import type { ActionEnv, ObjectTarget } from '../../../../actions/types';
import { useObjectActions } from '../../../../actions/useObjectActions';
import { choiceEntries } from '../../../sources/choiceEntries';
import { liveAgentVerbs } from '../../../sources/liveAgentEntries';
import { verbEntries, type VerbSelectParams } from '../../../sources/verbEntries';
import type { SessionPalette } from '../../../hooks/useSessionPalette';
import type { PaletteEntry } from '../../../types';
import type { CommandsLevel } from '../CommandsLevel';

type Params = {
  readonly env: ActionEnv;
  readonly scopeTarget: ObjectTarget | null;
  readonly scopeNoun: string;
  readonly parentTarget: ObjectTarget | null;
  readonly level: CommandsLevel | null;
  readonly palette: SessionPalette | null;
  readonly isAgentScope: boolean;
  readonly isPullRequestScope: boolean;
};

type CommandVerbs = {
  readonly scopeVerbs: ReadonlyArray<PaletteEntry>;
  readonly parentVerbs: ReadonlyArray<PaletteEntry>;
  readonly levelVerbs: ReadonlyArray<PaletteEntry>;
  readonly levelChoices: ReadonlyArray<PaletteEntry>;
  readonly liveVerbs: ReadonlyArray<PaletteEntry>;
  readonly pullRequestVerbs: ReadonlyArray<PaletteEntry>;
  readonly taskVerbs: ReadonlyArray<PaletteEntry>;
};

type RunVerbParams = {
  readonly target: ObjectTarget;
  readonly actionId: string;
};

export const useCommandVerbs = ({
  env,
  scopeTarget,
  scopeNoun,
  parentTarget,
  level,
  palette,
  isAgentScope,
  isPullRequestScope,
}: Params): CommandVerbs => {
  const liveTarget = isAgentScope ? null : (palette?.liveAgent?.target ?? null);
  const pullRequestTarget = isPullRequestScope ? null : (palette?.pullRequest ?? null);
  const taskTarget = palette?.task ?? null;
  const scopeActions = useObjectActions({ target: scopeTarget, env });
  const parentActions = useObjectActions({ target: parentTarget, env });
  const levelActions = useObjectActions({ target: level?.target ?? null, env });
  const taskActions = useObjectActions({ target: taskTarget, env });
  const liveActions = useObjectActions({ target: liveTarget, env });
  const pullRequestActions = useObjectActions({ target: pullRequestTarget, env });

  const runVerb = useCallback(
    ({ target, actionId }: RunVerbParams) => {
      void runObjectActionShown({ target, actionId, env });
    },
    [env],
  );

  const scopeVerbs = useMemo(
    () =>
      scopeTarget === null
        ? []
        : verbEntries({
            target: scopeTarget,
            actions: scopeActions.actions,
            isScope: true,
            noun: scopeNoun,
            select: ({ action }: VerbSelectParams) =>
              runVerb({ target: scopeTarget, actionId: action.id }),
          }),
    [scopeTarget, scopeActions.actions, scopeNoun, runVerb],
  );

  const parentVerbs = useMemo(() => {
    if (parentTarget === null) {
      return [];
    }
    const scopeLabels = new Set(scopeVerbs.map((entry) => entry.label));
    return verbEntries({
      target: parentTarget,
      actions: parentActions.actions,
      isScope: false,
      noun: parentActions.noun ?? '',
      select: ({ action }: VerbSelectParams) =>
        runVerb({ target: parentTarget, actionId: action.id }),
    }).filter((entry) => !scopeLabels.has(entry.label));
  }, [parentTarget, parentActions.actions, parentActions.noun, scopeVerbs, runVerb]);

  const levelVerbs = useMemo(() => {
    const target = level?.target ?? null;
    return target === null
      ? []
      : verbEntries({
          target,
          actions: levelActions.actions,
          isScope: false,
          noun: levelActions.noun ?? '',
          select: ({ action }: VerbSelectParams) => runVerb({ target, actionId: action.id }),
        });
  }, [level, levelActions.actions, levelActions.noun, runVerb]);

  const levelChoices = useMemo(() => {
    const target = level?.target ?? null;
    return level === null || level.choicesOf === null || target === null
      ? []
      : choiceEntries({
          target,
          action: level.choicesOf,
          select: ({ choice }) => {
            void runObjectActionShown({
              target,
              actionId: level.choicesOf?.id ?? '',
              env,
              choice,
            });
          },
        });
  }, [level, env]);

  const liveVerbs = useMemo(
    () =>
      liveTarget === null || palette?.liveAgent == null
        ? []
        : liveAgentVerbs({
            verbs: verbEntries({
              target: liveTarget,
              actions: liveActions.actions,
              isScope: true,
              noun: liveActions.noun ?? '',
              select: ({ action }: VerbSelectParams) =>
                runVerb({ target: liveTarget, actionId: action.id }),
            }),
            name: palette.liveAgent.role,
            title: palette.liveAgent.name,
          }),
    [liveTarget, liveActions.actions, liveActions.noun, palette?.liveAgent, runVerb],
  );

  const pullRequestVerbs = useMemo(
    () =>
      pullRequestTarget === null
        ? []
        : verbEntries({
            target: pullRequestTarget,
            actions: pullRequestActions.actions,
            isScope: false,
            noun: 'pull request',
            select: ({ action }: VerbSelectParams) =>
              runVerb({ target: pullRequestTarget, actionId: action.id }),
          }),
    [pullRequestTarget, pullRequestActions.actions, runVerb],
  );

  const taskVerbs = useMemo(
    () =>
      taskTarget === null
        ? []
        : verbEntries({
            target: taskTarget,
            actions: taskActions.actions.filter((action) => action.id === 'task.moveTo'),
            isScope: false,
            noun: 'issue',
            select: ({ action }: VerbSelectParams) =>
              runVerb({ target: taskTarget, actionId: action.id }),
          }),
    [taskTarget, taskActions.actions, runVerb],
  );

  return {
    scopeVerbs,
    parentVerbs,
    levelVerbs,
    levelChoices,
    liveVerbs,
    pullRequestVerbs,
    taskVerbs,
  };
};
