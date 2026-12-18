import type { VoiceTurnItem } from '@goodboy/types';

type ReadItem = Extract<VoiceTurnItem, { readonly kind: 'read' }>;

type Props = {
  readonly read: ReadItem;
};

export const ReadRow = ({ read }: Props) => (
  <li className="flex min-w-0 flex-col text-meta text-muted-foreground">
    <span>{read.concluded}</span>
    {read.isUntrusted ? (
      <span className="text-faint-foreground">
        Read outside text: {read.label}. Every change now asks first.
      </span>
    ) : null}
  </li>
);
