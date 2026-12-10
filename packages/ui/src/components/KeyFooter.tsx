import type { ReactNode } from 'react';
import { KbdPill } from './KbdPill';

export type KeyFooterHint = {
  readonly keys: string;
  readonly label: string;
};

export type KeyFooterProps = {
  readonly hints: ReadonlyArray<KeyFooterHint>;
  readonly status?: ReactNode;
};

export const KeyFooter = ({ hints, status }: KeyFooterProps) => (
  <div
    data-slot="key-footer"
    className="flex h-10 shrink-0 items-center justify-between gap-default px-default"
  >
    <ul aria-label="Keys" className="flex min-w-0 items-center gap-default">
      {hints.map((hint) => (
        <li
          key={`${hint.keys}:${hint.label}`}
          className="flex shrink-0 items-center gap-1 text-meta text-faint-foreground"
        >
          <KbdPill>{hint.keys}</KbdPill>
          {hint.label}
        </li>
      ))}
    </ul>
    {status == null ? null : (
      <span role="status" className="min-w-0 truncate text-meta text-faint-foreground">
        {status}
      </span>
    )}
  </div>
);
