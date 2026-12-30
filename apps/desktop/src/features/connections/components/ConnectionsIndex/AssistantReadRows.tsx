import type { WorkspaceId } from '@goodboy/types';
import { ASSISTANT_NAME } from '../../../voice/ASSISTANT_NAME';
import { AssistantReads } from '../../../voice/privateReads/AssistantReads';
import { CONSENT_READS } from '../../../voice/privateReads/consentReads';
import { AccountsSection } from './AccountsSection';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

export const AssistantReadRows = ({ workspaceId }: Props) =>
  workspaceId === null ? null : (
    <AccountsSection id="assistant" label={ASSISTANT_NAME} rows={null}>
      {CONSENT_READS.map((read) => (
        <AssistantReads key={read.id} read={read} workspaceId={workspaceId} />
      ))}
    </AccountsSection>
  );
