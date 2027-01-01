import { Copy } from '@goodboy/ui/icons';
import { describe, expect, it } from 'vitest';
import { AGENT_KIND } from './kinds/agent';
import { ARTIFACT_KIND } from './kinds/artifact';
import { DIFF_KIND } from './kinds/diff';
import { LINK_KIND } from './kinds/link';
import { CHECK_RUN_KIND } from './kinds/checkRun';
import { FIX_RUN_KIND } from './kinds/fixRun';
import { DECISION_KIND } from './kinds/decision';
import { ITEM_KIND } from './kinds/item';
import { PLAN_PART_KIND } from './kinds/planPart';
import { PORT_KIND } from './kinds/port';
import { TERMINAL_TAB_KIND } from './kinds/terminalTab';
import { BROWSER_TAB_KIND } from './kinds/browserTab';
import { NEW_FORM_KIND } from './kinds/newForm';
import { TASK_LIST_KIND } from './kinds/taskList';
import { MAIL_KIND } from './kinds/mail';
import { VOICE_CHAT_KIND } from './kinds/voiceChat';
import { WORKFLOW_LIST_KIND } from './kinds/workflowList';
import { NOTIFICATIONS_KIND } from './kinds/notifications';
import { NOTIFICATION_KIND } from './kinds/notification';
import { PROVIDER_KIND } from './kinds/provider';
import { INTEGRATION_KIND } from './kinds/integration';
import { WORK_FOLDER_KIND } from './kinds/workFolder';
import { BRANCH_KIND } from './kinds/branch';
import { CONTEXT_SLOT_KIND } from './kinds/contextSlot';
import { PLAN_COMMENTS_KIND } from './kinds/planComments';
import { PROJECT_ASK_KIND } from './kinds/projectAsk';
import { PROJECT_KIND } from './kinds/project';
import { PULL_REQUEST_WITH_REMINDER_KIND } from './kinds/pullRequestWithReminder';
import { CHAT_KIND } from './kinds/chat';
import { CHATS_KIND } from './kinds/chats';
import { COMMIT_KIND } from './kinds/commit';
import { DIFF_FILE_KIND } from './kinds/diffFile';
import { EXPLORE_FILE_KIND } from './kinds/exploreFile';
import { MOUNT_KIND } from './kinds/mount';
import { MESSAGE_KIND } from './kinds/message';
import { WORKTREE_KIND } from './kinds/worktree';
import { RECORD_KIND } from './kinds/record';
import { SESSION_KIND } from './kinds/session';
import { DONE_LANE_KIND } from './kinds/doneLane';
import { SESSIONS_KIND } from './kinds/sessions';
import { REVIEW_KIND } from './kinds/review';
import { REVIEW_COMMENT_KIND } from './kinds/reviewComment';
import { WRITE_REVIEW_KIND } from './kinds/writeReview';
import { SUGGESTION_KIND } from './kinds/suggestion';
import { ACTION_CARD_KIND } from './kinds/actionCard';
import { CAPTURE_LINE_KIND } from './kinds/captureLine';
import { REMINDER_KIND } from './kinds/reminder';
import { MEETING_KIND } from './kinds/meeting';
import { SAVED_COMMAND_KIND } from './kinds/savedCommand';
import { TRANSCRIPT_LINE_KIND } from './kinds/transcriptLine';
import { REPORT_ACTION_KIND } from './kinds/reportAction';
import { resolveActions } from './resolveActions';
import { ACTION_GROUPS, type ActionDefinition } from './types';

type AnyDefinition = ActionDefinition<never>;

const KINDS: ReadonlyArray<readonly [string, ReadonlyArray<AnyDefinition>]> = [
  ['session', SESSION_KIND.actions],
  ['sessions', SESSIONS_KIND.actions],
  ['doneLane', DONE_LANE_KIND.actions],
  ['agent', AGENT_KIND.actions],
  ['planPart', PLAN_PART_KIND.actions],
  ['artifact', ARTIFACT_KIND.actions],
  ['record', RECORD_KIND.actions],
  ['pullRequest', PULL_REQUEST_WITH_REMINDER_KIND.actions],
  ['commit', COMMIT_KIND.actions],
  ['diffFile', DIFF_FILE_KIND.actions],
  ['exploreFile', EXPLORE_FILE_KIND.actions],
  ['mount', MOUNT_KIND.actions],
  ['project', PROJECT_KIND.actions],
  ['worktree', WORKTREE_KIND.actions],
  ['message', MESSAGE_KIND.actions],
  ['chat', CHAT_KIND.actions],
  ['chats', CHATS_KIND.actions],
  ['diff', DIFF_KIND.actions],
  ['port', PORT_KIND.actions],
  ['terminalTab', TERMINAL_TAB_KIND.actions],
  ['browserTab', BROWSER_TAB_KIND.actions],
  ['newForm', NEW_FORM_KIND.actions],
  ['taskList', TASK_LIST_KIND.actions],
  ['mail', MAIL_KIND.actions],
  ['voice', VOICE_CHAT_KIND.actions],
  ['workflowList', WORKFLOW_LIST_KIND.actions],
  ['notifications', NOTIFICATIONS_KIND.actions],
  ['notification', NOTIFICATION_KIND.actions],
  ['provider', PROVIDER_KIND.actions],
  ['integration', INTEGRATION_KIND.actions],
  ['workFolder', WORK_FOLDER_KIND.actions],
  ['branch', BRANCH_KIND.actions],
  ['planComments', PLAN_COMMENTS_KIND.actions],
  ['contextSlot', CONTEXT_SLOT_KIND.actions],
  ['projectAsk', PROJECT_ASK_KIND.actions],
  ['link', LINK_KIND.actions],
  ['checkRun', CHECK_RUN_KIND.actions],
  ['fixRun', FIX_RUN_KIND.actions],
  ['decision', DECISION_KIND.actions],
  ['item', ITEM_KIND.actions],
  ['review', REVIEW_KIND.actions],
  ['reviewComment', REVIEW_COMMENT_KIND.actions],
  ['writeReview', WRITE_REVIEW_KIND.actions],
  ['suggestion', SUGGESTION_KIND.actions],
  ['actionCard', ACTION_CARD_KIND.actions],
  ['reminder', REMINDER_KIND.actions],
  ['captureLine', CAPTURE_LINE_KIND.actions],
  ['meeting', MEETING_KIND.actions],
  ['savedCommand', SAVED_COMMAND_KIND.actions],
  ['transcriptLine', TRANSCRIPT_LINE_KIND.actions],
  ['reportAction', REPORT_ACTION_KIND.actions],
];

describe('action registry', () => {
  it.each(KINDS)('%s: ids are unique and namespaced by the kind', (kind, actions) => {
    const ids = actions.map((action) => action.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => !id.startsWith(`${kind}.`))).toEqual([]);
  });

  it.each(KINDS)('%s: every danger verb confirms or offers undo', (_kind, actions) => {
    const unguarded = actions
      .filter((action) => action.group === 'danger')
      .filter(
        (action) =>
          action.confirm === undefined &&
          action.isUndoable !== true &&
          action.hasCustomConfirm !== true,
      )
      .map((action) => action.id);
    expect(unguarded).toEqual([]);
  });

  it('puts an action without a slot in the menu only', () => {
    const [resolved] = resolveActions({
      definitions: [
        { id: 'x', label: 'x', icon: Copy, group: 'act', when: () => true, run: () => undefined },
      ],
      facts: null,
    });
    expect(resolved?.slot).toBe('menu');
  });

  it('resolves in the order of the groups whatever the definition order', () => {
    const make = (id: string, group: (typeof ACTION_GROUPS)[number]): ActionDefinition<null> => ({
      id,
      label: id,
      icon: Copy,
      group,
      when: () => true,
      run: () => undefined,
    });
    const resolved = resolveActions({
      definitions: [
        make('d', 'danger'),
        make('s', 'stop'),
        make('c', 'copy'),
        make('a', 'act'),
        make('o', 'open'),
        make('n', 'next'),
      ],
      facts: null,
    });
    expect(resolved.map((action) => action.group)).toEqual([...ACTION_GROUPS]);
  });
});
