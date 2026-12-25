import { useContext } from 'react';
import { DecisionListContext } from '../../decisions/decisionListContext';
import { DecisionAsk } from '../../decisions/decisionSurfaces';
import { joinNouns } from '../joinNouns';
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
  readonly look?: 'page' | 'row';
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

const askerOf = ({ rows }: LineParams): string => {
  const projects = [...new Set(rows.flatMap((row) => row.project ?? []))];
  return projects.length === 0
    ? 'The Lead asks'
    : `The Lead asks, in ${joinNouns({ nouns: projects })}`;
};

export const PublishPushAsk = ({ rows, busyIds, isForce, look = 'row', onAct }: Props) => {
  const list = useContext(DecisionListContext);
  const ids = rows.map((row) => row.delegationId);
  const isBusy = ids.some((id) => busyIds.includes(id));
  const [only] = rows;
  const isRememberable =
    isForce && rows.length === 1 && only !== undefined && only.facts.length === 0;
  const details = [factsLineOf({ rows }), endLineOf({ rows, isForce })]
    .filter((line) => line !== null)
    .join(' ');
  const openId = ids.find((id) => list?.openId === `push:${id}`) ?? ids[0] ?? '';
  const label = isForce ? 'Force push' : 'Push';
  return (
    <div data-push-ask={isForce ? 'force' : 'push'} className="min-w-0">
      <DecisionAsk
        id={`push:${openId}`}
        asker={askerOf({ rows })}
        question={pushAskTitleOf({ rows, isForce })}
        short={isForce ? 'A force push waits for you' : 'A push waits for you'}
        detail={details}
        look={look}
        isKeyAllowed={false}
        hasOwnFold
        main={{ label, busyLabel: 'Pushing', isBusy, isDisabled: false }}
        quiet={[
          {
            label: "Don't push",
            isNo: true,
            isDisabled: isBusy,
            onSelect: () => onAct({ act: 'decline', delegationIds: ids }),
          },
          ...(isRememberable
            ? [
                {
                  label: "Force push, don't ask again",
                  verb: 'force push',
                  hint: `Also covers the next force pushes of ${only.branch} in this session`,
                  isDisabled: isBusy,
                  onSelect: () => onAct({ act: 'confirm', delegationIds: ids, isRemembered: true }),
                },
              ]
            : []),
        ]}
        onAnswer={() => onAct({ act: 'confirm', delegationIds: ids })}
      />
    </div>
  );
};
