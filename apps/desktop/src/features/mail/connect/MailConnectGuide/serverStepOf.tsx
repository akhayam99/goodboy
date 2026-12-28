import { Button } from '@goodboy/ui';
import type { ReactNode } from 'react';
import { ConnectTextField } from '../../../connect/ConnectFrame/ConnectTextField';
import type { ConnectStep } from '../../../connect/connectStep';
import type { MailConnect } from '../../hooks/useMailConnect';
import { ReopenButton } from './ReopenButton';
import { StepBody } from './StepBody';

type Params = {
  readonly connect: MailConnect;
  readonly mac: ReactNode;
};

export const serverStepOf = ({ connect, mac }: Params): ConnectStep => {
  const { draft, failure, isTrying } = connect;
  const id = 'server';
  if (draft.step === 'address') {
    return { id, status: 'later', title: 'Check the server' };
  }
  if (draft.step === 'password') {
    return {
      id,
      status: 'done',
      title: draft.host,
      end: isTrying ? null : (
        <ReopenButton label="Change server" onOpen={() => connect.goTo({ step: 'server' })} />
      ),
    };
  }
  return {
    id,
    status: failure === null ? 'current' : 'broken',
    title: failure?.title ?? 'Check the server',
    help: failure?.help ?? 'This is a guess. Your provider calls it the IMAP server.',
    body: (
      <StepBody>
        <div className="flex w-full min-w-0 flex-col gap-tight">
          <ConnectTextField
            label="Server"
            placeholder="imap.company.com"
            value={draft.host}
            onType={(value) => connect.typeHost({ value })}
            onEnter={connect.settleServer}
          />
          <ConnectTextField
            label="Port"
            placeholder="993"
            value={draft.port}
            onType={(value) => connect.typePort({ value })}
            onEnter={connect.settleServer}
          />
        </div>
        <Button size="sm" disabled={!connect.isServerWhole} onClick={connect.settleServer}>
          Continue
        </Button>
        {failure?.isMacWay === true ? mac : null}
      </StepBody>
    ),
  };
};
