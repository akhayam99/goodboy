import { ARTIFACT_KIND } from '../../actions/kinds/artifact';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { artifactTargetOf } from './artifactTargetOf';
import { artifactTitleOf } from './artifactTitleOf';

type ArtifactArg = {
  readonly artifact: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo?: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly unchanged?: string;
};

export const artifactActionCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo = 'none',
  phrases,
  restoredText,
  unchanged,
}: Params): AnyVoiceCommand =>
  commandFromAction<ArtifactArg>({
    actions: ARTIFACT_KIND.actions,
    actionId,
    area: 'documents',
    page: 'anywhere',
    args: { artifact: { kind: 'artifact' } },
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    target: ({ args, state }) => artifactTargetOf({ state, artifactId: args.artifact }),
    describe: ({ args, state }) =>
      `${verb} ${artifactTitleOf({ state, artifactId: args.artifact })}`,
    touched: ({ args }) => [{ kind: 'artifact', id: args.artifact }],
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(unchanged === undefined ? {} : { unchanged }),
  });
