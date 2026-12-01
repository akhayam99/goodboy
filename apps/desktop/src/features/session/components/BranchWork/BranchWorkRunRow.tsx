import type { Session } from '@goodboy/types';
import { ListGridRow, StateDot, TEXT_ROLE, TruncatedText, cn } from '@goodboy/ui';
import type { BranchRunNeed } from '../../branchRunNeedOf';
import { useRunRowMenu } from '../../hooks/useRunRowMenu';
import type { SessionRun } from '../../sessionRunsOf';
import { RunRowTitle } from '../SessionWorkspace/parts/RunsGrid/RunRowTitle';
import { runTimeCellOf } from '../SessionWorkspace/parts/RunsGrid/runTimeCellOf';
import { BranchWorkRunVerb } from './BranchWorkRunVerb';

type Props = {
  readonly session: Session;
  readonly run: SessionRun;
  readonly rowKey: string;
  readonly need: BranchRunNeed | null;
  readonly now: number;
  readonly isVerbBusy: boolean;
  readonly onOpen: () => void;
  readonly onAnswer: () => void;
  readonly onVerb: () => void;
};

export const BranchWorkRunRow = ({
  session,
  run,
  rowKey,
  need,
  now,
  isVerbBusy,
  onOpen,
  onAnswer,
  onVerb,
}: Props) => {
  const menu = useRunRowMenu({ run, session, rowKey });
  const line = need?.kind === 'answer' ? need.question.text : null;
  return (
    <ListGridRow
      ariaLabel={`Open ${run.title}, ${run.stateWord}${run.isUnread ? ', unread' : ''}`}
      onSelect={onOpen}
      rowKey={rowKey}
      rowHeight={line === null ? 32 : 'stack'}
      overlays={[
        {
          column: 'title',
          node: (
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-center gap-2">
                <RunRowTitle
                  sessionId={session.id}
                  run={run}
                  rowKey={rowKey}
                  suffix={null}
                  onOpen={onOpen}
                />
              </span>
              {line === null ? null : (
                <TruncatedText
                  className={cn('min-w-0 cursor-pointer text-meta', TEXT_ROLE.secondary)}
                  onClick={onOpen}
                >
                  {line}
                </TruncatedText>
              )}
            </span>
          ),
        },
        {
          column: 'verb',
          node: (
            <BranchWorkRunVerb
              session={session}
              need={need}
              isBusy={isVerbBusy}
              onOpen={onOpen}
              onAnswer={onAnswer}
              onVerb={onVerb}
            />
          ),
        },
      ]}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      cells={[
        <StateDot state={run.dot} label={run.stateWord} isLive={run.dot === 'running'} />,
        '',
        run.stateWord,
        runTimeCellOf({ run, now }),
        need === null ? '' : <span aria-hidden />,
      ]}
    />
  );
};
