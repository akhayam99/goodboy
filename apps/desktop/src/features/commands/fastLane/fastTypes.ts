import type { ArgKind } from '../argKind';
import type { CommandPhrases } from '../commandPhrases';
import type { PlanInputStep } from '../plan';
import type { RawArgs } from '../rawArgs';

export type FastEntry = {
  readonly commandId: string;
  readonly phrases: CommandPhrases;
  readonly fixed?: RawArgs;
  readonly aliases?: { readonly [slot: string]: string };
  readonly isDerived?: boolean;
  readonly isLeadKept?: boolean;
};

export type Token = {
  readonly key: string;
  readonly lower: string;
  readonly start: number;
  readonly end: number;
  readonly isBreak: boolean;
};

export type PatternPart =
  | { readonly kind: 'word'; readonly key: string }
  | { readonly kind: 'slot'; readonly name: string };

export type CompiledPattern = {
  readonly commandId: string;
  readonly parts: ReadonlyArray<PatternPart>;
  readonly wordCount: number;
  readonly fixed: RawArgs;
  readonly slotKinds: { readonly [name: string]: ArgKind };
  readonly maxSlotWords: number;
  readonly isLeadKept: boolean;
};

export type SlotRange = {
  readonly name: string;
  readonly from: number;
  readonly to: number;
};

export type FastIndex = ReadonlyMap<string, ReadonlyArray<CompiledPattern>>;

export type FastGroup = ReadonlyArray<PlanInputStep>;

export type FastVerdict =
  | { readonly kind: 'none' }
  | { readonly kind: 'multi' }
  | { readonly kind: 'match'; readonly groups: ReadonlyArray<FastGroup> };
