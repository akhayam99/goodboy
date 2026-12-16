import type { CaptureImage } from './CaptureImage';

export const GUIDE_CAPTURES = {
  desk: {
    name: 'desk',
    width: 2136,
    height: 1494,
    alt: 'The overview of the Harborline session Stop retried webhooks posting a second credit: issue HBL-412, $3.47 and 5h 51m of agent time, the next step, and payments-api on branch hl/fix-duplicate-credit with pull request #318 in review',
    crop: { x: 0, y: 0, w: 712, h: 498, bw: 712 },
  },
  board: {
    name: 'board',
    width: 4398,
    height: 2346,
    alt: 'The Harborline board with sessions in five lanes: Open 3, Running 4 with two waiting on a question, In review 2 with pull requests #318 and #90, Done 2 and Archive 2',
    crop: { x: 0, y: 0, w: 1466, h: 782, bw: 1466 },
  },
  agents: {
    name: 'agents',
    width: 3352,
    height: 1968,
    alt: 'One Lead with 10 agents on a task: four done, an Implementer, a Tester and a Docs agent running at the same time, a Reviewer waiting on you and an Implementer waiting for the Reviewer',
    crop: { x: 0, y: 0, w: 838, h: 492, bw: 838 },
  },
  files: {
    name: 'files',
    width: 4398,
    height: 1902,
    alt: 'The Changes tab of branch hl/fix-duplicate-credit: six changed files in a tree on the left, and the diff of ledgerClient.ts with Viewed and Comment on the file',
    crop: { x: 0, y: 0, w: 1466, h: 634, bw: 1466 },
  },
  context: {
    name: 'context',
    width: 4398,
    height: 2622,
    alt: 'The Context tab of the session Stop retried webhooks posting a second credit: numbered decisions, one replaced, one withdrawn and one reworded, each with the reply it came from',
    crop: { x: 0, y: 0, w: 1466, h: 874, bw: 1466 },
  },
  spend: {
    name: 'spend',
    width: 4398,
    height: 2622,
    alt: 'The Spend view for Claude: $151.72 of a $170.00 monthly limit used, 89 percent, a warning at 80 percent, and the cost by model',
    crop: { x: 0, y: 0, w: 1466, h: 874, bw: 1466 },
  },
  workflows: {
    name: 'workflows',
    width: 4398,
    height: 1146,
    alt: 'The Lead and workflows settings with three saved workflows: Trace and fix, Harden an endpoint and Migrate a contract, each with its number of steps',
    crop: { x: 0, y: 0, w: 1466, h: 382, bw: 1466 },
  },
} as const satisfies Record<string, CaptureImage>;
