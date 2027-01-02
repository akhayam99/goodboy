import type { AppStore } from '../../store/store';
import { resolveActions } from './resolveActions';
import { actionRunKeyOf } from './actionRunKeyOf';
import { claimedRunOf } from './claimedRunOf';
import { ALL_READ } from '../../shared/lib/allRead';
import { isActionDrawn } from './isActionDrawn';
import { expiredReadsOf } from './expiredReadsOf';
import { runReadsOf } from './runReadsOf';
import { readingActionsOf } from './readingActionsOf';
import type { FactReads } from '../../shared/lib/factRead';
import { AGENT_KIND } from './kinds/agent';
import { ARTIFACT_KIND } from './kinds/artifact';
import { CHAT_KIND } from './kinds/chat';
import { CHATS_KIND } from './kinds/chats';
import { COMMIT_KIND } from './kinds/commit';
import { DIFF_KIND } from './kinds/diff';
import { DIFF_FILE_KIND } from './kinds/diffFile';
import { EXPLORE_FILE_KIND } from './kinds/exploreFile';
import { LINK_KIND } from './kinds/link';
import { CHECK_RUN_KIND } from './kinds/checkRun';
import { FIX_RUN_KIND } from './kinds/fixRun';
import { DECISION_KIND } from './kinds/decision';
import { ITEM_KIND } from './kinds/item';
import { PLAN_PART_KIND } from './kinds/planPart';
import { QUESTION_KIND } from './kinds/question';
import { PORT_KIND } from './kinds/port';
import { TERMINAL_TAB_KIND } from './kinds/terminalTab';
import { BROWSER_TAB_KIND } from './kinds/browserTab';
import { NEW_FORM_KIND } from './kinds/newForm';
import { TASK_LIST_KIND } from './kinds/taskList';
import { MAIL_KIND } from './kinds/mail';
import { VOICE_CHAT_KIND } from './kinds/voiceChat';
import { EVENT_KIND } from './kinds/event';
import { WORKSPACE_PAGE_KIND } from './kinds/workspacePage';
import { STAGE_PLACE_KIND } from './kinds/stagePlace';
import { MODEL_KIND } from './kinds/model';
import { WORKFLOW_KIND } from './kinds/workflow';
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
import { PULL_REQUEST_WITH_REMINDER_KIND } from './kinds/pullRequestWithReminder';
import { MESSAGE_KIND } from './kinds/message';
import { MOUNT_KIND } from './kinds/mount';
import { PROJECT_KIND } from './kinds/project';
import { RECORD_KIND } from './kinds/record';
import { WORKTREE_KIND } from './kinds/worktree';
import { SESSION_KIND } from './kinds/session';
import { DONE_LANE_KIND } from './kinds/doneLane';
import { SESSIONS_KIND } from './kinds/sessions';
import { REVIEW_KIND } from './kinds/review';
import { REVIEW_COMMENT_KIND } from './kinds/reviewComment';
import { WRITE_REVIEW_KIND } from './kinds/writeReview';
import { TASK_KIND } from './kinds/task';
import { SUGGESTION_KIND } from './kinds/suggestion';
import { ACTION_CARD_KIND } from './kinds/actionCard';
import { CAPTURE_LINE_KIND } from './kinds/captureLine';
import { REMINDER_KIND } from './kinds/reminder';
import { MEETING_KIND } from './kinds/meeting';
import { SAVED_COMMAND_KIND } from './kinds/savedCommand';
import { TRANSCRIPT_LINE_KIND } from './kinds/transcriptLine';
import { REPORT_ACTION_KIND } from './kinds/reportAction';
import type {
  ActionDefinition,
  ActionEnv,
  ActionRunOutcome,
  ActionViewing,
  ObjectKindDefinition,
  ObjectTarget,
  ReadingAction,
  ResolvedAction,
} from './types';

type RunActionParams = {
  readonly actionId: string;
  readonly env: ActionEnv;
  readonly choice?: string | null;
};

type PendingWordParams = {
  readonly actionId: string;
};

type ExpiryParams = {
  readonly isExpired?: boolean;
};

export type BoundObject = {
  readonly noun: string;
  readonly facts: object;
  readonly reads: FactReads;
  readonly readingOf: (params: ExpiryParams) => ReadonlyArray<ReadingAction>;
  readonly pendingWordOf: (params: PendingWordParams) => string | null;
  readonly resolve: (
    params?: ExpiryParams & {
      readonly viewing?: ActionViewing | null;
      readonly isForRun?: boolean;
    },
  ) => ReadonlyArray<ResolvedAction>;
  readonly run: (params: RunActionParams) => Promise<ActionRunOutcome>;
};

type BindParams<T, F> = {
  readonly definition: ObjectKindDefinition<T, F>;
  readonly state: AppStore;
  readonly target: T;
};

const definitionsFor = <T, F>({
  definition,
  facts,
}: {
  readonly definition: ObjectKindDefinition<T, F>;
  readonly facts: F;
}): ReadonlyArray<ActionDefinition<F>> => [
  ...(definition.adapted?.({ facts }) ?? []),
  ...definition.actions,
];

const bind = <T, F extends object>({
  definition,
  state,
  target,
}: BindParams<T, F>): BoundObject | null => {
  const facts = definition.facts({ state, target });
  if (facts === null) {
    return null;
  }
  const definitions = definitionsFor({ definition, facts });
  const reads = definition.readOf?.({ facts }) ?? ALL_READ;
  return {
    noun: definition.noun,
    facts,
    reads,
    pendingWordOf: ({ actionId }) =>
      definitions.find((candidate) => candidate.id === actionId)?.pendingLabel?.({ facts }) ?? null,
    readingOf: ({ isExpired = false }) =>
      readingActionsOf({ definitions, reads: isExpired ? expiredReadsOf({ reads }) : reads }),
    resolve: ({ viewing = null, isExpired = false, isForRun = false } = {}) => {
      if (isForRun) {
        return resolveActions({ definitions, facts, viewing, reads: runReadsOf({ reads }) });
      }
      return resolveActions({
        definitions,
        facts,
        viewing,
        reads: isExpired ? expiredReadsOf({ reads }) : reads,
      });
    },
    run: async ({ actionId, env, choice = null }) => {
      const found = definitions.find((candidate) => candidate.id === actionId);
      if (
        found === undefined ||
        !isActionDrawn({
          definition: found,
          facts,
          viewing: env.viewing,
          reads: runReadsOf({ reads }),
        })
      ) {
        return 'unchanged';
      }
      if ((found.blockedReason?.({ facts }) ?? null) !== null) {
        return 'unchanged';
      }
      const result = await found.run({ facts, env, choice });
      return result === 'unchanged' ? 'unchanged' : 'done';
    },
  };
};

type TargetParams = {
  readonly state: AppStore;
  readonly target: ObjectTarget;
};

export const bindTarget = ({ state, target }: TargetParams): BoundObject | null => {
  const bound = bindKind({ state, target });
  if (bound === null) {
    return null;
  }
  return {
    ...bound,
    run: claimedRunOf({
      bound,
      runKey: actionRunKeyOf({ target, state }),
      sessionId: 'sessionId' in target ? target.sessionId : null,
    }),
  };
};

const bindKind = ({ state, target }: TargetParams): BoundObject | null => {
  switch (target.kind) {
    case 'session':
      return bind({ definition: SESSION_KIND, state, target });
    case 'sessions':
      return bind({ definition: SESSIONS_KIND, state, target });
    case 'doneLane':
      return bind({ definition: DONE_LANE_KIND, state, target });
    case 'agent':
      return bind({ definition: AGENT_KIND, state, target });
    case 'planPart':
      return bind({ definition: PLAN_PART_KIND, state, target });
    case 'question':
      return bind({ definition: QUESTION_KIND, state, target });
    case 'artifact':
      return bind({ definition: ARTIFACT_KIND, state, target });
    case 'record':
      return bind({ definition: RECORD_KIND, state, target });
    case 'pullRequest':
      return bind({ definition: PULL_REQUEST_WITH_REMINDER_KIND, state, target });
    case 'diff':
      return bind({ definition: DIFF_KIND, state, target });
    case 'commit':
      return bind({ definition: COMMIT_KIND, state, target });
    case 'diffFile':
      return bind({ definition: DIFF_FILE_KIND, state, target });
    case 'exploreFile':
      return bind({ definition: EXPLORE_FILE_KIND, state, target });
    case 'mount':
      return bind({ definition: MOUNT_KIND, state, target });
    case 'project':
      return bind({ definition: PROJECT_KIND, state, target });
    case 'worktree':
      return bind({ definition: WORKTREE_KIND, state, target });
    case 'message':
      return bind({ definition: MESSAGE_KIND, state, target });
    case 'chat':
      return bind({ definition: CHAT_KIND, state, target });
    case 'chats':
      return bind({ definition: CHATS_KIND, state, target });
    case 'port':
      return bind({ definition: PORT_KIND, state, target });
    case 'terminalTab':
      return bind({ definition: TERMINAL_TAB_KIND, state, target });
    case 'browserTab':
      return bind({ definition: BROWSER_TAB_KIND, state, target });
    case 'newForm':
      return bind({ definition: NEW_FORM_KIND, state, target });
    case 'taskList':
      return bind({ definition: TASK_LIST_KIND, state, target });
    case 'mail':
      return bind({ definition: MAIL_KIND, state, target });
    case 'voice':
      return bind({ definition: VOICE_CHAT_KIND, state, target });
    case 'event':
      return bind({ definition: EVENT_KIND, state, target });
    case 'workspacePage':
      return bind({ definition: WORKSPACE_PAGE_KIND, state, target });
    case 'stagePlace':
      return bind({ definition: STAGE_PLACE_KIND, state, target });
    case 'model':
      return bind({ definition: MODEL_KIND, state, target });
    case 'workflow':
      return bind({ definition: WORKFLOW_KIND, state, target });
    case 'workflowList':
      return bind({ definition: WORKFLOW_LIST_KIND, state, target });
    case 'notifications':
      return bind({ definition: NOTIFICATIONS_KIND, state, target });
    case 'notification':
      return bind({ definition: NOTIFICATION_KIND, state, target });
    case 'provider':
      return bind({ definition: PROVIDER_KIND, state, target });
    case 'integration':
      return bind({ definition: INTEGRATION_KIND, state, target });
    case 'workFolder':
      return bind({ definition: WORK_FOLDER_KIND, state, target });
    case 'branch':
      return bind({ definition: BRANCH_KIND, state, target });
    case 'planComments':
      return bind({ definition: PLAN_COMMENTS_KIND, state, target });
    case 'contextSlot':
      return bind({ definition: CONTEXT_SLOT_KIND, state, target });
    case 'projectAsk':
      return bind({ definition: PROJECT_ASK_KIND, state, target });
    case 'link':
      return bind({ definition: LINK_KIND, state, target });
    case 'checkRun':
      return bind({ definition: CHECK_RUN_KIND, state, target });
    case 'fixRun':
      return bind({ definition: FIX_RUN_KIND, state, target });
    case 'decision':
      return bind({ definition: DECISION_KIND, state, target });
    case 'item':
      return bind({ definition: ITEM_KIND, state, target });
    case 'review':
      return bind({ definition: REVIEW_KIND, state, target });
    case 'reviewComment':
      return bind({ definition: REVIEW_COMMENT_KIND, state, target });
    case 'writeReview':
      return bind({ definition: WRITE_REVIEW_KIND, state, target });
    case 'task':
      return bind({ definition: TASK_KIND, state, target });
    case 'suggestion':
      return bind({ definition: SUGGESTION_KIND, state, target });
    case 'actionCard':
      return bind({ definition: ACTION_CARD_KIND, state, target });
    case 'captureLine':
      return bind({ definition: CAPTURE_LINE_KIND, state, target });
    case 'reminder':
      return bind({ definition: REMINDER_KIND, state, target });
    case 'meeting':
      return bind({ definition: MEETING_KIND, state, target });
    case 'savedCommand':
      return bind({ definition: SAVED_COMMAND_KIND, state, target });
    case 'transcriptLine':
      return bind({ definition: TRANSCRIPT_LINE_KIND, state, target });
    case 'reportAction':
      return bind({ definition: REPORT_ACTION_KIND, state, target });
    default: {
      const exhaustive: never = target;
      return exhaustive;
    }
  }
};

type RunParams = RunActionParams & {
  readonly target: ObjectTarget;
};

export const runObjectActionWithOutcome = async ({
  target,
  actionId,
  env,
  choice = null,
}: RunParams): Promise<ActionRunOutcome> =>
  (await bindTarget({ state: env.getState(), target })?.run({ actionId, env, choice })) ??
  'unchanged';

export const runObjectAction = async (params: RunParams): Promise<void> => {
  await runObjectActionWithOutcome(params);
};
