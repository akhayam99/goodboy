import { Button } from '@goodboy/ui';
import type { ReactNode } from 'react';
import { ConnectTextField } from '../../../connect/ConnectFrame/ConnectTextField';
import type { ConnectStep } from '../../../connect/connectStep';
import type { MailConnect } from '../../hooks/useMailConnect';
import type { KnownMailbox } from '../mailboxes';
import { ReopenButton } from './ReopenButton';
import { StepBody } from './StepBody';
import { microsoftHelp } from './microsoftHelp';

type Params = {
  readonly connect: MailConnect;
  readonly known: KnownMailbox | null;
  readonly mac: ReactNode;
};

type Note = Readonly<{ title: string | null; help: string | null; hasMac: boolean }>;

type NoteParams = Pick<Params, 'connect'>;

const NO_NOTE: Note = { title: null, help: null, hasMac: false };

const addressNoteOf = ({ connect }: NoteParams): Note => {
  const { read, failure, isConnected } = connect;
  if (failure !== null) {
    return { title: failure.title, help: failure.help, hasMac: failure.isMacWay };
  }
  if (isConnected) {
    return {
      title: 'This mailbox is already connected',
      help: 'Type another address.',
      hasMac: false,
    };
  }
  switch (read.kind) {
    case 'microsoft':
      return {
        title: 'Microsoft takes no app password for mail',
        help: microsoftHelp(),
        hasMac: true,
      };
    case 'notIcloud':
      return {
        title: "This isn't an iCloud address",
        help: 'Use the one that ends in icloud.com, me.com or mac.com.',
        hasMac: false,
      };
    case 'ready':
      return read.isWork
        ? {
            title: null,
            help: 'For a work or school account, your organization decides.',
            hasMac: true,
          }
        : NO_NOTE;
    case 'unfinished':
      return NO_NOTE;
    default: {
      const unreachable: never = read;
      return unreachable;
    }
  }
};

export const addressStepOf = ({ connect, known, mac }: Params): ConnectStep => {
  const { draft, read, isConnected, isTrying } = connect;
  const id = 'address';
  if (draft.step !== 'address') {
    return {
      id,
      status: 'done',
      title: draft.address.trim(),
      end: isTrying ? null : (
        <ReopenButton label="Change address" onOpen={() => connect.goTo({ step: 'address' })} />
      ),
    };
  }
  const note = addressNoteOf({ connect });
  return {
    id,
    status: note.title === null ? 'current' : 'broken',
    title: note.title ?? `Type your ${known?.name ?? 'mail'} address`,
    help: note.help,
    body: (
      <StepBody>
        <div className="flex w-full min-w-0 flex-col">
          <ConnectTextField
            label="Address"
            type="email"
            placeholder={known?.placeholder ?? 'name@company.com'}
            value={draft.address}
            onType={(value) => connect.typeAddress({ value })}
            onEnter={connect.settleAddress}
          />
        </div>
        <Button
          size="sm"
          disabled={read.kind !== 'ready' || isConnected}
          onClick={connect.settleAddress}
        >
          Continue
        </Button>
        {note.hasMac ? mac : null}
      </StepBody>
    ),
  };
};
