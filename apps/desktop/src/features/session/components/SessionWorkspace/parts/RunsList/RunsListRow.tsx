import type { MouseEvent } from 'react';
import { ICON_SIZE, ListGridRow, StateDot } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../../shared/utils/names';
import { useRunRowMenu } from '../../../../hooks/useRunRowMenu';
import type { SessionRun } from '../../../../sessionRunsOf';
import { RunRowTitle } from '../../../RunRow/RunRowTitle';
import { RunRowVerb } from '../../../RunRow/RunRowVerb';
import { runTimeCellOf } from '../../../RunRow/runTimeCellOf';

type ToggleParams = {
  readonly isRange: boolean;
};

type ActivateParams = {
  readonly event: MouseEvent<HTMLElement>;
};

type RunSelection = {
  readonly isChecked: boolean;
  readonly isSelecting: boolean;
  readonly onToggle: (params: ToggleParams) => void;
  readonly onRowClick: (params: ActivateParams) => boolean;
};

type Props = {
  readonly session: Session;
  readonly run: SessionRun;
  readonly now: number;
  readonly isVerbBusy: boolean;
  readonly selection?: RunSelection;
  readonly onOpen: () => void;
  readonly onVerb: () => void;
};

export const RunsListRow = ({
  session,
  run,
  now,
  isVerbBusy,
  selection,
  onOpen,
  onVerb,
}: Props) => {
  const rowKey = run.id;
  const menu = useRunRowMenu({ run, session, rowKey });
  const kindLabel = run.kind === 'auto' ? NAMES.lead : NAMES.runKind.agent;
  const Icon = CONCEPT_ICONS.auto;
  const activate = ({ event }: ActivateParams) => {
    if (selection?.onRowClick({ event }) === true) {
      return;
    }
    onOpen();
  };
  const openFromTitle = () => {
    if (selection?.isSelecting === true) {
      selection.onToggle({ isRange: false });
      return;
    }
    onOpen();
  };
  return (
    <ListGridRow
      ariaLabel={`Open ${run.title}, ${kindLabel}, ${run.stateWord}${run.isUnread ? ', unread' : ''}`}
      onSelect={(event) => activate({ event })}
      rowKey={rowKey}
      selection={
        selection === undefined
          ? undefined
          : {
              id: run.id,
              label: `Select ${run.title}`,
              isChecked: selection.isChecked,
              onToggle: ({ shiftKey }) => selection.onToggle({ isRange: shiftKey }),
            }
      }
      overlays={[
        {
          column: 'title',
          node: (
            <RunRowTitle
              sessionId={session.id}
              run={run}
              rowKey={rowKey}
              suffix={null}
              onOpen={openFromTitle}
            />
          ),
        },
        {
          column: 'verb',
          node:
            run.verb === null ? null : (
              <RunRowVerb session={session} verb={run.verb} isBusy={isVerbBusy} onPress={onVerb} />
            ),
        },
      ]}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      cells={[
        <StateDot state={run.dot} label={run.stateWord} isLive={run.dot === 'running'} />,
        <Icon size={ICON_SIZE.row} aria-label={kindLabel} className="text-muted-foreground" />,
        '',
        run.origin,
        run.stateWord,
        run.progress,
        runTimeCellOf({ run, now }),
        run.verb === null ? '' : <span aria-hidden />,
      ]}
    />
  );
};
