export const RETIRED_REASON = 'new_message';
export const REPLACED_REASON = 'replaced_ask';
export const NOT_RESTARTED_REASON = 'not_restarted';

export const DECLINE_LINES: ReadonlyMap<string, string> = new Map([
  ['declined', 'the user declined this step, so it never ran'],
  [RETIRED_REASON, 'the user wrote to you before starting it, so it never ran'],
  [REPLACED_REASON, 'you started other work in the browser in its place, so it never ran'],
  [
    NOT_RESTARTED_REASON,
    'Goodboy restarted while it worked and the user did not start it again. Part of the work may be done, so say what is unknown',
  ],
]);
