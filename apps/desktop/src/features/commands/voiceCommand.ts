import type { ActionEnv } from '../actions/types';
import type { AppStore } from '../../store/store';
import type { ArgSchema } from './argSchema';
import type { Blocked } from './blocked';
import type { CommandEffect } from './commandEffect';
import type { CommandId } from './commandId';
import type { CommandPage } from './commandPage';
import type { CommandPhrases } from './commandPhrases';
import type { CommandRisk } from './commandRisk';
import type { CommandSource } from './commandSource';
import type { CommandUndo } from './commandUndo';
import type { ConfirmPrompt } from './confirmPrompt';
import type { ControlKind } from './controlKind';
import type { ResolvedArgs } from './resolvedArgs';
import type { StepOutcome } from './stepOutcome';

export type CommandReadParams<A> = {
  readonly args: A;
  readonly state: AppStore;
};

export type CommandPreParams<A> = CommandReadParams<A> & {
  readonly said?: string | undefined;
};

type CommandSaidParams<A> = CommandReadParams<A> & {
  readonly said: string;
};

export type CommandRunParams<A> = {
  readonly args: A;
  readonly env: ActionEnv;
  readonly seen?: ResolvedArgs;
  readonly key?: string;
};

export type PrepareParams = {
  readonly env: ActionEnv;
};

export type VoiceCommand<A> = {
  readonly id: CommandId;
  readonly area: string;
  readonly page: CommandPage;
  readonly args: ArgSchema<A>;
  readonly effect: CommandEffect;
  readonly risk: CommandRisk;
  readonly undo: CommandUndo;
  readonly source: CommandSource;
  readonly verb?: string;
  readonly control?: ControlKind;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly keptNoun?: string;
  readonly canRunWhenSaid?: boolean;
  readonly isHeldKeyOnly?: boolean;
  readonly canRunAfterOutsideText?: boolean;
  readonly isHeldAfterOutsideText?: boolean;
  readonly pre: (params: CommandPreParams<A>) => Blocked | null;
  readonly movesTo?: (params: CommandReadParams<A>) => CommandId | null;
  readonly isLeaving?: (params: CommandReadParams<A>) => boolean;
  readonly confirmNow?: (params: CommandReadParams<A>) => ConfirmPrompt | null;
  readonly isSaid?: (params: CommandSaidParams<A>) => boolean;
  readonly quote?: (params: CommandReadParams<A>) => string | null;
  readonly seen?: (params: CommandReadParams<A>) => ResolvedArgs;
  readonly prepare?: (params: PrepareParams) => Promise<void>;
  readonly describe: (params: CommandReadParams<A>) => string;
  readonly run: (params: CommandRunParams<A>) => Promise<StepOutcome>;
};

export type AnyVoiceCommand = VoiceCommand<ResolvedArgs>;
