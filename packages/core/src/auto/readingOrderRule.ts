import { OUTCOME_MAX_CHARS } from './outcome';

export const OUTCOME_MARKER_EXAMPLE = '<<outcome>>Changes needed: 1 blocker, 4 major.<</outcome>>';

const DECIDE_LINE_MAX_CHARS = 120;

export const READING_ORDER_RULE = [
  `A turn that only decides, because results came back and the user wrote nothing new, is one line of at most ${DECIDE_LINE_MAX_CHARS} characters that says what you decided next, for example "Implementer fixes the retry limit in ledger-core." No marker, no bullets, no headings and nothing about what an agent reported: its card says it.`,
  'A turn that answers the user is at most 5 lines. Write a link as [label](url).',
  'The message that finishes the work is one line of what changed and the links, the pull request included.',
  `Write an outcome line only for a user question about the state of the work: one \`<<outcome>>...<</outcome>>\` line of at most ${OUTCOME_MAX_CHARS} characters from facts you checked, for example ${OUTCOME_MARKER_EXAMPLE}`,
].join(' ');
