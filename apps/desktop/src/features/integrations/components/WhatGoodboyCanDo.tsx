import type { ReactNode } from 'react';
import { Eyebrow } from '@goodboy/ui';
import { KEY_STORAGE_NOTE } from '../../../shared/copy/storageNotes';

type WhatGoodboyCanDoLine = {
  readonly icon: ReactNode;
  readonly text: string;
};

type Props = {
  readonly title: string;
  readonly lines: ReadonlyArray<WhatGoodboyCanDoLine>;
  readonly footnote?: string;
};

export const WhatGoodboyCanDo = ({ title, lines, footnote }: Props) => (
  <section aria-label={title} className="flex min-w-0 flex-col gap-tight">
    <Eyebrow label={title} />
    <ul className="flex min-w-0 flex-col gap-tight">
      {lines.map((line) => (
        <li
          key={line.text}
          className="flex min-w-0 items-start gap-tight text-meta text-foreground"
        >
          <span aria-hidden className="mt-0.5 shrink-0 text-muted-foreground">
            {line.icon}
          </span>
          <span className="min-w-0">{line.text}</span>
        </li>
      ))}
    </ul>
    {footnote != null && <p className="text-meta text-muted-foreground">{footnote}</p>}
    <p className="text-meta text-faint-foreground">{KEY_STORAGE_NOTE}</p>
  </section>
);
