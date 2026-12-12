import { SHORTCUTS, type ShortcutEntry } from './registry';

type Params = {
  readonly entry: ShortcutEntry;
};

const TYPED_KEYS: ReadonlyArray<{ readonly entry: ShortcutEntry; readonly key: string }> = [
  { entry: SHORTCUTS['help.toggle'], key: '?' },
];

export const typedKeyOf = ({ entry }: Params): string | undefined =>
  TYPED_KEYS.find((candidate) => candidate.entry === entry)?.key;
