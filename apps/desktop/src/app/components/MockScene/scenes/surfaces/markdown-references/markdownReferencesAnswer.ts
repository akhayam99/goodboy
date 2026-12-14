import { AUTO_PLAN_ID } from '../../u24/autoSceneSeed';

export const MARKDOWN_REFERENCES_ANSWER = [
  '## Retry limit in ledger-core',
  `I sent [[agent:mock-auto-planner|Planner]] to write the rollout and [[agent:mock-auto-implementer|Implementer]] to change the limit. The plan is in [[plan:${AUTO_PLAN_ID}|Retry rollout plan]].`,
  '- The limit is set in [[file:src/ledger/retry.ts#42|retry.ts:42]], and the call site is [[file:src/payments/applyCredit.ts#117|applyCredit.ts:117]].',
  '- It fixes [[pr:309|#309]]; Northwind asked about it in [[question:mock-question|Which region first?]].',
  'Checks on notify-relay run through [[agent:mock-auto-tester|Tester]] and [[agent:mock-auto-reviewer|Reviewer]]. An icon takes the tint of its kind of work, and the label stays plain.',
  '- [[agent:mock-archived|Archivist]] is not in this session, so its chip stays quiet.',
  'The text `[[agent:id|label]]` in code stays as written.',
].join('\n\n');
