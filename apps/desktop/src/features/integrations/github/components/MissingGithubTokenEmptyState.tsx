import type { WorkspaceId } from '@goodboy/types';
import { GithubFormBody } from '../GithubFormBody';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly compact?: boolean;
  readonly onConnected: () => void;
  readonly shouldAutoFocus?: boolean;
  readonly wrapped?: boolean;
};

export const MissingGithubTokenEmptyState = ({
  workspaceId,
  compact = false,
  onConnected,
  shouldAutoFocus = false,
  wrapped = true,
}: Props) => {
  const panel = (
    <div className="w-full min-w-0 max-w-[var(--form)] self-center">
      <GithubFormBody
        workspaceId={workspaceId}
        onConnected={onConnected}
        shouldAutoFocus={shouldAutoFocus}
      />
    </div>
  );

  if (!wrapped) {
    return panel;
  }

  return (
    <div className={compact ? 'flex justify-center py-inset' : 'flex justify-center'}>{panel}</div>
  );
};
