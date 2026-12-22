import { useEffect, useState } from 'react';
import { ErrorStrip, formatError, SkeletonRow, tintClasses, type MenuEntry } from '@goodboy/ui';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { linearFetchTeamStates, type LinearWorkflowState } from './client';
import { AppMenuList } from '../../actions/AppMenuList';
import type { ChangeStateParams } from './useLinearIssueState';
import { INBOX_STATE_PRESENTATION } from '../../../shared/components/StudioDetail/RecordState';
import { linearStateCategory } from '../../../shared/detail-fields/linearStateCategory';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly projectId?: ProjectId;
  readonly issueId: string;
  readonly currentName: string;
  readonly onPick: (params: ChangeStateParams) => void;
  readonly onClose: () => void;
};

type Loaded =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'ready'; readonly states: ReadonlyArray<LinearWorkflowState> };

type EntriesParams = {
  readonly states: ReadonlyArray<LinearWorkflowState>;
  readonly currentName: string;
  readonly onPick: (params: ChangeStateParams) => void;
};

const entriesOf = ({ states, currentName, onPick }: EntriesParams): ReadonlyArray<MenuEntry> =>
  states.map((state) => {
    const presentation = INBOX_STATE_PRESENTATION[linearStateCategory({ type: state.type })];
    return {
      kind: 'item',
      key: state.id,
      label: state.name,
      icon: presentation.icon,
      iconClassName: tintClasses(presentation.tone).icon,
      isDisabled: state.name === currentName,
      onSelect: () => onPick({ stateId: state.id, name: state.name, type: state.type }),
    };
  });

export const LinearStateMenu = ({
  workspaceId,
  projectId,
  issueId,
  currentName,
  onPick,
  onClose,
}: Props) => {
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCancelled = false;
    linearFetchTeamStates({ workspaceId, issueId, projectId })
      .then((states) => {
        if (!isCancelled) {
          setLoaded({ kind: 'ready', states });
        }
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setLoaded({ kind: 'failed', message: formatError(error) });
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [workspaceId, issueId, projectId, attempt]);

  if (loaded.kind === 'loading') {
    return <SkeletonRow label="Loading states" />;
  }
  if (loaded.kind === 'failed') {
    return (
      <ErrorStrip
        labels={['states']}
        error={new Error(loaded.message)}
        onRetry={() => {
          setLoaded({ kind: 'loading' });
          setAttempt((count) => count + 1);
        }}
      />
    );
  }
  return (
    <AppMenuList
      label="Change status"
      entries={entriesOf({ states: loaded.states, currentName, onPick })}
      onClose={onClose}
    />
  );
};
