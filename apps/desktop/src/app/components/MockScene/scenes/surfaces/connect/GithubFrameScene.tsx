import { useEffect, useState } from 'react';
import { GithubConnect } from '../../../../../../features/connect/tools/GithubConnect';
import type { GithubRight } from '../../../../../../features/integrations/github/signIn';
import { seedBoardScene } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { PageSheet } from '../../PageSheet';
import { useSceneClicks } from '../../audit/useSceneClicks';

type Props = {
  readonly isInstalled?: boolean;
  readonly isSignedIn?: boolean;
  readonly right?: GithubRight | null;
  readonly isSeen?: boolean;
  readonly labels?: ReadonlyArray<string>;
};

const NOOP = () => undefined;
const CLICK_MS = 120;
const NO_CLICKS: ReadonlyArray<string> = [];
const REPO = 'northwind/payments-api';

const PROOF = {
  user: 'robin-hale',
  name: 'Robin Hale',
  scopes: ['gist', 'read:org', 'repo'],
  repo: { name: REPO, canPush: true },
  issueCount: 3,
  issues: [
    { number: 212, title: 'Retried webhooks post a second credit' },
    { number: 209, title: 'Settlement export rounds a cent off' },
    { number: 197, title: 'Rotate the processor signing secret' },
  ],
};

const TICKET = {
  runId: 'scene-run',
  code: 'WDJB-MJHT',
  url: 'https://github.com/login/device',
  isShared: false,
};

export const GithubFrameScene = ({
  isInstalled = true,
  isSignedIn = false,
  right = null,
  isSeen = true,
  labels = NO_CLICKS,
}: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    mockSceneIpc((command) => {
      switch (command) {
        case 'gh_status':
          return {
            available: isInstalled,
            mode: isSignedIn ? 'gh-cli' : 'absent',
            version: '2.102.0',
            user: isSignedIn ? PROOF.user : null,
            scopes: [],
            scoped: false,
          };
        case 'gh_install_way':
          return 'homebrew';
        case 'gh_sign_in_start':
          return TICKET;
        case 'gh_sign_in_wait':
          return new Promise(NOOP);
        case 'gh_account_proof':
          return isSeen ? PROOF : { ...PROOF, repo: null };
        default:
          return undefined;
      }
    });
    setIsReady(true);
  }, [isInstalled, isSignedIn, isSeen]);

  useSceneClicks({ isReady, labels, selector: 'button', match: 'prefix', intervalMs: CLICK_MS });

  if (!isReady) {
    return null;
  }
  return (
    <main className="flex h-screen overflow-hidden bg-background text-foreground">
      <PageSheet>
        <div className="flex min-w-0 flex-1 flex-col p-default">
          <h1 className="sr-only">Connect GitHub</h1>
          <div className="w-full max-w-[var(--form)]">
            <GithubConnect
              workspaceId={null}
              repo={REPO}
              right={right}
              why={null}
              hasHead
              isFlat={false}
              shouldTakeFocus
              shouldAskAtOnce
              onDone={NOOP}
              onClose={NOOP}
            />
          </div>
        </div>
      </PageSheet>
    </main>
  );
};
