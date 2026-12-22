import { cn } from '../../cn';
import { SelectableRow } from '../SelectableRow';
import { StatusDot } from '../StatusDot';
import { SpineEventRow } from './SpineEventRow';
import { SpineRing } from './SpineRing';
import { SpineMenuHost } from './SpineMenuHost';
import { SpineTrail } from './SpineTrail';
import { spineLaneId } from './spineLaneId';
import { SPINE_GUTTER_PX, SPINE_LANE_X_PX, SPINE_RING_PX } from './spineLayout';
import type { SpineState } from './spineState';
import type { SpineRunData } from './activityTypes';
import type { SpineIdParams, SpineMenuWrap } from './spineTypes';

export type SpineRunHeadProps = SpineRunData & {
  readonly isExpanded: boolean;
  readonly isCurrent: boolean;
  readonly isTabStop: boolean;
  readonly onToggle: (params: SpineIdParams) => void;
  readonly onFocusRow: (params: SpineIdParams) => void;
  readonly withMenu?: SpineMenuWrap;
};

type WordParams = {
  readonly state: SpineState;
};

const wordClassOf = ({ state }: WordParams): string => {
  if (state === 'running') {
    return 'text-info';
  }
  if (state === 'needsYou' || state === 'needsApproval' || state === 'stopped') {
    return 'text-warning';
  }
  if (state === 'failed' || state === 'refused' || state === 'timedOut') {
    return 'text-danger';
  }
  return 'text-faint-foreground';
};

export const SpineRunHead = ({
  id,
  state,
  stateWord,
  title,
  meta,
  time,
  isUnread = false,
  action,
  verbs,
  events,
  isExpanded,
  isCurrent,
  isTabStop,
  onToggle,
  onFocusRow,
  withMenu,
}: SpineRunHeadProps) => {
  const laneId = spineLaneId({ id });
  return (
    <li data-spine-run={id} data-spine-state={state} className="group/spine flex flex-col">
      <div data-spine-node={id} className="flex min-h-12 items-center gap-x-tight">
        <span aria-hidden className="relative self-stretch" style={{ width: SPINE_GUTTER_PX }}>
          <SpineRing
            state={state}
            className="absolute top-1/2 -translate-y-1/2"
            style={{ left: SPINE_LANE_X_PX[0] - SPINE_RING_PX / 2 }}
          />
        </span>
        <span className="w-11 shrink-0 text-right text-meta tabular-nums text-faint-foreground">
          {time}
        </span>
        <SpineMenuHost id={id} withMenu={withMenu}>
          {(menu) => (
            <SelectableRow
              selected={isCurrent}
              isExpanded={isExpanded}
              ariaControls={laneId}
              ariaLabel={`${title}, ${stateWord}${isUnread ? ', unread' : ''}`}
              tabIndex={isTabStop ? 0 : -1}
              onClick={() => onToggle({ id })}
              onFocus={() => onFocusRow({ id })}
              dataAttributes={{ 'data-spine-head': id }}
              {...(menu !== null && { menu })}
              className="min-w-0 flex-1 flex-col items-start justify-center px-2 py-1"
            >
              <span className="flex min-w-0 max-w-full items-center gap-x-tight">
                <span className="truncate text-body text-foreground">{title}</span>
                {isUnread ? (
                  <span data-spine-unread="" className="flex shrink-0">
                    <StatusDot tone="unread" size="sm" />
                  </span>
                ) : null}
              </span>
              <span className="flex min-w-0 max-w-full items-center gap-x-default text-meta text-faint-foreground">
                <span data-spine-word="" className={cn('shrink-0', wordClassOf({ state }))}>
                  {stateWord}
                </span>
                <span className="truncate">{meta}</span>
              </span>
            </SelectableRow>
          )}
        </SpineMenuHost>
        <SpineTrail action={action} verbs={verbs} />
      </div>
      <ul
        id={laneId}
        aria-label={`${title}, events`}
        hidden={!isExpanded}
        className={isExpanded ? 'flex flex-col' : undefined}
      >
        {isExpanded ? events.map((event) => <SpineEventRow key={event.id} {...event} />) : null}
      </ul>
    </li>
  );
};
