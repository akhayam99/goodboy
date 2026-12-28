import { Button } from '@goodboy/ui';
import type { ReactNode } from 'react';
import type { ConnectStep } from '../../../connect/connectStep';
import { OpenPageButton } from '../../../connect/TokenConnect/OpenPageButton';
import type { MailConnect } from '../../hooks/useMailConnect';
import type { KnownMailbox } from '../mailboxes';
import { NoAppPassword } from './NoAppPassword';
import { ReopenButton } from './ReopenButton';
import { StepBody } from './StepBody';

type Params = {
  readonly connect: MailConnect;
  readonly known: KnownMailbox;
  readonly mac: ReactNode;
  readonly onOpen: () => void;
};

export const makeStepOf = ({ connect, known, mac, onOpen }: Params): ConnectStep => {
  const { draft, isTrying } = connect;
  const id = 'make';
  if (draft.step === 'address') {
    return { id, status: 'later', title: 'Make an app password' };
  }
  if (draft.step === 'password') {
    return {
      id,
      status: 'done',
      title: 'App password ready',
      end: isTrying ? null : (
        <ReopenButton label="Show how" onOpen={() => connect.goTo({ step: 'make' })} />
      ),
    };
  }
  return {
    id,
    status: 'current',
    title: 'Make an app password',
    help: 'A password only for Goodboy, to delete any time.',
    body: (
      <StepBody>
        <ul className="flex min-w-0 list-disc flex-col gap-1 pl-4">
          {known.how.map((line) => (
            <li key={line} className="text-ui text-foreground">
              {line}
            </li>
          ))}
        </ul>
        <div className="flex min-w-0 flex-wrap items-center gap-tight">
          <OpenPageButton label={known.page.label} onOpen={onOpen} />
          <Button size="sm" variant="quiet" onClick={() => connect.goTo({ step: 'password' })}>
            I have one
          </Button>
        </div>
        <NoAppPassword known={known} mac={mac} />
      </StepBody>
    ),
  };
};
