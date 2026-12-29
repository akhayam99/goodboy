import { insertSession, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type IntegrationDraft,
  type IntegrationDraftId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  openStorySqlite,
  storySqlite,
  type StoryStore,
} from '../../../storyHarness';
import { SLACK_CHANNEL, SLACK_ROOT_TS } from './fakeSlack';

export const DRAFT_WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
export const DRAFT_SESSION = brandId<SessionId>({ value: 'ses-ledger-core' });
export const DRAFT_ID = brandId<IntegrationDraftId>({ value: 'draft-1' });
export const DRAFT_BODY = 'The cron of ledger-core moved to UTC on Tuesday.';

type Params = {
  readonly useAppStore: StoryStore;
  readonly verb?: string;
  readonly target?: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly status?: string;
  readonly decidedAt?: number | null;
};

const draftNow = ({ useAppStore }: Pick<Params, 'useAppStore'>): IntegrationDraft => {
  const [draft] = useAppStore.getState().sessionSlackDrafts[DRAFT_SESSION] ?? [];
  if (draft === undefined) {
    throw new Error('no Slack draft is on screen');
  }
  return draft;
};

export const seedSlackDraft = async ({
  useAppStore,
  verb = 'reply',
  target = { channelId: SLACK_CHANNEL, threadTs: SLACK_ROOT_TS },
  body = DRAFT_BODY,
  status = 'pending',
  decidedAt = null,
}: Params) => {
  const db = await openStorySqlite();
  const session = buildStorySession({ id: DRAFT_SESSION, workspaceId: DRAFT_WORKSPACE });
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({
      id: DRAFT_WORKSPACE,
      name: 'Harborline',
      slug: 'harborline',
    }),
  });
  await insertSession(db, session);
  const now = Date.now() - 1000;
  await db.execute(
    `INSERT INTO integration_drafts
       (id, workspace_id, session_id, provider, verb, target_json, body, status,
        created_at, updated_at, decided_at)
     VALUES (?, ?, ?, 'slack', ?, ?, ?, ?, ?, ?, ?)`,
    [
      DRAFT_ID,
      DRAFT_WORKSPACE,
      DRAFT_SESSION,
      verb,
      JSON.stringify(target),
      body,
      status,
      now,
      now,
      decidedAt,
    ],
  );
  useAppStore.setState({ sessions: [session], currentWorkspaceId: DRAFT_WORKSPACE });
  await useAppStore.getState().loadSessionSlackDrafts(DRAFT_SESSION);
  return {
    current: () => draftNow({ useAppStore }),
    shown: () => useAppStore.getState().sessionSlackDrafts[DRAFT_SESSION] ?? [],
    row: async () => {
      const [row] = await storySqlite().select<{
        readonly status: string;
        readonly body: string;
        readonly target_json: string;
      }>(`SELECT status, body, target_json FROM integration_drafts WHERE id = ?`, [DRAFT_ID]);
      return row;
    },
  };
};
