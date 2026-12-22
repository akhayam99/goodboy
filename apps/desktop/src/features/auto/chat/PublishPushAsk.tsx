import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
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

const branchFactsOf = ({ rows }: LineParams): string =>
  rows
    .map((row) => (row.facts.length === 0 ? row.branch : `${row.branch} (${row.facts.join(', ')})`))
    .join(', ');

const forceLineOf = ({ rows }: LineParams): string => {
  const count = rows.length;
  const what = count === 1 ? 'Force push 1 branch' : `Force push ${count} branches`;
  return `${what}? ${branchFactsOf({ rows })}. Each earlier version is kept as a backup.`;
};

const plainLineOf = ({ rows }: LineParams): string => {
  const count = rows.length;
  const what = count === 1 ? 'Push 1 branch' : `Push ${count} branches`;
  return `${what}? ${branchFactsOf({ rows })}. Agents never push.`;
};

export const PublishPushAsk = ({ rows, busyIds, isForce, onAct }: Props) => {
  const ids = rows.map((row) => row.delegationId);
  const isBusy = ids.some((id) => busyIds.includes(id));
  const [only] = rows;
  const isRememberable =
    isForce && rows.length === 1 && only !== undefined && only.facts.length === 0;
  const rememberLabel =
    only === undefined
      ? ''
      : `Force push, also the next force pushes of ${only.branch} in this session`;
  return (
    <div
      role="group"
      aria-label={isForce ? 'Confirm the force push' : 'Confirm the push'}
      data-push-ask={isForce ? 'force' : 'push'}
      className="flex min-w-0 items-center gap-3 text-meta text-foreground"
    >
      <p className="min-w-0 flex-1">{isForce ? forceLineOf({ rows }) : plainLineOf({ rows })}</p>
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
          disabled={isBusy}
          onClick={() => onAct({ act: 'confirm', delegationIds: ids, isRemembered: true })}
        >
          {rememberLabel}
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
  );
};
