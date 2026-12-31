import type { WorkspaceId } from '@goodboy/types';
import { BRANCH_READ } from '../../../../bug/BRANCH_READ';
import { bugBranchesLineOf } from '../../../../bug/bugBranchesLineOf';
import type { BugAccount, BugFinding } from '../../../../bug/bugLookTypes';
import { NO_CAUSE } from '../../../../bug/NO_CAUSE';
import { SURE_WORDS } from '../../../../bug/SURE_WORDS';
import { TeamAsideAnswer } from '../TeamAsideAnswer';
import { LookCause } from './LookCause';
import { LookFact } from './LookFact';
import { LookPlaces } from './LookPlaces';
import { LookSent } from './LookSent';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly finding: BugFinding;
  readonly account: BugAccount | null;
};

export const LookFinding = ({ workspaceId, finding, account }: Props) => {
  const { cause, sure, places, proof, unknown, lookedAt, branches } = finding;
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <LookCause text={cause ?? NO_CAUSE} />
      {sure === null ? null : (
        <span className="min-w-0 text-ui text-muted-foreground">{SURE_WORDS[sure]}</span>
      )}
      <dl className="flex min-w-0 flex-col gap-tight">
        {places.length === 0 ? null : (
          <LookFact label="Where, and its last change">
            <LookPlaces workspaceId={workspaceId} places={places} />
          </LookFact>
        )}
        {branches.length === 0 ? null : (
          <LookFact label={BRANCH_READ}>{bugBranchesLineOf({ branches })}</LookFact>
        )}
        {proof === null ? null : (
          <LookFact label="To prove it">
            <TeamAsideAnswer workspaceId={workspaceId} text={proof} />
          </LookFact>
        )}
        {unknown === null ? null : (
          <LookFact label="Not found out">
            <TeamAsideAnswer workspaceId={workspaceId} text={unknown} />
          </LookFact>
        )}
        {cause !== null || lookedAt === null ? null : (
          <LookFact label="Looked at">
            <TeamAsideAnswer workspaceId={workspaceId} text={lookedAt} />
          </LookFact>
        )}
      </dl>
      {account === null ? null : <LookSent account={account} />}
    </div>
  );
};
