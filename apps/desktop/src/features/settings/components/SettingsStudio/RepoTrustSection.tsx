import { useEffect, useState } from 'react';
import { ShieldCheck } from '@goodboy/ui/icons';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import {
  Band,
  Button,
  EmptyLine,
  ICON_SIZE,
  Notice,
  SectionHeader,
  SkeletonRow,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useRepoTrustRows } from '../../hooks/useRepoTrustRows';
import { dismissRepoTrustNotice } from '../../../repoTrust/dismissRepoTrustNotice';
import { isRepoTrustNoticePending } from '../../../repoTrust/isRepoTrustNoticePending';
import { RepoTrustRow } from './RepoTrustRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const LABEL = 'Repository agent config';

const HINT = 'Agent settings, hooks and tools load only after you trust them.';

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
    <section aria-label={LABEL} className="flex flex-col gap-2">
      <SectionHeader
        label={LABEL}
        hint={HINT}
        icon={<CONCEPT_ICONS.security size={ICON_SIZE.row} aria-hidden />}
        headingLevel={2}
      />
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
      {isLoading && (
        <Band inset="content">
          <SkeletonRow label="Checking repositories" />
        </Band>
      )}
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
              disabled={isRetrying}
              onClick={() => void retry()}
            >
              Retry
            </Button>
          }
        />
      )}
      {!isLoading && error === null && rows.length === 0 && (
        <Band inset="content">
          <EmptyLine icon={ShieldCheck}>No repository here ships agent config.</EmptyLine>
        </Band>
      )}
      {rows.map((row) => (
        <RepoTrustRow key={row.project.id} row={row} onDecided={reload} />
      ))}
    </section>
  );
};
