import { AGENT_NEED } from '../../../providers/agentNeeds';
import type { AgentRow } from '../agentRowOf';

type Params = {
  readonly row: AgentRow;
};

export const accountDetailOf = ({ row }: Params): string => {
  switch (row.state) {
    case 'signin':
    case 'failed':
      return `${row.product} is here, not signed in`;
    case 'signing':
    case 'installing':
      return 'Working on it';
    case 'wrong-plan':
      return 'Signed in with a plan that has no agent';
    case 'broken':
      return `${row.product} is here, but it doesn't start`;
    case 'outdated':
      return `${row.product} is here, too old to sign in`;
    case 'unchecked':
      return `Couldn't check. ${row.failure ?? 'It gave no answer.'}`;
    case 'looking':
      return `${row.label} is still answering`;
    case 'ready':
      return `${row.product} is here, but can't say who is signed in`;
    case 'missing':
      return AGENT_NEED[row.id] ?? row.product;
    default: {
      const unreachable: never = row.state;
      return unreachable;
    }
  }
};
