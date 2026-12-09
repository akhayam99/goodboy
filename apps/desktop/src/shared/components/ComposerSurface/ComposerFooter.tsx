import type { ReactNode } from 'react';
import { ComposerFooterRow } from './ComposerFooterRow';

type Props = {
  readonly start: ReactNode;
  readonly end: ReactNode;
  readonly second?: ReactNode;
};

export const ComposerFooter = ({ start, end, second }: Props) => {
  if (second === undefined) {
    return (
      <div
        data-composer-footer=""
        className="flex min-h-8 min-w-0 items-center justify-between gap-2 px-3 pb-2"
      >
        <div className="flex min-w-0 items-center gap-2">{start}</div>
        <div className="flex min-w-0 items-center gap-2">{end}</div>
      </div>
    );
  }
  return (
    <div data-composer-footer="" className="flex min-w-0 flex-col gap-tight pb-2">
      <ComposerFooterRow start={start} />
      <ComposerFooterRow start={second} end={end} />
    </div>
  );
};
