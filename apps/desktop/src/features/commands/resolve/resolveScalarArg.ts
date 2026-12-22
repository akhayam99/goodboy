import type { ScalarArgKind } from './scalarArgKinds';
import type { RawArg } from '../rawArgs';
import type { ArgResult } from './argResult';
import { numberOfWords } from './numberOfWords';
import { withoutMoneyWords } from './withoutMoneyWords';

type Params = {
  readonly kind: ScalarArgKind;
  readonly raw: RawArg;
};

type NumberParams = {
  readonly text: string;
};

const plainNumberOf = ({ text }: NumberParams): number | null => {
  const trimmed = text.trim();
  const plain = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(plain)) {
    return plain;
  }
  return numberOfWords({ text: trimmed });
};

export const resolveScalarArg = ({ kind, raw }: Params): ArgResult => {
  if (typeof raw === 'object' && 'from' in raw) {
    return { kind: 'notFound', reason: `A step can't hand over a ${kind}.` };
  }
  if (typeof raw === 'object' && 'handle' in raw) {
    return { kind: 'notFound', reason: `A handle can't stand for a ${kind}.` };
  }
  const text = typeof raw === 'object' ? raw.spoken : String(raw);
  if (kind !== 'number' && kind !== 'money') {
    return { kind: 'value', value: text };
  }
  if (typeof raw === 'number') {
    return { kind: 'value', value: raw };
  }
  const value = plainNumberOf({ text: kind === 'money' ? withoutMoneyWords({ text }) : text });
  return value === null
    ? { kind: 'notFound', reason: `No number in "${text.trim()}".` }
    : { kind: 'value', value };
};
