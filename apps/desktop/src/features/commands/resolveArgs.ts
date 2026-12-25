import type { HandleTable } from '@goodboy/core/voice';
import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { ArgSpec } from './argSpec';
import type { CommandRisk } from './commandRisk';
import type { RawArgs } from './rawArgs';
import type { ResolvedArgs, ResolvedValue } from './resolvedArgs';
import type { Candidate, ScreenContext } from './plan';
import type { StepOutcome } from './stepOutcome';

export type ResolveRequest = {
  readonly schema: { readonly [name: string]: ArgSpec };
  readonly raw: RawArgs;
  readonly picked: ResolvedArgs;
  readonly outcomes: ReadonlyArray<StepOutcome | null>;
  readonly screen: ScreenContext;
  readonly risk: CommandRisk;
  readonly state: AppStore;
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
  readonly handles?: HandleTable<ResolvedValue>;
};

export type ResolveResult =
  | {
      readonly kind: 'resolved';
      readonly args: ResolvedArgs;
      readonly fromEarlier?: ReadonlyArray<string>;
    }
  | {
      readonly kind: 'clarify';
      readonly question: string;
      readonly argName: string;
      readonly candidates: ReadonlyArray<Candidate>;
      readonly more?: number;
      readonly isNear?: boolean;
    }
  | { readonly kind: 'notFound'; readonly reason: string };

export type ResolveArgs = (request: ResolveRequest) => Promise<ResolveResult>;
