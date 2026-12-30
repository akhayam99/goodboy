import { Button, Meter } from '@goodboy/ui';
import { connectEndDateOf } from '../../../connect/connectEndDateOf';
import type { ConnectStep } from '../../../connect/connectStep';
import type { AgentFacts } from './agentFacts';
import { computerWord } from '../../../../shared/platform/computerWord';

type Params = {
  readonly facts: AgentFacts;
  readonly isReached: boolean;
  readonly onSignIn: () => void;
  readonly onCheck: () => void;
  readonly onUseAnyway: () => void;
};

const ID = 'ready';

export const readyStepOf = ({
  facts,
  isReached,
  onSignIn,
  onCheck,
  onUseAnyway,
}: Params): ConnectStep => {
  const { label, product, proof, connect } = facts;
  if (!isReached) {
    return { id: ID, status: 'later', title: 'Your plan, and how much is left' };
  }
  if (connect.phase === 'finished-unverified') {
    return {
      id: ID,
      status: 'working',
      title: `Asking ${label} who is signed in`,
      end: (
        <Button size="xs" variant="quiet" onClick={onCheck}>
          Check again
        </Button>
      ),
    };
  }
  if (!proof.canWork) {
    return {
      id: ID,
      status: 'broken',
      title: `This account can't run ${product}`,
      help: 'Its plan has no agent, so use another account or upgrade it.',
      body: (
        <div className="flex min-w-0 flex-wrap gap-tight">
          <Button size="sm" onClick={onSignIn}>
            Use another account
          </Button>
          <Button size="sm" variant="quiet" onClick={onCheck}>
            Check again
          </Button>
        </div>
      ),
    };
  }
  if (!proof.isVerified) {
    return {
      id: ID,
      status: 'done',
      title: `${label} is on this ${computerWord()}`,
      help: `${label} can't say who is signed in.`,
      body:
        connect.phase === 'success' ? null : (
          <div className="flex min-w-0 flex-wrap gap-tight">
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Sign in to ${label}`}
              onClick={onSignIn}
            >
              Sign in
            </Button>
            {connect.phase === 'cancelled' ? (
              <Button size="sm" variant="quiet" onClick={onUseAnyway}>
                {`Use ${label} anyway`}
              </Button>
            ) : null}
          </div>
        ),
    };
  }
  const who = [proof.identity, proof.plan === null ? null : `${proof.plan} plan`].filter(
    (part) => part !== null,
  );
  const endLine =
    proof.endsAt === null
      ? null
      : `This sign in ends on ${connectEndDateOf({ endsAt: proof.endsAt })}.`;
  return {
    id: ID,
    status: 'done',
    title: 'Ready to work',
    help: who.length === 0 ? null : who.join(', '),
    body:
      proof.weekLeft === null && endLine === null ? null : (
        <div className="flex min-w-0 flex-col gap-1 text-meta text-muted-foreground">
          {proof.weekLeft === null ? null : (
            <span className="flex items-center gap-tight">
              <Meter label="Left this week" value={proof.weekLeft} size="xs" className="w-16" />
              {`${proof.weekLeft}% of this week is left`}
            </span>
          )}
          {endLine === null ? null : <span>{endLine}</span>}
        </div>
      ),
  };
};
