import { Button } from '@goodboy/ui';
import type { ReactNode } from 'react';
import { KEY_STORAGE_NOTE } from '../../../../shared/copy/storageNotes';
import type { ConnectStep } from '../../../connect/connectStep';
import type { MailConnect } from '../../hooks/useMailConnect';
import type { KnownMailbox } from '../mailboxes';
import { MailPasswordField } from './MailPasswordField';
import { NoAppPassword } from './NoAppPassword';
import { StepBody } from './StepBody';

type Params = {
  readonly connect: MailConnect;
  readonly known: KnownMailbox | null;
  readonly mac: ReactNode;
};

export const passwordStepOf = ({ connect, known, mac }: Params): ConnectStep => {
  const { draft, failure, isTrying, hint, hasPassword } = connect;
  const id = 'password';
  const title = known === null ? 'Type your password' : 'Paste it here';
  if (draft.step !== 'password') {
    return { id, status: 'later', title };
  }
  const hasMac = failure?.isMacWay === true;
  const settled = failure === null ? 'current' : 'broken';
  return {
    id,
    status: isTrying ? 'working' : settled,
    title: isTrying ? 'Trying…' : (failure?.title ?? title),
    help: failure?.help ?? KEY_STORAGE_NOTE,
    body: (
      <StepBody>
        <MailPasswordField
          label={known === null ? 'Password' : 'App password'}
          typed={connect.typed}
          isTrying={isTrying}
          isInvalid={failure !== null}
          onType={(value) => connect.type({ value })}
          onEnter={() => void connect.connect()}
        />
        {hint === null ? null : (
          <p aria-live="off" className="text-meta tabular-nums text-muted-foreground">
            {hint}
          </p>
        )}
        <Button
          size="sm"
          isBusy={isTrying}
          busyLabel="Connecting"
          disabled={!hasPassword}
          onClick={() => void connect.connect()}
        >
          {failure?.canRetry === true ? 'Retry' : 'Connect mailbox'}
        </Button>
        {isTrying || known === null ? null : (
          <NoAppPassword known={known} mac={hasMac ? null : mac} />
        )}
        {hasMac ? mac : null}
      </StepBody>
    ),
  };
};
