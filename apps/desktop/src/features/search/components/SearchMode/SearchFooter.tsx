import { KeyFooter, type KeyFooterHint } from '@goodboy/ui';

const HINTS: ReadonlyArray<KeyFooterHint> = [
  { keys: '↑↓', label: 'Move' },
  { keys: '↵', label: 'Open' },
  { keys: '→', label: 'Actions' },
  { keys: '⇥', label: 'Commands' },
  { keys: '⌫', label: 'Widen' },
  { keys: 'esc', label: 'Close' },
];

type Props = {
  readonly progress: string | null;
};

export const SearchFooter = ({ progress }: Props) => <KeyFooter hints={HINTS} status={progress} />;
