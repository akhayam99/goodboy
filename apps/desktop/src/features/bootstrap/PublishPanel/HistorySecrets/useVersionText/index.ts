import { useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { SecretVersion } from '../../../../../shared/lib/folderPublish/publishPlan';
import { createLatestOnly } from '../../../../../store/runtime/state-writes/latestOnly';
import { worktreeFileSides } from '../../../../worktree/worktree';
import { UNREADABLE } from '../hintLineOf';

type Params = {
  readonly rootPath: string;
  readonly path: string;
  readonly version: SecretVersion;
};

export type VersionText =
  | { readonly kind: 'closed' }
  | { readonly kind: 'reading' }
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'failed'; readonly message: string };

export type VersionTextModel = {
  readonly shown: VersionText;
  readonly toggle: () => Promise<void>;
};

const TEXT_KEY = 'version-text';

export const useVersionText = ({ rootPath, path, version }: Params): VersionTextModel => {
  const latestRef = useRef(createLatestOnly());
  const [shown, setShown] = useState<VersionText>({ kind: 'closed' });

  const toggle = async (): Promise<void> => {
    const claim = latestRef.current.claim({ key: TEXT_KEY });
    if (shown.kind !== 'closed') {
      setShown({ kind: 'closed' });
      return;
    }
    setShown({ kind: 'reading' });
    try {
      const sides = await worktreeFileSides({
        worktreePath: rootPath,
        path,
        oldRev: version.commit ?? 'HEAD',
        newRev: version.commit,
      });
      if (claim.isCurrent()) {
        setShown(
          sides.new === null
            ? { kind: 'failed', message: UNREADABLE }
            : { kind: 'text', text: sides.new },
        );
      }
    } catch (error) {
      if (claim.isCurrent()) {
        setShown({ kind: 'failed', message: formatError(error) });
      }
    }
  };

  return { shown, toggle };
};
