import { useContext, useEffect } from 'react';
import { Button, FOCUS_RING, cn } from '@goodboy/ui';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { DecisionDeskContext } from '../../decisions/decisionDeskContext';
import { DecisionListContext } from '../../decisions/decisionListContext';
import { sayDecision } from '../../decisions/sayDecision';
import type { DeskDecision } from '../../decisions/decisionDesk';
import { useDeskDecision } from '../../decisions/decisionSurfaces';
import type { PublishAct } from '../publishPort';
import type { PublishRow } from './publishRowsOf';

type ActParams = {
  readonly act: PublishAct;
  readonly delegationIds: ReadonlyArray<string>;
  readonly isRemembered?: boolean;
};

type Props = {
  readonly rows: ReadonlyArray<PublishRow>;
  readonly busyIds: ReadonlyArray<string>;
  readonly isForce: boolean;
  readonly onAct: (params: ActParams) => void;
};

type LineParams = {
  readonly rows: ReadonlyArray<PublishRow>;
};

type AskParams = LineParams & {
  readonly isForce: boolean;
};

const pushAskTitleOf = ({ rows, isForce }: AskParams): string => {
  const verb = isForce ? 'Force push' : 'Push';
  const [only] = rows;
  return rows.length === 1 && only !== undefined
    ? `${verb} ${only.branch}?`
    : `${verb} ${rows.length} branches?`;
};

const factsLineOf = ({ rows }: LineParams): string | null => {
  const [only] = rows;
  if (rows.length === 1 && only !== undefined) {
    return only.facts.length === 0 ? null : `${only.facts.join(', ')}.`;
  }
  const branches = rows.map((row) =>
    row.facts.length === 0 ? row.branch : `${row.branch} (${row.facts.join(', ')})`,
  );
  return `${branches.join(', ')}.`;
};

const endLineOf = ({ rows, isForce }: AskParams): string => {
  if (!isForce) {
    return 'Agents never push.';
  }
  return rows.length === 1
    ? 'The earlier version is kept as a backup.'
    : 'Each earlier version is kept as a backup.';
};

const NO_KEYS: DeskDecision = {
  choiceCount: 0,
  isKeyAllowed: false,
  canAnswer: false,
  mark: () => undefined,
  clear: () => undefined,
  answer: () => undefined,
};

export const PublishPushAsk = ({ rows, busyIds, isForce, onAct }: Props) => {
  const ids = rows.map((row) => row.delegationId);
  const isBusy = ids.some((id) => busyIds.includes(id));
  const [only] = rows;
  const isRememberable =
    isForce && rows.length === 1 && only !== undefined && only.facts.length === 0;
  const details = [factsLineOf({ rows }), endLineOf({ rows, isForce })]
    .filter((line) => line !== null)
    .join(' ');
  const list = useContext(DecisionListContext);
  const desk = useContext(DecisionDeskContext);
  const id = `push:${ids[0] ?? ''}`;
  const question = pushAskTitleOf({ rows, isForce });
  useEffect(() => {
    desk?.tell({ decision: { id, question, hasOwnFold: true } });
    if (desk !== null) {
      sayDecision({
        scope: desk.scope,
        id,
        asker: 'The Lead asks',
        question,
        choiceCount: 0,
        waitingCount: list?.count ?? 1,
      });
    }
  }, [desk, id, list?.count, question]);
  const { cardRef, onKeyDown } = useDeskDecision({
    id,
    short: isForce ? 'A force push waits for you' : 'A push waits for you',
    isOpen:
      list === null || list.openId === null || ids.some((row) => list.openId === `push:${row}`),
    hasMark: false,
    decision: NO_KEYS,
  });
  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      role="group"
      aria-label={isForce ? 'Confirm the force push' : 'Confirm the push'}
      data-push-ask={isForce ? 'force' : 'push'}
      className={cn('flex min-w-0 flex-col gap-tight rounded-md', FOCUS_RING)}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-heading break-words text-foreground">{question}</p>
        <p className="break-words text-meta text-muted-foreground">{details}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
        <Button
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => onAct({ act: 'decline', delegationIds: ids })}
        >
          Don&apos;t push
        </Button>
        {isRememberable && (
          <Button
            size="sm"
            {...actionButtonLookOf({ verb: 'force push', variant: 'secondary' })}
            title={`Also covers the next force pushes of ${only.branch} in this session`}
            disabled={isBusy}
            onClick={() => onAct({ act: 'confirm', delegationIds: ids, isRemembered: true })}
          >
            Force push, don&apos;t ask again
          </Button>
        )}
        <Button
          size="sm"
          {...actionButtonLookOf({ verb: isForce ? 'force push' : 'push', variant: 'primary' })}
          isBusy={isBusy}
          busyLabel="Pushing"
          onClick={() => onAct({ act: 'confirm', delegationIds: ids })}
        >
          {isForce ? 'Force push' : 'Push'}
        </Button>
      </div>
    </section>
  );
};
