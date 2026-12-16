import type { CommandId } from '../commandId';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { ResolvedArgs } from '../resolvedArgs';
import { riskOf } from '../riskOf';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand, CommandRunParams, PrepareParams } from '../voiceCommand';

type Params = {
  readonly id: CommandId;
  readonly verb: string;
  readonly phrases: CommandPhrases;
  readonly members: readonly [AnyVoiceCommand, ...ReadonlyArray<AnyVoiceCommand>];
};

type PickParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

const STRICTNESS: Readonly<Record<CommandRisk, number>> = {
  read: 0,
  reversible: 1,
  act: 2,
  confirm: 3,
};

export const frontCommand = ({ id, verb, phrases, members }: Params): AnyVoiceCommand => {
  const [first] = members;
  const strictest = members.reduce((worst, member) =>
    STRICTNESS[riskOf({ command: member })] > STRICTNESS[riskOf({ command: worst })]
      ? member
      : worst,
  );
  const pick = ({ args, state }: PickParams): AnyVoiceCommand | null =>
    members.find((member) => member.pre({ args, state }) === null) ?? null;
  const hasPrepare = members.some((member) => member.prepare !== undefined);
  const hasSeen = members.some((member) => member.seen !== undefined);
  return {
    id,
    area: first.area,
    page: first.page,
    args: first.args,
    effect: strictest.effect,
    risk: riskOf({ command: strictest }),
    undo: 'none',
    source: strictest.source,
    verb,
    phrases,
    pre: ({ args, state }) => (pick({ args, state }) === null ? first.pre({ args, state }) : null),
    confirmNow: ({ args, state }) => pick({ args, state })?.confirmNow?.({ args, state }) ?? null,
    ...(hasSeen
      ? {
          seen: ({ args, state }: PickParams) =>
            pick({ args, state })?.seen?.({ args, state }) ?? args,
        }
      : {}),
    ...(hasPrepare
      ? {
          prepare: async ({ env }: PrepareParams) => {
            for (const member of members) {
              await member.prepare?.({ env });
            }
          },
        }
      : {}),
    describe: ({ args, state }) => (pick({ args, state }) ?? first).describe({ args, state }),
    run: async ({ args, env, seen, key }: CommandRunParams<ResolvedArgs>) => {
      const member = pick({ args, state: env.getState() });
      if (member === null) {
        return { isOk: false, reason: "That isn't available right now." };
      }
      return member.run({
        args,
        env,
        ...(seen === undefined ? {} : { seen }),
        ...(key === undefined ? {} : { key }),
      });
    },
  };
};
