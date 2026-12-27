import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { PAGE_TITLE_CLASS } from '../../pageTitleClass';
import { PANE_RHYTHM } from '../../paneRhythm';

export type PaneTitleRowProps = {
  readonly title?: ReactNode;
  readonly badge?: ReactNode;
  readonly meta?: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly guide?: ReactNode;
  readonly rowTestId?: string;
  readonly titleTestId?: string;
  readonly isHeading?: boolean;
  readonly isWrapping?: boolean;
};

const WRAP = 'whitespace-normal break-words';

const ENDS_ON_A_FILL =
  'has-[>:is([data-variant=primary],[data-variant=secondary],[data-search-field]):last-child,>:last-child>:is([data-variant=primary],[data-variant=secondary],[data-search-field]):last-child,>:last-child>:last-child>:is([data-variant=primary],[data-variant=secondary],[data-search-field]):last-child]:translate-x-0';

type TitleParams = {
  readonly title: ReactNode;
  readonly className: string;
  readonly testId: string | undefined;
  readonly isHeading: boolean;
};

const titleNodeOf = ({ title, className, testId, isHeading }: TitleParams): ReactNode => {
  if (title == null) {
    return <div className="min-w-0 flex-1" />;
  }
  if (isHeading) {
    return (
      <h1 data-testid={testId} className={className}>
        {title}
      </h1>
    );
  }
  return (
    <div data-testid={testId} className={className}>
      {title}
    </div>
  );
};

export const PaneTitleRow = ({
  title,
  badge,
  meta,
  description,
  actions,
  guide,
  rowTestId,
  titleTestId,
  isHeading = true,
  isWrapping = false,
}: PaneTitleRowProps) => (
  <div data-slot="pane-title-block" className="@container/title flex min-w-0 flex-col">
    <div
      data-slot="pane-title-row"
      data-testid={rowTestId}
      className={cn(
        'flex min-w-0 items-center justify-between gap-default',
        isWrapping ? 'min-h-8' : PANE_RHYTHM.headerRow,
      )}
    >
      {badge != null ? (
        <div className="flex min-w-0 items-center gap-tight">
          {titleNodeOf({
            title,
            className: cn(
              'min-w-0 text-foreground',
              PAGE_TITLE_CLASS,
              isWrapping ? WRAP : 'truncate',
            ),
            testId: titleTestId,
            isHeading,
          })}
          {badge}
        </div>
      ) : (
        titleNodeOf({
          title,
          className: cn(
            'min-w-0 text-foreground',
            PAGE_TITLE_CLASS,
            isWrapping ? WRAP : 'truncate',
          ),
          testId: titleTestId,
          isHeading,
        })
      )}
      {actions != null || guide != null ? (
        <div
          className={cn(
            'flex min-w-max shrink-0 grow basis-0 translate-x-2 items-center justify-end gap-tight',
            ENDS_ON_A_FILL,
          )}
        >
          {actions}
          {guide}
        </div>
      ) : null}
    </div>
    {description != null ? (
      <div data-slot="pane-description" className="flex min-h-4 min-w-0 items-center">
        {description}
      </div>
    ) : null}
    {meta != null && meta !== '' ? (
      <div
        data-slot="pane-meta"
        className={cn(
          'min-w-0 truncate text-meta text-muted-foreground empty:hidden',
          PANE_RHYTHM.headerMeta,
        )}
      >
        {meta}
      </div>
    ) : null}
  </div>
);
