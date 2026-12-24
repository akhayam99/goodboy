import { useEffect, useState } from 'react';
import { BranchPage } from '../../../../../../features/branch/components/BranchPage';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { useAppStore } from '../../../../../../store';
import { branchPlace } from '../../../../../../store/slices/navigation/place';
import { WorktreeSceneColumn } from '../../WorktreeSceneColumn';
import { mockSceneIpc } from '../../mockSceneIpc';
import {
  PR_PAGE_SESSION,
  PR_PAGE_WORKTREE,
  applyPrPageSeed,
  prPageIpc,
} from '../../u23/prPageSeed';

type Props = {
  readonly step: 'menu' | 'copied';
};

const POLL_MS = 100;

const seed = (): void => {
  applyPrPageSeed({ variant: 'github' });
  const base = prPageIpc({ behind: 0 });
  mockSceneIpc((command, payload) => {
    if (command === 'worktree_inspect') {
      return {
        kind: 'registered',
        path: PR_PAGE_WORKTREE,
        isMain: false,
        isLocked: false,
        lockReason: null,
      };
    }
    if (command === 'worktree_carry_into') {
      return [
        { path: '.env.local', status: 'copied', isSecret: true, keptOut: [] },
        { path: '.env', status: 'skipped-exists', isSecret: true, keptOut: [] },
      ];
    }
    return base(command, payload);
  });
  useAppStore.setState({ readProjectValue: async () => '[".env",".env.local"]' });
  useAppStore.getState().navigate({
    to: branchPlace({ sessionId: PR_PAGE_SESSION.id, mountPath: PR_PAGE_WORKTREE, tab: 'pr' }),
    mode: 'replace',
  });
};

const menuButton = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('button[aria-label="Branch actions"]');

const copyRow = (): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (item) => item.textContent?.startsWith('Copy setup files') === true,
  ) ?? null;

export const CopySetupFilesScene = ({ step }: Props) => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seed();
    setIsReady(true);
  }, []);
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const targets = step === 'copied' ? [menuButton, copyRow] : [menuButton];
    const timer = window.setInterval(() => {
      const target = targets[0]?.() ?? null;
      if (target === null) {
        return;
      }
      targets.shift();
      target.click();
      if (targets.length === 0) {
        window.clearInterval(timer);
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isReady, step]);
  if (!isReady) {
    return null;
  }
  return (
    <ToastProvider>
      <main className="h-screen overflow-hidden bg-background text-foreground">
        <WorktreeSceneColumn headSession={PR_PAGE_SESSION}>
          <BranchPage session={PR_PAGE_SESSION} workingDir={PR_PAGE_WORKTREE} />
        </WorktreeSceneColumn>
      </main>
    </ToastProvider>
  );
};
