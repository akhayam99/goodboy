import { bindTarget } from '../../actions/registry';
import type { ActionDefinition, ObjectTarget, ResolvedAction } from '../../actions/types';
import type { AppStore } from '../../../store/store';
import type { ArgSchema } from '../argSchema';
import type { CommandEffect } from '../commandEffect';
import type { CommandPage } from '../commandPage';
import type { CommandUndo } from '../commandUndo';
import { eraseCommand } from '../eraseCommand';
import type { TouchedId } from '../stepOutcome';
import type { AnyVoiceCommand, CommandReadParams } from '../voiceCommand';

type ArgsParams<A> = {
  readonly args: A;
};

type Params<A> = {
  readonly actions: ReadonlyArray<ActionDefinition<never>>;
  readonly actionId: string;
  readonly area: string;
  readonly page: CommandPage;
  readonly args: ArgSchema<A>;
  readonly effect: CommandEffect;
  readonly undo: CommandUndo;
  readonly target: (params: ArgsParams<A>) => ObjectTarget;
  readonly describe: (params: CommandReadParams<A>) => string;
  readonly touched: (params: ArgsParams<A>) => ReadonlyArray<TouchedId>;
  readonly choice?: (params: ArgsParams<A>) => string | null;
  readonly restoredText?: string;
  readonly keptNoun?: string;
};

type ResolvedParams = {
  readonly state: AppStore;
  readonly target: ObjectTarget;
  readonly actionId: string;
};

const GONE = "That isn't available right now.";

const resolvedOf = ({ state, target, actionId }: ResolvedParams): ResolvedAction | null =>
  bindTarget({ state, target })
    ?.resolve()
    .find((candidate) => candidate.id === actionId) ?? null;

export const commandFromAction = <A>({
  actions,
  actionId,
  area,
  page,
  args,
  effect,
  undo,
  target,
  describe,
  touched,
  choice,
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
      risk: 'read',
      undo,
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
        const resolved = resolvedOf({ state, target: target({ args: given }), actionId });
        if (resolved === null) {
          return { reason: GONE };
        }
        return resolved.blockedReason === null ? null : { reason: resolved.blockedReason };
      },
      confirmNow: ({ args: given, state }) => {
        const confirm = resolvedOf({ state, target: target({ args: given }), actionId })?.confirm;
        return confirm == null ? null : { text: confirm.title, verb: confirm.confirmLabel };
      },
      describe,
      run: async ({ args: given, env }) => {
        const bound = bindTarget({ state: env.getState(), target: target({ args: given }) });
        if (bound === null) {
          return { isOk: false, reason: GONE };
        }
        const outcome = await bound.run({
          actionId,
          env,
          choice: choice?.({ args: given }) ?? null,
        });
        return outcome === 'done'
          ? { isOk: true, touched: touched({ args: given }) }
          : { isOk: false, reason: 'Nothing changed.' };
      },
    },
  });
};
