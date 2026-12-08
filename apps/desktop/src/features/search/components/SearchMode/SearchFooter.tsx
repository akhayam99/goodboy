import { KeyHint } from '@goodboy/ui';

type Hint = {
  readonly keys: string;
  readonly label: string;
};

const HINTS: ReadonlyArray<Hint> = [
  { keys: '↑↓', label: 'move' },
  { keys: '↵', label: 'open' },
  { keys: '→', label: 'actions' },
  { keys: '⇥', label: 'commands' },
  { keys: '⌫', label: 'widen' },
  { keys: 'esc', label: 'close' },
];

type Props = {
  readonly progress: string | null;
};

export const SearchFooter = ({ progress }: Props) => (
  <div className="flex items-center gap-tight bg-fill px-3 py-1">
    <ul className="flex flex-1 flex-wrap items-center gap-tight" aria-label="Keys">
      {HINTS.map((hint) => (
        <li key={hint.label} className="flex items-center gap-1 text-meta text-faint-foreground">
          <KeyHint keys={hint.keys} />
          {hint.label}
        </li>
      ))}
    </ul>
    {progress === null ? null : (
      <span role="status" className="text-meta text-faint-foreground">
        {progress}
      </span>
    )}
  </div>
);
