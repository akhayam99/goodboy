import type { ReactNode } from 'react';

type Props = {
  readonly projects: string;
  readonly requests?: ReactNode;
  readonly age?: string;
};

const SEPARATOR = (
  <span aria-hidden className="inline-block w-3 shrink-0 text-center">
    ·
  </span>
);

export const CardMetaLine = ({ projects, requests = null, age = '' }: Props) => {
  if (projects === '' && requests === null && age === '') {
    return null;
  }
  return (
    <span
      data-slot="card-meta"
      className="block min-w-0 overflow-hidden text-meta tabular-nums text-faint-foreground"
    >
      <span className="flex w-[calc(100%+0.75rem)] -translate-x-3 flex-wrap">
        {projects === '' ? null : (
          <span className="flex min-w-0">
            {SEPARATOR}
            <span className="min-w-0 break-words">{projects}</span>
          </span>
        )}
        {requests === null ? null : (
          <span className="flex shrink-0 whitespace-nowrap">
            {SEPARATOR}
            {requests}
          </span>
        )}
        {age === '' ? null : (
          <span className="flex shrink-0 whitespace-nowrap">
            {SEPARATOR}
            {age}
          </span>
        )}
      </span>
    </span>
  );
};
