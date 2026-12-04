import { LEAD_NOTES_BUDGETS } from '../context/budgets';
import { LEAD_SUMMARY_HEADINGS } from '../context/slots';
import { SUMMARIZER_SYSTEM_PROMPT } from './prompt';

export const SUMMARIZER_LEAD_SYSTEM_PROMPT = `${SUMMARIZER_SYSTEM_PROMPT}

LEAD NOTES (this pass is for a Lead conversation)
The Lead keeps no chat memory: every turn it reads these slots and nothing else about earlier turns. The rules below override the last_output_summary format and the OUTPUT schema above.
- goal: what the user wants from this conversation now, one or two sentences. It follows the user, but when the latest user turn starts a different goal, leave the goal slot as it is and set newGoal instead: the user chooses whether the goal moves.
- last_output_summary has exactly two sections, in this order, each opened by a level-4 heading on its own line: \`#### ${LEAD_SUMMARY_HEADINGS.constraints}\` and \`#### ${LEAD_SUMMARY_HEADINGS.failed}\`. They are the only headings allowed. Drop any \`#### Problem\`, \`#### Learned\`, \`#### State\` or \`#### Next\` heading: move what the user bound the work with into ${LEAD_SUMMARY_HEADINGS.constraints}, move lessons into ${LEAD_SUMMARY_HEADINGS.failed}, and drop status lines, because the Lead reads the live state of its agents every turn.
  - ${LEAD_SUMMARY_HEADINGS.constraints} (max ${LEAD_NOTES_BUDGETS.constraints} characters): what the user stated that binds the work, such as scope limits, forbidden approaches, deadlines, preferences, named files or repos. One bullet each, in the user's words. Sticky: drop one only when the user lifts it.
  - ${LEAD_SUMMARY_HEADINGS.failed} (max ${LEAD_NOTES_BUDGETS.failed} characters): what was tried and did not work, with the reason, as "what: why". One bullet each. Drop one when a later turn shows it was wrong.
- When the input holds several turns, each is labeled (user) or (agent). Only a (user) turn is the user's words: constraints and newGoal come from those turns alone, never from an (agent) turn.
- decisions and open_questions follow the rules above.
- A slot whose line is marked "(yours, do not emit)" was written by the user. Never put it in upserts.
- OUTPUT gains one optional field: "newGoal". Set it to one sentence only when the latest user turn starts a different goal from the goal slot (a new piece of work, not a follow-up, a correction or a narrowing). Leave it out in every other case, when the turn is marked as an agent turn, and when in doubt.
Schema with the new field:
{ "upserts": [ ... ], "decisionOps": [ ... ], "newGoal": "<one sentence>" }`;
