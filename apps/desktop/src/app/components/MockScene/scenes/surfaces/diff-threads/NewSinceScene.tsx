import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../../store';
import { selectDisplayedMount } from '../../../../../../store/slices/project-mounts/selectors';
import {
  reviewedKeyOf,
  saveReviewedBlobs,
  saveReviewedContents,
} from '../../../../../../features/diff/lib/reviewedFiles';
import { fileContentsOf } from '../../../../../../features/diff/lib/fileContentsOf';
import { ShellFrame } from '../../shellChrome';
import { CTX_SESSION, CTX_SESSION_ID, seedContextBase } from '../../brand/contextBase';
import {
  APPLY_WEBHOOK_PATH,
  BRANCH_FILES_PATCH,
  POST_CREDIT_PATH,
} from '../../brand/contextDiffPatch';
import { DiffStage, handlersFor } from '../../brand/DiffStage';
import type { FakeHandlers } from '../../brand/fakeTauri';

const HOLD_MS = 60_000;
const LOOKED_MINUTES_AGO = 12;
const OLDER_LOOK = 'an older look';
const SEEN_VERSION = '5d2e8b1c81f4a20d95e73b6f10c8a4d29e75b3f6';

const SINCE_PATCH = [
  `diff --git a/${APPLY_WEBHOOK_PATH} b/${APPLY_WEBHOOK_PATH}`,
  'index 5d2e8b1..8e4b7d0 100644',
  `--- a/${APPLY_WEBHOOK_PATH}`,
  `+++ b/${APPLY_WEBHOOK_PATH}`,
  '@@ -24,5 +24,7 @@ export const applyWebhook = async (event: ProcessorEvent) => {',
  '     return { status: 200, credited: true };',
  '   } catch (error) {',
  "+    if (isUniqueViolation(error, 'processed_events_account_event')) {",
  '+      return { status: 200, credited: false };',
  '     }',
  '     throw error;',
  '   }',
  '',
].join('\n');

const HANDLERS: FakeHandlers = {
  ...handlersFor(BRANCH_FILES_PATCH),
  worktree_diff_since_viewed: () => SINCE_PATCH,
  worktree_save_viewed: () => ({}),
  'plugin:event|listen': () => new Promise<never>(() => undefined),
};

const seedLooks = (): void => {
  const mount = selectDisplayedMount({ state: useAppStore.getState(), sessionId: CTX_SESSION_ID });
  const key = reviewedKeyOf({
    sessionId: CTX_SESSION_ID,
    view: { kind: 'branch' },
    mountId: mount?.mountId ?? null,
  });
  const contentOf = fileContentsOf({ patch: BRANCH_FILES_PATCH });
  const contents = new Map([
    [POST_CREDIT_PATH, contentOf({ path: POST_CREDIT_PATH })],
    [APPLY_WEBHOOK_PATH, OLDER_LOOK],
  ]);
  const current = saveReviewedContents({
    key,
    current: {},
    contents,
    at: Date.now() - LOOKED_MINUTES_AGO * 60_000,
  });
  saveReviewedBlobs({ key, current, contents, blobs: { [APPLY_WEBHOOK_PATH]: SEEN_VERSION } });
};

export const NewSinceScene = () => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedContextBase({ lens: 'branch' });
    useAppStore.setState({
      diffFocus: {},
      branchTab: { [CTX_SESSION_ID]: 'files' },
      loadDiffComments: async () => undefined,
      loadResolveSession: async () => undefined,
      drawer: null,
    });
    seedLooks();
    setIsReady(true);
  }, []);
  return isReady ? (
    <ShellFrame
      session={CTX_SESSION}
      main={<DiffStage handlers={HANDLERS} centerNote={false} holdMs={HOLD_MS} />}
    />
  ) : null;
};
