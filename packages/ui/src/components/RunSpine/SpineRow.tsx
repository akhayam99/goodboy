import { cn } from '../../cn';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
import { SpineMenuHost } from './SpineMenuHost';
import { RUN_LANE_X_PX, RUN_NODE_PX } from './spineLayout';
import type { SpineIdParams, SpineLane, SpineMenuWrap, SpineRowData } from './spineTypes';

export type SpineRowProps = SpineRowData & {
  readonly isExpanded: boolean;
  readonly isCurrent: boolean;
  readonly isTabStop: boolean;
  readonly onToggle: (params: SpineIdParams) => void;
  readonly onFocusRow: (params: SpineIdParams) => void;
  readonly withMenu?: SpineMenuWrap;
};

type LaneParams = {
  readonly lane: SpineLane;
};

const COLUMNS = 'grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-x-tight';

const insetOf = ({ lane }: LaneParams): number => RUN_LANE_X_PX[lane] - RUN_NODE_PX / 2;

export const SpineRow = ({
  id,
  number,
  lane,
  state,
  stateWord,
  title,
  mark,
  head,
  news,
  action,
  story,
  isExpanded,
  isCurrent,
  isTabStop,
  isMarker = false,
  onToggle,
  onFocusRow,
  withMenu,
}: SpineRowProps) => {
  const storyId = `spine-story-${id}`;
  const labelOf = `${number} ${title}`.trim();
  if (isMarker) {
    return (
      <li data-spine-row={id} data-spine-marker="" className={cn(COLUMNS, 'items-center')}>
        <span aria-hidden data-spine-node={id} className="flex h-5 items-center justify-center">
          <StatusDot tone="neutral" size="sm" />
        </span>
        <span className="min-w-0 truncate text-meta text-muted-foreground">{title}</span>
      </li>
    );
  }
  return (
    <li
      data-spine-row={id}
      data-spine-state={state}
      style={{ paddingLeft: insetOf({ lane }) }}
      className="flex min-w-0 flex-col gap-tight"
    >
      <SpineMenuHost id={id} withMenu={withMenu}>
        {(menu) => (
          <SelectableRow
            selected={false}
            isExpanded={isExpanded}
            ariaControls={storyId}
            ariaLabel={`${labelOf}, ${stateWord}`}
            tabIndex={isTabStop ? 0 : -1}
            onClick={() => onToggle({ id })}
            onFocus={() => onFocusRow({ id })}
            dataAttributes={{
              'data-spine-head': id,
              'data-spine-current': isCurrent ? '' : undefined,
            }}
            {...(menu !== null && { menu })}
            className={cn(COLUMNS, 'group/agent flex-1 hover:bg-transparent')}
          >
            <span
              data-spine-node={id}
              className="relative flex size-7 items-center justify-center rounded-full bg-background"
            >
              {mark}
            </span>
            <span className="flex min-w-0 flex-col">
              {head}
              {news}
            </span>
          </SelectableRow>
        )}
      </SpineMenuHost>
      {action === null ? null : (
        <div className={COLUMNS}>
          <span data-spine-action="" className="col-start-2 flex min-w-0">
            {action}
          </span>
        </div>
      )}
      <div
        id={storyId}
        role="region"
        aria-label={labelOf}
        hidden={!isExpanded}
        className={isExpanded ? COLUMNS : undefined}
      >
        {isExpanded ? <div className="col-start-2 min-w-0">{story}</div> : null}
      </div>
    </li>
  );
};
