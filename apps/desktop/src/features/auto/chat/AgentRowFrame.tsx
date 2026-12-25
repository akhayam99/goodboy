import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';

type SurfaceParams = {
  readonly content: ReactNode;
};

type Props = {
  readonly mark: ReactNode;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly surface?: (params: SurfaceParams) => ReactNode;
  readonly below?: ReactNode;
  readonly asks?: ReactNode;
  readonly children: ReactNode;
};

const COLUMNS = 'grid min-w-0 grid-cols-[1.75rem_minmax(0,1fr)] gap-x-tight';

export const AgentRowFrame = ({
  mark,
  dataAttributes,
  surface,
  below = null,
  asks = null,
  children,
}: Props) => {
  const content = (
    <div className={COLUMNS}>
      <span className="flex h-7 items-center justify-center">{mark}</span>
      <div className="flex min-w-0 flex-col">{children}</div>
    </div>
  );
  const hasMore = below !== null || asks !== null;
  return (
    <li {...dataAttributes} className="flex min-w-0 flex-col gap-tight">
      {surface === undefined ? content : surface({ content })}
      {hasMore ? (
        <div className={cn(COLUMNS, 'has-[>[data-agent-asks]:only-child:empty]:hidden')}>
          {below === null ? null : (
            <div className="col-start-2 flex min-w-0 flex-col gap-1">{below}</div>
          )}
          {asks === null ? null : (
            <div
              data-agent-asks=""
              className={cn(
                'col-start-2 flex min-w-0 flex-col gap-1 empty:hidden',
                '@max-[480px]/agents:col-span-2 @max-[480px]/agents:col-start-1',
              )}
            >
              {asks}
            </div>
          )}
        </div>
      ) : null}
    </li>
  );
};
