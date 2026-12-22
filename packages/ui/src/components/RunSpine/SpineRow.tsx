import { cn } from '../../cn';
import { SelectableRow } from '../SelectableRow';
import { SpineDot } from './SpineDot';
import { SpineRing } from './SpineRing';
import { SpineMenuHost } from './SpineMenuHost';
import { SPINE_GUTTER_PX, SPINE_LANE_X_PX, SPINE_RING_PX } from './spineLayout';
import type { SpineState } from './spineState';
import type { SpineIdParams, SpineMenuWrap, SpineRowData } from './spineTypes';

export type SpineRowProps = SpineRowData & {
  readonly isExpanded: boolean;
  readonly isCurrent: boolean;
  readonly isTabStop: boolean;
  readonly onToggle: (params: SpineIdParams) => void;
  readonly onFocusRow: (params: SpineIdParams) => void;
  readonly withMenu?: SpineMenuWrap;
};

const COLUMNS = 'grid-cols-[36px_24px_minmax(0,1fr)_150px_84px_52px]';
const STORY_INSET_PX = SPINE_GUTTER_PX + 8 + 36 + 8 + 24 + 8;
const ASKS: ReadonlyArray<SpineState> = ['needsYou', 'needsApproval'];
const DANGERS: ReadonlyArray<SpineState> = ['failed', 'refused', 'timedOut'];

export const SpineRow = ({
  id,
  number,
  lane,
  state,
  stateWord,
  title,
  model,
  time,
  glyph,
  provider,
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
      <li
        data-spine-row={id}
        data-spine-marker=""
        data-spine-node={id}
        className="flex h-7 items-center"
      >
        <span aria-hidden className="relative h-7 shrink-0" style={{ width: SPINE_GUTTER_PX }}>
          <SpineDot tone="fact" lane={lane} />
        </span>
        <span className="min-w-0 truncate px-2 text-meta text-faint-foreground">{title}</span>
      </li>
    );
  }
  return (
    <li data-spine-row={id} data-spine-state={state} className="flex flex-col">
      <div className="flex items-center">
        <span aria-hidden className="relative h-10 shrink-0" style={{ width: SPINE_GUTTER_PX }}>
          <SpineRing
            state={state}
            className="absolute top-2"
            style={{ left: SPINE_LANE_X_PX[lane] - SPINE_RING_PX / 2 }}
          />
        </span>
        <SpineMenuHost id={id} withMenu={withMenu}>
          {(menu) => (
            <SelectableRow
              selected={isCurrent}
              isExpanded={isExpanded}
              ariaControls={storyId}
              ariaLabel={`${labelOf}, ${stateWord}`}
              tabIndex={isTabStop ? 0 : -1}
              onClick={() => onToggle({ id })}
              onFocus={() => onFocusRow({ id })}
              dataAttributes={{ 'data-spine-head': id, 'data-spine-node': id }}
              {...(menu !== null && { menu })}
              className={cn(
                'relative grid h-10 min-w-0 flex-1 items-center gap-x-tight px-2',
                COLUMNS,
              )}
            >
              {ASKS.includes(state) ? (
                <span
                  aria-hidden
                  data-spine-rail=""
                  className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-warning"
                />
              ) : null}
              <span className="text-right text-meta tabular-nums text-faint-foreground">
                {number}
              </span>
              <span className="flex size-6 items-center justify-center rounded-full bg-muted">
                {glyph}
              </span>
              <span
                className={cn(
                  'truncate text-ui text-foreground',
                  state === 'queued' && 'text-muted-foreground',
                  (state === 'refused' || state === 'skipped') && 'text-faint-foreground',
                )}
              >
                {title}
              </span>
              <span className="flex min-w-0 items-center gap-1 text-meta text-faint-foreground">
                {provider}
                <span className="truncate">{model}</span>
              </span>
              <span
                data-spine-word=""
                className={cn(
                  'truncate text-meta',
                  DANGERS.includes(state) ? 'text-danger' : 'text-muted-foreground',
                )}
              >
                {stateWord}
              </span>
              <span className="text-right text-meta tabular-nums text-muted-foreground">
                {time}
              </span>
            </SelectableRow>
          )}
        </SpineMenuHost>
        <span data-spine-action="" className="flex w-24 shrink-0 justify-end pl-2">
          {action}
        </span>
      </div>
      <div
        id={storyId}
        role="region"
        aria-label={labelOf}
        hidden={!isExpanded}
        style={{ paddingLeft: STORY_INSET_PX }}
        className="flex flex-col gap-tight pb-2"
      >
        {isExpanded ? story : null}
      </div>
    </li>
  );
};
