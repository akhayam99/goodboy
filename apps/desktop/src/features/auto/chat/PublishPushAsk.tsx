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

export const PublishPushAsk = ({ rows, busyIds, isForce, onAct }: Props) => {
  const ids = rows.map((row) => row.delegationId);
  const isBusy = ids.some((id) => busyIds.includes(id));
  const [only] = rows;
  const isRememberable =
    isForce && rows.length === 1 && only !== undefined && only.facts.length === 0;
  const details = [factsLineOf({ rows }), endLineOf({ rows, isForce })]
    .filter((line) => line !== null)
    .join(' ');
  return (
    <div
      role="group"
      aria-label={isForce ? 'Confirm the force push' : 'Confirm the push'}
      data-push-ask={isForce ? 'force' : 'push'}
      className="flex min-w-0 flex-col gap-tight"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-heading break-words text-foreground">
          {pushAskTitleOf({ rows, isForce })}
        </p>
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
    </div>
  );
};
