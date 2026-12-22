import type { PlanInputStep } from '../plan';
import type { RawArgs } from '../rawArgs';
import type { CompiledPattern, SlotRange, Token } from './fastTypes';
import { isOtherKindNoun } from './isOtherKindNoun';
import { trimEdges } from './trimEdges';

type Params = {
  readonly text: string;
  readonly tokens: ReadonlyArray<Token>;
  readonly pattern: CompiledPattern;
  readonly slots: ReadonlyArray<SlotRange>;
};

export type StepFromMatch =
  | { readonly kind: 'step'; readonly step: PlanInputStep }
  | { readonly kind: 'broken' }
  | { readonly kind: 'rejected' };

const BULK_WORDS: ReadonlySet<string> = new Set([
  'everything',
  'all',
  'tutto',
  'tutti',
  'tutte',
  'todo',
  'todos',
  'todas',
  'tout',
  'tous',
  'toutes',
  'alles',
  'alle',
]);

const PROGRAMS: ReadonlySet<string> = new Set([
  'cargo',
  'git',
  'go',
  'make',
  'node',
  'npm',
  'npx',
  'pnpm',
  'python',
  'yarn',
]);

export const stepFromMatch = ({ text, tokens, pattern, slots }: Params): StepFromMatch => {
  const args: { [name: string]: RawArgs[string] } = { ...pattern.fixed };
  for (const slot of slots) {
    const words = tokens.slice(slot.from, slot.to + 1);
    const first = words[0];
    const last = words.at(-1);
    if (first === undefined || last === undefined) {
      return { kind: 'rejected' };
    }
    const lead = pattern.isLeadKept ? tokens[slot.from - 1] : undefined;
    const value = trimEdges({ text: text.slice((lead ?? first).start, last.end) });
    if (value === '') {
      return { kind: 'rejected' };
    }
    if (pattern.slotKinds[slot.name] === 'text') {
      args[slot.name] = value;
      continue;
    }
    if (words.slice(0, -1).some((token) => token.isBreak)) {
      return { kind: 'broken' };
    }
    if (words.length > pattern.maxSlotWords || words.some((token) => BULK_WORDS.has(token.key))) {
      return { kind: 'rejected' };
    }
    const kind = pattern.slotKinds[slot.name];
    if (kind === 'script' && words.length > 1 && PROGRAMS.has(first.key)) {
      return { kind: 'rejected' };
    }
    if (kind !== undefined && isOtherKindNoun({ kind, keys: words.map((token) => token.key) })) {
      return { kind: 'rejected' };
    }
    args[slot.name] = { spoken: value };
  }
  return { kind: 'step', step: { commandId: pattern.commandId, args } };
};
