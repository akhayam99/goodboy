import { AUTO_CHILD_IDLE_MINUTES } from '@goodboy/core/auto';
import { PLACE_LOST_REASON } from './placeLostReason';

const REASON_TEXT: ReadonlyMap<string, string> = new Map([
  ['deadline_passed', 'It ran out of time.'],
  ['no_activity', `No output for ${AUTO_CHILD_IDLE_MINUTES} minutes. Its work is kept.`],
  ['stopped', 'It was stopped.'],
  ['declined', 'You declined this step.'],
  ['new_message', 'You wrote to the Lead before starting it.'],
  ['replaced_ask', 'The Lead asked for other work in the browser in its place.'],
  ['not_restarted', 'It stopped when Goodboy restarted.'],
  ['process_error', 'The agent ended with an error.'],
  ['app_error', 'The app hit an internal error and stopped it.'],
  ['model_not_available', "Its model isn't available on this account."],
  ['authentication', 'Its provider needs you to sign in again.'],
  ['delivered_with_note', "Done, with a note on what it couldn't do."],
  ['no_closing_envelope', 'It ended without saying whether the work was done.'],
  ['artifact_persistence_failed', "Couldn't save its result."],
  ['report_missing', 'It ended without writing its report.'],
  ['declared_blocked', "It said it can't go on."],
  ['missing_tool', "It reported it couldn't run the commands of the task."],
  ['needs_shell', 'It needs a command run, by its own account.'],
  ['no_shell', "It reported it couldn't run the commands of the task."],
  ['command_denied', "A command it ran was denied by this run's permissions."],
  ['needs_writer', 'It needs files changed, and it only reads.'],
  ['needs_branch', 'It needs a branch of its own.'],
  ['needs_role', 'It needs another kind of agent for part of the work.'],
  ['needs_decision', 'It needs the Lead to choose before it goes on.'],
  ['needs_user', 'It needs something only you can give.'],
  ['needs_dependency', 'It needs a dependency you allow.'],
  ['needs_protected_file', 'It needs a protected file changed, if you allow it.'],
  ['needs_browser', 'It needs a page in the browser.'],
  ['no_new_version', "It didn't write a new version."],
  ['lost_structure', 'Its new version lost the structure of the plan.'],
  ['stale_base', 'The version it worked on is no longer the latest.'],
]);

export const REASON_CODES: ReadonlyArray<string> = [...REASON_TEXT.keys()];

type Params = {
  readonly reason: string | null;
};

const PROSE = /^[A-Z]/;
const PLACE_LOST = `${PLACE_LOST_REASON}: `;

export const delegationReasonTextOf = ({ reason }: Params): string | null => {
  if (reason === null) {
    return null;
  }
  const known = REASON_TEXT.get(reason);
  if (known !== undefined) {
    return known;
  }
  if (reason.startsWith(PLACE_LOST)) {
    return reason.slice(PLACE_LOST.length);
  }
  return PROSE.test(reason) ? reason : null;
};
