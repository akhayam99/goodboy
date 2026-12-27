import type { ImportedConversation } from '@goodboy/core/session-import';
import { importToolLabelOf } from '@goodboy/core/session-import';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { MetaRow } from '@goodboy/ui';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { EarlierImport } from '../../hooks/useSessionImport';
import { ImportMessage } from './ImportMessage';
import { ImportNotices } from './ImportNotices';
import { ImportProjectField } from './ImportProjectField';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly conversation: ImportedConversation;
  readonly earlier: EarlierImport;
  readonly projectId: ProjectId | null;
  readonly isFolderKnown: boolean;
  readonly isDisabled: boolean;
  readonly onPickProject: (projectId: ProjectId | null) => void;
  readonly onOpenEarlier: () => void;
};

export const ImportPreview = ({
  workspaceId,
  conversation,
  earlier,
  projectId,
  isFolderKnown,
  isDisabled,
  onPickProject,
  onOpenEarlier,
}: Props) => {
  const { tool, title, cwd, gitBranch, messages } = conversation;
  const first = messages[0];
  const last = messages.length > 1 ? messages.at(-1) : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div className="flex min-w-0 flex-col gap-tight">
        <p className="line-clamp-2 break-words text-ui text-foreground">{title}</p>
        <MetaRow
          items={[
            <span>From {importToolLabelOf({ tool })}</span>,
            <span>{countNoun({ count: messages.length, one: 'message' })}</span>,
            cwd === null ? null : <span className="break-all">Folder {cwd}</span>,
            gitBranch === null ? null : <span className="break-all">Branch {gitBranch}</span>,
          ]}
        />
      </div>
      {first === undefined ? null : <ImportMessage label="First message" message={first} />}
      {last === undefined ? null : <ImportMessage label="Last message" message={last} />}
      <ImportProjectField
        workspaceId={workspaceId}
        projectId={projectId}
        isFolderKnown={isFolderKnown}
        isDisabled={isDisabled}
        onPick={onPickProject}
      />
      <ImportNotices
        conversation={conversation}
        earlier={earlier}
        isDisabled={isDisabled}
        onOpenEarlier={onOpenEarlier}
      />
    </div>
  );
};
