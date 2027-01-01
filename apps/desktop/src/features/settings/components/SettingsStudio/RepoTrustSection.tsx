import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { Band, Button, EmptyLine, Notice, SkeletonRow } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { computerWord } from '../../../../shared/platform/computerWord';
import { useRepoTrustRows } from '../../hooks/useRepoTrustRows';
import { dismissRepoTrustNotice } from '../../../repoTrust/dismissRepoTrustNotice';
import { isRepoTrustNoticePending } from '../../../repoTrust/isRepoTrustNoticePending';
import { SettingAnchor } from './SettingAnchor';
import { RepoTrustRow } from './RepoTrustRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const LABEL = 'Trusted repositories';

const OTHERS = 'Not trusted';

const HINT = `Only these may load the agent settings, hooks and tools they ship. One list for every workspace on this ${computerWord()}.`;

export const RepoTrustSection = ({ workspaceId }: Props) => {
  const projects = useAppStore(
    useShallow((state) =>
      state.projects.filter(
        (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
      ),
    ),
  );
  const { rows, isLoading, error, reload } = useRepoTrustRows({ projects });
  const trusted = rows.filter((row) => row.inspection.state === 'trusted');
  const others = rows.filter((row) => row.inspection.state !== 'trusted');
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
      <div className="flex flex-col gap-section">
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
          {!isLoading && error === null && trusted.length === 0 && (
            <EmptyLine>
              {others.length === 0 ? 'No repository here ships agent settings.' : 'None yet.'}
            </EmptyLine>
          )}
          {trusted.map((row) => (
            <RepoTrustRow key={row.path} row={row} onDecided={reload} />
          ))}
        </Band>
        {others.length === 0 ? null : (
          <Band inset="content" label={OTHERS} ariaLabel={OTHERS} headingLevel={2}>
            <p className="text-ui text-muted-foreground">
              They ship agent settings, and none of them loads.
            </p>
            {others.map((row) => (
              <RepoTrustRow key={row.path} row={row} onDecided={reload} />
            ))}
          </Band>
        )}
      </div>
    </SettingAnchor>
  );
};
