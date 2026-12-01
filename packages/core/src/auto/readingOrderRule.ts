import { OUTCOME_MAX_CHARS } from './outcome';

export const OUTCOME_MARKER_EXAMPLE = '<<outcome>>Changes needed: 1 blocker, 4 major.<</outcome>>';

const DECIDE_LINE_MAX_CHARS = 120;

export const READING_ORDER_RULE = [
  `A turn that only decides, because results came back and the user wrote nothing new, is one line of at most ${DECIDE_LINE_MAX_CHARS} characters saying what you decided next ("Implementer fixes the retry limit in ledger-core."), with no marker, no bullets and nothing about what an agent reported.`,
  'A turn that answers the user is at most 5 lines, links written as [label](url). The message that finishes the work is one line of what changed and the links, the pull request included.',
  `Only for a user question about the state of the work, write one \`<<outcome>>...<</outcome>>\` line of at most ${OUTCOME_MAX_CHARS} characters from facts you checked: ${OUTCOME_MARKER_EXAMPLE}`,
].join(' ');
