import type { ReactNode } from 'react';
import { InteractiveRow, TruncatedText } from '@goodboy/ui';

type Props = {
  readonly lead: ReactNode;
  readonly title: ReactNode;
  readonly titleTooltip?: string;
  readonly meta?: ReactNode;
  readonly label: string;
  readonly onOpen: () => void;
  readonly aside?: ReactNode;
  readonly action?: ReactNode;
};

export const HomeRow = ({
  lead,
  title,
  titleTooltip,
  meta = null,
  label,
  onOpen,
  aside = null,
  action = null,
}: Props) => (
  <li className="relative -left-3 flex min-w-0 w-[calc(100%+24px)] items-center">
    <InteractiveRow
      label={label}
      isSelected={false}
      onOpen={onOpen}
      frameClassName="flex w-full min-w-0 items-center"
      className="flex min-h-10 min-w-0 flex-1 items-center gap-tight px-3 py-1 text-left"
    >
      <span className="flex size-4 shrink-0 items-center justify-center">{lead}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <TruncatedText
          className="text-ui text-foreground"
          {...(titleTooltip !== undefined && { tooltip: titleTooltip })}
        >
          {title}
        </TruncatedText>
        {meta === null ? null : (
          <span className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground">
            {meta}
          </span>
        )}
      </span>
      {aside === null ? null : (
        <span className="shrink-0 text-meta tabular-nums text-faint-foreground">{aside}</span>
      )}
      {action}
    </InteractiveRow>
  </li>
);
