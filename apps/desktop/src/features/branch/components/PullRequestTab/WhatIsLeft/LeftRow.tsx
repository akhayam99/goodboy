import type { ReactNode } from 'react';
import { ICON_SIZE, Notice } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';

type Props = {
  readonly icon: IconGlyph;
  readonly title: string;
  readonly detail: string | null;
  readonly failure?: string | null;
  readonly children: ReactNode;
};

export const LeftRow = ({ icon: Icon, title, detail, failure = null, children }: Props) => (
  <li className="flex min-w-0 flex-col gap-tight px-3 py-2 @[560px]:flex-row @[560px]:flex-wrap @[560px]:items-center">
    <span className="flex min-w-0 flex-1 items-center gap-tight">
      <Icon size={ICON_SIZE.control} aria-hidden className="shrink-0 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="min-w-0 text-ui text-foreground">{title}</span>
        {detail === null ? null : (
          <span className="min-w-0 text-meta text-muted-foreground">{detail}</span>
        )}
      </span>
    </span>
    <span className="flex shrink-0 items-center gap-tight">{children}</span>
    {failure === null ? null : (
      <Notice tone="danger" placement="inline" role="alert" title={failure} />
    )}
  </li>
);
