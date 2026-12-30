import { onScreenSessionsOf } from '../../../shared/utils/onScreenSessionsOf';
import type { AppStore } from '../../../store/store';
import type { ObjectArgKind } from './objectArgKinds';
import { agentEntries } from './entries/agentEntries';
import { artifactEntries } from './entries/artifactEntries';
import { fileEntries } from './entries/fileEntries';
import { chatEntries } from './entries/chatEntries';
import { mountEntries } from './entries/mountEntries';
import { portEntries } from './entries/portEntries';
import { recordEntries } from './entries/recordEntries';
import { terminalTabEntries } from './entries/terminalTabEntries';
import { threadEntries } from './entries/threadEntries';
import { askEntries } from './entries/askEntries';
import { branchEntries } from './entries/branchEntries';
import { choiceEntries } from './entries/choiceEntries';
import { leadEntries } from './entries/leadEntries';
import { mailEntries } from './entries/mailEntries';
import { meetingEntries } from './entries/meetingEntries';
import { modelEntries } from './entries/modelEntries';
import { notificationEntries } from './entries/notificationEntries';
import { projectBranchEntries } from './entries/projectBranchEntries';
import { projectEntries } from './entries/projectEntries';
import { pullRequestEntries } from './entries/pullRequestEntries';
import { questionEntries } from './entries/questionEntries';
import { reviewThreadEntries } from './entries/reviewThreadEntries';
import { reminderEntries } from './entries/reminderEntries';
import { reportActionEntries } from './entries/reportActionEntries';
import { scriptEntries } from './entries/scriptEntries';
import { sessionEntries } from './entries/sessionEntries';
import { taskEntries } from './entries/taskEntries';
import { thingEntries } from './entries/thingEntries';
import { workflowEntries } from './entries/workflowEntries';
import { worktreeEntries } from './entries/worktreeEntries';
import { workspaceEntries } from './entries/workspaceEntries';
import type { IndexEntry } from './indexEntry';

type Params = {
  readonly kind: ObjectArgKind;
  readonly state: AppStore;
  readonly now: number;
  readonly choices: ReadonlyArray<string>;
  readonly agentId: string | null;
};

export const entriesOf = ({
  kind,
  state: full,
  now,
  choices,
  agentId,
}: Params): ReadonlyArray<IndexEntry> => {
  const state: AppStore = { ...full, sessions: onScreenSessionsOf({ state: full }) };
  switch (kind) {
    case 'session':
      return sessionEntries({ state, now });
    case 'project':
      return projectEntries({ state });
    case 'branch':
      return branchEntries({ state });
    case 'pullRequest':
      return pullRequestEntries({ state });
    case 'agent':
      return agentEntries({ state });
    case 'workflow':
      return workflowEntries({ state });
    case 'meeting':
      return meetingEntries({ state, now });
    case 'reminder':
      return reminderEntries({ state });
    case 'script':
      return scriptEntries({ state });
    case 'model':
      return choices.length > 0 ? choiceEntries({ choices }) : modelEntries({ state, agentId });
    case 'ask':
      return askEntries({ state });
    case 'question':
      return questionEntries({ state });
    case 'lead':
      return leadEntries({ state, now });
    case 'workspace':
      return workspaceEntries({ state });
    case 'reviewThread':
      return reviewThreadEntries({ state });
    case 'worktree':
      return worktreeEntries({ state });
    case 'projectBranch':
      return projectBranchEntries({ state });
    case 'reportAction':
      return reportActionEntries({ state });
    case 'thing':
      return thingEntries({ state, now });
    case 'artifact':
      return artifactEntries({ state });
    case 'file':
      return fileEntries({ state });
    case 'chat':
      return chatEntries({ state });
    case 'port':
      return portEntries({ state });
    case 'mount':
      return mountEntries({ state });
    case 'terminalTab':
      return terminalTabEntries({ state });
    case 'record':
      return recordEntries({ state });
    case 'notification':
      return notificationEntries({ state });
    case 'task':
      return taskEntries({ state });
    case 'mail':
      return mailEntries({ state });
    case 'thread':
      return threadEntries({ state });
    case 'place':
    case 'setting':
      return choiceEntries({ choices });
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
};
