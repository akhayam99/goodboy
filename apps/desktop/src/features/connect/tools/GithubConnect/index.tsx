import { useEffect, useId, useState } from 'react';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { useAppStore } from '../../../../store';
import { openLink } from '../../../open/openLink';
import { ConnectFrame } from '../../ConnectFrame';
import type { GithubConnectProps } from '../../githubConnectProps';
import { useGithubSignIn } from '../../hooks/useGithubSignIn';
import { workspaceRepoPathOf } from '../../workspaceRepoPathOf';
import { GithubTokenConnect } from '../GithubTokenConnect';
import { githubStepsOf } from './githubStepsOf';

const CLI_PAGE = 'https://cli.github.com';
const GITHUB_HOST = 'https://github.com';

export const GithubConnect = ({
  workspaceId,
  repo,
  right,
  why,
  hasHead,
  isFlat,
  shouldTakeFocus,
  shouldAskAtOnce,
  onDone,
  onClose,
}: GithubConnectProps) => {
  const [isToken, setIsToken] = useState(false);
  const errorId = useId();
  const ownRepo = useAppStore((state) =>
    workspaceId === null
      ? null
      : workspaceRepoPathOf({ projects: state.projects, workspaceId, host: GITHUB_HOST }),
  );
  const wanted = repo ?? ownRepo;
  const signIn = useGithubSignIn({
    workspaceId,
    repo: wanted,
    right,
    shouldAskAtOnce,
    isRepoNeeded: repo !== null,
    onDone,
  });
  const mode = useAppStore(
    (state) =>
      (workspaceId === null ? state.githubStatus : state.githubWorkspaceStatus[workspaceId])
        ?.mode ?? 'absent',
  );
  const { look, phase } = signIn;
  const wasSignedInElsewhere = phase.kind === 'ask' && mode !== 'absent';

  useEffect(() => {
    if (wasSignedInElsewhere) {
      void look();
    }
  }, [wasSignedInElsewhere, look]);

  if (isToken) {
    return (
      <GithubTokenConnect
        workspaceId={workspaceId}
        repo={wanted}
        need={right === null ? 'read' : 'write'}
        why={why}
        hasHead={hasHead}
        isFlat={isFlat}
        shouldTakeFocus
        onDone={onDone}
        onClose={onClose}
      />
    );
  }

  return (
    <ConnectFrame
      label="GitHub"
      glyph={<IntegrationGlyph provider="github" />}
      why={why ?? 'github.com'}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      onClose={onClose}
      steps={githubStepsOf({
        phase,
        errorId,
        rightWhy: right === null ? null : 'This branch changes a workflow file.',
        onInstall: () => void signIn.install(),
        onOpenCliPage: () => openLink({ url: CLI_PAGE, sessionId: null, place: 'outside' }),
        onLook: () => void look(),
        onSignIn: () => void signIn.begin({ right: null }),
        onOpenGithub: () => void signIn.openGithub(),
        onUseToken: () => {
          signIn.stop();
          setIsToken(true);
        },
        onAddRight: () => {
          if (mode === 'pat') {
            setIsToken(true);
            return;
          }
          void signIn.begin({ right });
        },
      })}
    />
  );
};
