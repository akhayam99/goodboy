import type { CompiledPattern, SlotRange, Token } from './fastTypes';

type Params = {
  readonly pattern: CompiledPattern;
  readonly tokens: ReadonlyArray<Token>;
};

export const matchPattern = ({ pattern, tokens }: Params): ReadonlyArray<SlotRange> | null => {
  const slots: SlotRange[] = [];
  const { parts } = pattern;
  let at = 0;
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part === undefined) {
      return null;
    }
    if (part.kind === 'word') {
      if (tokens[at]?.key !== part.key) {
        return null;
      }
      at += 1;
      continue;
    }
    if (at >= tokens.length) {
      return null;
    }
    const next = parts[index + 1];
    if (next === undefined || next.kind === 'slot') {
      slots.push({ name: part.name, from: at, to: tokens.length - 1 });
      at = tokens.length;
      continue;
    }
    let stop = -1;
    for (let probe = at + 1; probe < tokens.length; probe += 1) {
      if (tokens[probe]?.key === next.key) {
        stop = probe;
        break;
      }
    }
    if (stop === -1) {
      return null;
    }
    slots.push({ name: part.name, from: at, to: stop - 1 });
    at = stop;
  }
  return at === tokens.length ? slots : null;
};
