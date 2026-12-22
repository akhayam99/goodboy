import { ANOTHER_ACTION_RUNNING } from '../../actions/anotherActionRunning';
import { bindTarget } from '../../actions/registry';
import type { ActionDefinition, ObjectTarget, ResolvedAction } from '../../actions/types';
import type { AppStore } from '../../../store/store';
import type { ArgSchema } from '../argSchema';
import type { CommandEffect } from '../commandEffect';
import type { CommandPage } from '../commandPage';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import { eraseCommand } from '../eraseCommand';
import type { ResolvedArgs } from '../resolvedArgs';
import type { TouchedId } from '../stepOutcome';
import type { AnyVoiceCommand, CommandReadParams } from '../voiceCommand';

type ArgsParams<A> = {
  readonly args: A;
};

type InverseParams<A> = ArgsParams<A> & {
  readonly before: AppStore;
};

type TargetParams<A> = {
  readonly args: A;
  readonly state: AppStore;
};

type Params<A> = {
  readonly actions: ReadonlyArray<ActionDefinition<never>>;
  readonly actionId: string;
  readonly area: string;
  readonly page: CommandPage;
  readonly args: ArgSchema<A>;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly target: (params: TargetParams<A>) => ObjectTarget | null;
  readonly describe: (params: CommandReadParams<A>) => string;
  readonly touched: (params: ArgsParams<A>) => ReadonlyArray<TouchedId>;
  readonly inverseArgs?: (params: InverseParams<A>) => ResolvedArgs | null;
  readonly choice?: (params: TargetParams<A>) => string | null;
  readonly unchanged?: string;
  readonly restoredText?: string;
  readonly keptNoun?: string;
};

type ResolvedParams = {
  readonly state: AppStore;
  readonly target: ObjectTarget | null;
  readonly actionId: string;
};

const GONE = "That isn't available right now.";

const NO_OPTION = "That option isn't available.";

const resolvedOf = ({ state, target, actionId }: ResolvedParams): ResolvedAction | null =>
  target === null
    ? null
    : (bindTarget({ state, target })
        ?.resolve({ isForRun: true })
        .find((candidate) => candidate.id === actionId) ?? null);

export const commandFromAction = <A>({
  actions,
  actionId,
  area,
  page,
  args,
  effect,
  risk = 'read',
  undo,
  phrases,
  target,
  describe,
  touched,
  inverseArgs,
  choice,
  unchanged,
  restoredText,
  keptNoun,
}: Params<A>): AnyVoiceCommand => {
  const action = actions.find((candidate) => candidate.id === actionId);
  if (action === undefined) {
    throw new Error(`unknown registry action ${actionId}`);
  }
  return eraseCommand<A>({
    command: {
      id: actionId,
      area,
      page,
      args,
      effect,
      risk,
      undo,
      phrases,
      ...(restoredText === undefined ? {} : { restoredText }),
      ...(keptNoun === undefined ? {} : { keptNoun }),
      source: {
        kind: 'action',
        actionId,
        traits: {
          group: action.group,
          hasConfirm: action.confirm !== undefined,
          isUndoable: action.isUndoable === true,
        },
      },
      pre: ({ args: given, state }) => {
        const resolved = resolvedOf({ state, target: target({ args: given, state }), actionId });
        if (resolved === null) {
          return { reason: GONE };
        }
        if (resolved.blockedReason !== null) {
          return { reason: resolved.blockedReason };
        }
        if (
          choice !== undefined &&
          resolved.choices !== null &&
          !resolved.choices.some((candidate) => candidate.id === choice({ args: given, state }))
        ) {
          return { reason: NO_OPTION };
        }
        return null;
      },
      ...(action.confirm === undefined
        ? {}
        : {
            confirmNow: ({ args: given, state }: CommandReadParams<A>) => {
              const confirm = resolvedOf({
                state,
                target: target({ args: given, state }),
                actionId,
              })?.confirm;
              return confirm == null ? null : { text: confirm.title, verb: confirm.confirmLabel };
            },
          }),
      describe,
      run: async ({ args: given, env }) => {
        const state = env.getState();
        const resolved = target({ args: given, state });
        const bound = resolved === null ? null : bindTarget({ state, target: resolved });
        if (bound === null) {
          return { isOk: false, reason: GONE };
        }
        const inverse = inverseArgs?.({ args: given, before: state }) ?? null;
        let outcome: Awaited<ReturnType<typeof bound.run>>;
        try {
          outcome = await bound.run({
            actionId,
            env,
            choice: choice?.({ args: given, state }) ?? null,
          });
        } catch (error) {
          if (error instanceof Error && error.message === ANOTHER_ACTION_RUNNING) {
            return { isOk: false, reason: ANOTHER_ACTION_RUNNING };
          }
          throw error;
        }
        return outcome === 'done'
          ? {
              isOk: true,
              touched: touched({ args: given }),
              ...(inverse === null ? {} : { inverse: { args: inverse } }),
            }
          : { isOk: false, reason: unchanged ?? 'Nothing changed.' };
      },
    },
  });
};
