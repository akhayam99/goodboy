import type { ReactNode } from 'react';
import { TruncatedText } from '@goodboy/ui';
import type { NeedLook } from './needLook';

type Props = {
  readonly title: string;
  readonly meta: string;
  readonly actions: ReactNode;
  readonly below: ReactNode;
  readonly moveId: string | null;
  readonly sentKey: string | null;
  readonly isPrimary: boolean;
  readonly look?: NeedLook;
};

export const NeedsYouTile = ({
  title,
  meta,
  actions,
  below,
  moveId,
  sentKey,
  isPrimary,
  look = 'row',
}: Props) => (
  <div
    data-move={moveId ?? undefined}
    data-sent-key={sentKey ?? undefined}
    data-move-density={moveId === null ? undefined : 'row'}
    data-move-primary={isPrimary ? '' : undefined}
    className="flex min-w-0 flex-col gap-tight"
  >
    {look === 'open' ? (
      <>
        <div className="flex min-w-0 flex-col gap-1">
          <p dir="auto" className="min-w-0 text-title wrap-anywhere text-foreground">
            {title}
          </p>
          {meta === '' ? null : (
            <p dir="auto" className="min-w-0 text-body wrap-anywhere text-muted-foreground">
              {meta}
            </p>
          )}
        </div>
        {below}
        <div className="flex min-w-0 flex-wrap items-center gap-tight">{actions}</div>
      </>
    ) : (
      <>
        <div className="flex min-h-9 min-w-0 items-center gap-default">
          <span className="flex min-w-0 flex-1 flex-col">
            <TruncatedText lines={2} isFocusable className="min-w-0 text-ui text-foreground">
              {title}
            </TruncatedText>
            {meta === '' ? null : (
              <TruncatedText isFocusable className="min-w-0 text-meta text-muted-foreground">
                {meta}
              </TruncatedText>
            )}
          </span>
          {actions}
        </div>
        {below}
      </>
    )}
  </div>
);
