import type { ArgSchema } from '../argSchema';
import type { RawArgs } from '../rawArgs';
import type { ResolvedArgs } from '../resolvedArgs';
import type { ArgKind } from '../argKind';
import { objectKindOf } from '../resolve/objectKindOf';
import { foldOf } from './foldOf';
import type { CompiledPattern, PatternPart } from './fastTypes';

type Params = {
  readonly commandId: string;
  readonly text: string;
  readonly fixed: RawArgs;
  readonly aliases: { readonly [slot: string]: string };
  readonly schema: ArgSchema<ResolvedArgs>;
  readonly maxSlotWords: number;
  readonly isLeadKept: boolean;
};

const WORD = /[^\s'’]+/gu;

const CONTEXT_KINDS: ReadonlySet<ArgKind> = new Set<ArgKind>([
  'ask',
  'question',
  'lead',
  'reviewThread',
]);

type WordParams = {
  readonly word: string;
};

const isSlotWord = ({ word }: WordParams): boolean =>
  word.length > 2 && word.startsWith('{') && word.endsWith('}');

export const compilePattern = ({
  commandId,
  text,
  fixed,
  aliases,
  schema,
  maxSlotWords,
  isLeadKept,
}: Params): CompiledPattern | null => {
  const parts: PatternPart[] = [];
  const slotKinds: { [name: string]: ArgKind } = {};
  for (const word of text.split(' ')) {
    if (word === '') {
      continue;
    }
    if (isSlotWord({ word })) {
      const name = aliases[word.slice(1, -1)] ?? word.slice(1, -1);
      const spec = schema[name];
      const last = parts.at(-1);
      if (spec === undefined || last === undefined || last.kind === 'slot') {
        return null;
      }
      slotKinds[name] = spec.kind;
      parts.push({ kind: 'slot', name });
      continue;
    }
    for (const match of word.matchAll(WORD)) {
      const key = foldOf({ text: match[0] });
      if (key !== '') {
        parts.push({ kind: 'word', key });
      }
    }
  }
  const first = parts[0];
  if (first === undefined || first.kind !== 'word') {
    return null;
  }
  const wordCount = parts.filter((part) => part.kind === 'word').length;
  const defaults: { [name: string]: RawArgs[string] } = {};
  for (const [name, spec] of Object.entries(schema)) {
    const isGiven = slotKinds[name] !== undefined || fixed[name] !== undefined;
    if (!isGiven && spec.kind === 'session' && spec.isOptional !== true) {
      defaults[name] = { spoken: 'this' };
      continue;
    }
    const isRequiredObject =
      spec.isOptional !== true &&
      spec.isScreenDefault !== true &&
      objectKindOf({ kind: spec.kind }) !== null &&
      !CONTEXT_KINDS.has(spec.kind);
    if (!isGiven && isRequiredObject) {
      defaults[name] = { spoken: 'this' };
    }
  }
  return {
    commandId,
    parts,
    wordCount,
    fixed: { ...defaults, ...fixed },
    slotKinds,
    maxSlotWords,
    isLeadKept,
  };
};
