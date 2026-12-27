import { useState, type ReactNode } from 'react';
import { Button } from '@goodboy/ui';
import { listKeyDownOf } from '../listKeyDownOf';

type Props = {
  readonly id: string;
  readonly label: string;
  readonly rows: ReadonlyArray<ReactNode>;
};

const ROW_LIMIT = 6;

export const BehindList = ({ id, label, rows }: Props) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? rows : rows.slice(0, ROW_LIMIT);
  const hidden = rows.length - shown.length;
  return (
    <div id={id} data-home-list={label} className="flex min-w-0 flex-col gap-1">
      <ul
        aria-label={label}
        onKeyDown={(event) => listKeyDownOf({ event })}
        className="flex min-w-0 flex-col"
      >
        {shown}
      </ul>
      {hidden > 0 ? (
        <span className="flex">
          <Button size="sm" variant="quiet" isFlush onClick={() => setIsAll(true)}>
            {`${hidden} more`}
          </Button>
        </span>
      ) : null}
    </div>
  );
};
