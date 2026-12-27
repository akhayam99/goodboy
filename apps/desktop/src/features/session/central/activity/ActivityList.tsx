import { useCallback, useMemo, useRef } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useHeldValue } from '../../../../shared/hooks/useHeldValue';
import { usePointerHold } from '../../../../shared/hooks/usePointerHold';
import { useRowFocusKeys } from '../../../../shared/hooks/useRowFocusKeys';
import { AutoWorkTime } from '../../../auto/chat/AutoWorkTime';
import { RunEntry } from '../../components/LeadPage/RunGraph/RunEntry';
import { foldKeysOfRow } from '../../components/LeadPage/RunGraph/foldKeysOfRow';
import { useHeadJump } from '../../components/LeadPage/RunGraph/useHeadJump';
import { settledKeysOf } from '../../components/LeadPage/RunGraph/settledKeysOf';
import type { SpineItem, SpineRequest } from '../../timeline/sessionSpineTypes';
import { ActivityFactRow } from './ActivityFactRow';
import { ActivityLines } from './ActivityLines';
import { ActivityRunRow } from './ActivityRunRow';
import { useActivityFolds } from './hooks/useActivityFolds';
import { useActivityPages } from './hooks/useActivityPages';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type ReachParams = {
  readonly itemId: string;
};

type ShowRowParams = ReachParams & {
  readonly rowKey: string;
};

type Props = {
  readonly session: Session;
  readonly items: ReadonlyArray<SpineItem>;
  readonly forcedOpenIds: ReadonlyArray<string>;
  readonly onFocusAgent: (params: FocusParams) => void;
  readonly onReach: (params: ReachParams) => SpineRequest | null;
};

type LastParams = {
  readonly index: number;
};

export const ActivityList = ({ session, items, forcedOpenIds, onFocusAgent, onReach }: Props) => {
  const listRef = useRef<HTMLDivElement>(null);
  const hold = usePointerHold();
  const { storyKey, folds } = useActivityFolds({ items, forcedOpenIds });
  const settled = useMemo(
    () =>
      settledKeysOf({
        entries: items.flatMap((item) => (item.kind === 'request' ? [item.work] : [])),
      }),
    [items],
  );
  const settledKeys = useHeldValue({ value: settled, isHeld: hold.isHeld });
  const { hitKey, jumpTo } = useHeadJump({ rootRef: listRef, items, folds });
  const onShowRow = useCallback(
    ({ itemId, rowKey }: ShowRowParams) => {
      const request = onReach({ itemId });
      if (request === null) {
        return;
      }
      folds.show({
        storyKey: rowKey,
        foldKeys: foldKeysOfRow({ entry: request.work, entryKey: itemId, rowKey }),
      });
      jumpTo({ key: rowKey });
    },
    [folds, jumpTo, onReach],
  );
  const pageOf = useActivityPages({
    session,
    items,
    storyKey,
    folds,
    settledKeys,
    hitKey,
    onShowRow,
  });
  const isStoryShown = items.some(
    (item) =>
      item.kind === 'request' &&
      item.work.rows.some(({ row }) => row.key === storyKey) &&
      folds.isOpenOf({ key: item.id }),
  );
  useEscapeLayer(() => folds.setStory({ storyKey: null }), isStoryShown);
  useRowFocusKeys({ containerRef: listRef, rowSelector: '[data-run-head]' });
  const isLastOf = useCallback(
    ({ index }: LastParams): boolean => {
      const after = items[index + 1];
      return after === undefined || after.kind === 'day';
    },
    [items],
  );
  return (
    <AutoWorkTime session={session}>
      <div ref={listRef} className="@container/agents min-w-0">
        <ol
          {...hold.handlers}
          aria-label="Activity"
          data-activity-list=""
          className="flex min-w-0 flex-col gap-default"
        >
          {items.map((item, index) => {
            const isLast = isLastOf({ index });
            if (item.kind === 'day') {
              return (
                <li key={item.id} data-activity-day="" className="text-meta text-faint-foreground">
                  {item.label}
                </li>
              );
            }
            if (item.kind === 'request') {
              return (
                <RunEntry
                  key={item.id}
                  entry={item.work}
                  isLast={isLast}
                  isNewDay={false}
                  isUnread={item.isUnread}
                  page={pageOf({ request: item })}
                  extra={
                    item.extras.length === 0 ? null : (
                      <ActivityLines
                        sessionId={session.id}
                        events={item.extras}
                        onFocusAgent={onFocusAgent}
                      />
                    )
                  }
                />
              );
            }
            if (item.kind === 'run') {
              return (
                <ActivityRunRow
                  key={item.id}
                  sessionId={session.id}
                  run={item}
                  isLast={isLast}
                  folds={folds}
                  onFocusAgent={onFocusAgent}
                />
              );
            }
            return (
              <ActivityFactRow
                key={item.id}
                sessionId={session.id}
                fact={item}
                isLast={isLast}
                onFocusAgent={onFocusAgent}
              />
            );
          })}
        </ol>
      </div>
    </AutoWorkTime>
  );
};
