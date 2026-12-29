import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { mailReaderModelsOf } from '../work/mailReaderModelsOf';
import { NO_MAIL_READER } from '../work/NO_MAIL_READER';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

const NO_WORKSPACE = 'Open a workspace first.';
const NOT_LISTED = "The mailboxes aren't known yet. Ask again in a moment.";
const NONE = 'No mailbox is connected. One is connected on the Mail page.';
const NOT_SHOWN = 'This workspace shows no mailbox. One is chosen on the Mail page.';
const NOT_READ = "The mail isn't read yet. Ask again in a minute.";
const FAILED = "The mailbox can't be read right now. The Mail page says why.";

export const noMailReasonOf = ({ state, workspaceId }: Params): string | null => {
  if (workspaceId === null) {
    return NO_WORKSPACE;
  }
  if (state.mailAccounts === null) {
    return NOT_LISTED;
  }
  if (state.mailAccounts.length === 0) {
    return NONE;
  }
  if (!state.mailWorkspaceAccounts.some((row) => row.workspaceId === workspaceId)) {
    return NOT_SHOWN;
  }
  if (mailReaderModelsOf({ state, workspaceId }).length === 0) {
    return NO_MAIL_READER;
  }
  const inbox = state.mailInboxes[workspaceId];
  if (inbox?.list == null) {
    return inbox?.error == null ? NOT_READ : FAILED;
  }
  return null;
};
