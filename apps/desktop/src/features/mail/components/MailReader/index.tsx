import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { useEscapeLayer } from '@goodboy/ui';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailProjectRef } from '../../inbox/mailProjectsOf';
import type { MailEntry } from '../../view/mailEntryTypes';
import { mailOpenedOf } from '../../view/mailOpenedOf';
import { mailUidKeyOf } from '../../view/mailUidKeyOf';
import type { MailOpen } from '../mailOpenTypes';
import { MailReaderList } from './MailReaderList';
import { MailReaderPane } from './MailReaderPane';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly label: string;
  readonly entries: ReadonlyArray<MailEntry>;
  readonly entry: MailEntry;
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<MailProjectRef>;
  readonly isCheckAsked: boolean;
  readonly actions: MailActions;
  readonly takeAct: () => boolean;
  readonly onOpen: MailOpen;
  readonly onBack: () => void;
};

export const MailReader = ({
  workspaceId,
  label,
  entries,
  entry,
  messages,
  projects,
  isCheckAsked,
  actions,
  takeAct,
  onOpen,
  onBack,
}: Props) => {
  useEscapeLayer(onBack);
  const at = entries.findIndex((candidate) => candidate.key === entry.key);
  const position = entries.length > 1 ? `, ${at + 1} of ${entries.length}` : '';
  const message = mailOpenedOf({ row: entry.row });
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1">
      <MailReaderList
        label={`${label}${position}`}
        entries={entries}
        openKey={entry.key}
        onOpen={onOpen}
        onBack={onBack}
      />
      <MailReaderPane
        key={message === null ? entry.key : mailUidKeyOf({ message })}
        workspaceId={workspaceId}
        entry={entry}
        messages={messages}
        projects={projects}
        isCheckAsked={isCheckAsked}
        actions={actions}
        takeAct={takeAct}
        onOpen={onOpen}
        onBack={onBack}
      />
    </div>
  );
};
