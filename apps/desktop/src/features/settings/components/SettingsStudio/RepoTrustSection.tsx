import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { Band, Button, EmptyLine, Notice, SkeletonRow } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useRepoTrustRows } from '../../hooks/useRepoTrustRows';
import { dismissRepoTrustNotice } from '../../../repoTrust/dismissRepoTrustNotice';
import { isRepoTrustNoticePending } from '../../../repoTrust/isRepoTrustNoticePending';
import { SettingAnchor } from './SettingAnchor';
import { RepoTrustRow } from './RepoTrustRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const LABEL = 'Trusted repositories';

const HINT = 'Only these may load the agent settings, hooks and tools they ship.';

export const RepoTrustSection = ({ workspaceId }: Props) => {
  const projects = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) =>
          project.workspaceId === workspaceId &&
          project.kind === 'repo' &&
          project.disconnectedAt === undefined,
      ),
    ),
  );
  const { rows, isLoading, error, reload } = useRepoTrustRows({ projects });
  const [isNoticeShown, setIsNoticeShown] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const retry = async () => {
    setIsRetrying(true);
    try {
      await reload();
    } finally {
      setIsRetrying(false);
    }
  };

  useEffect(() => {
    void isRepoTrustNoticePending().then(setIsNoticeShown);
  }, []);

  return (
    <SettingAnchor rowKey="trusted-repositories">
      <Band inset="content" label={LABEL} ariaLabel={LABEL} headingLevel={2}>
        <p className="text-ui text-muted-foreground">{HINT}</p>
        {isNoticeShown && (
          <Notice
            tone="info"
            placement="inline"
            title="Your projects keep their agent config."
            body="Projects you had before are trusted as they are."
            actions={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsNoticeShown(false);
                  void dismissRepoTrustNotice();
                }}
              >
                Dismiss notice
              </Button>
            }
          />
        )}
        {isLoading && <SkeletonRow label="Checking repositories" />}
        {error !== null && (
          <Notice
            tone="danger"
            placement="inline"
            title="Couldn't check the repositories."
            body={error}
            actions={
              <Button
                variant="secondary"
                size="sm"
                isBusy={isRetrying}
                onClick={() => void retry()}
              >
                Retry
              </Button>
            }
          />
        )}
        {!isLoading && error === null && rows.length === 0 && (
          <EmptyLine>No repository here ships agent settings.</EmptyLine>
        )}
        {rows.map((row) => (
          <RepoTrustRow key={row.project.id} row={row} onDecided={reload} />
        ))}
      </Band>
    </SettingAnchor>
  );
};
