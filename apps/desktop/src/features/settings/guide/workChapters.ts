import type { GuideChapter } from './guideChapters';
import { NAMES } from '../../../shared/utils/names';
import { workspaceStudioOf } from '../../workspace/workspaceStudioOf';
import { computerWord } from '../../../shared/platform/computerWord';

export const WORK_CHAPTERS: ReadonlyArray<GuideChapter> = [
  {
    id: 'artifacts',
    group: 'daily',
    title: 'Artifacts',
    lead: 'Plans, reports and wireframes live next to the session instead of inside a chat, with who made each and what it was built from.',
    points: [
      {
        term: 'One list',
        desc: 'All, Plans, Reports and Wireframes filter one list grouped by branch, waiting work first. Each row shows its state and one action, such as Run plan or Approve. Used rows collapse into a count.',
        controls: ['Plans', 'Reports', 'Wireframes', 'Run plan', 'Approve'],
      },
      {
        term: 'Plans',
        desc: 'A plan can give each part done-when checks and the files it expects to touch, and Run plan turns each part into a sub-agent.',
        controls: ['Run plan'],
      },
      {
        term: 'Plan beside the planner',
        desc: 'In the planner chat a plan is one row. It opens in a drawer where Approve or Run plan moves it on and Edit changes it.',
        controls: ['Approve', 'Run plan', 'Edit'],
      },
      {
        term: 'Comments on a plan',
        desc: 'Point at a part or a few words to comment. Comments stay drafts until Send to planner, and read Addressed once a new version takes them in.',
        controls: ['Send to planner', 'Addressed'],
      },
      {
        term: 'Reports',
        desc: 'Read a report as one document with an Outline, or open its file in a browser.',
        controls: ['Outline'],
      },
      {
        term: 'Wireframes',
        desc: 'Before drawing, two scouts read your code, one for screens and one for data. Compare two versions side by side.',
      },
      {
        term: 'Revisions',
        desc: 'Restoring an earlier version adds it as a new revision, so nothing later is lost.',
      },
    ],
    links: [],
  },
  {
    id: 'monitoring',
    needs: 'monitoring',
    group: 'daily',
    title: NAMES.monitoring,
    lead: 'The ports in use, who opened them down to the session, run and branch, and how to stop them, on macOS and Linux.',
    points: [
      {
        term: 'Groups',
        desc: `Pinned holds ports you add with Pin a port, with your description. Your sessions follow, each with what it runs, then Outside Goodboy; a port shows in one only.`,
        controls: ['Pin a port', 'Outside Goodboy'],
      },
      {
        term: 'A pinned port down',
        desc: 'When a pinned port stops listening, Monitoring at the bottom right names the port when you rest on it.',
      },
      {
        term: 'Rows',
        desc: 'Resting on a row shows Stop and the ⋯ menu; a right click opens the same menu: Open in browser, Pin, Hide and Copy address.',
        controls: ['Stop', 'Pin', 'Hide', 'Copy address'],
      },
      {
        term: 'Stop',
        desc: "Asks first and names who loses the port. A process that doesn't exit offers Force stop; a refused stop keeps the row with its reason.",
        controls: ['Force stop'],
      },
      {
        term: 'Leftover processes',
        desc: 'Processes an earlier run left behind, with their age. Stop leftover processes ends them.',
      },
      {
        term: 'Hidden ports',
        desc: 'Hide takes a row out of the list, and Show hidden ports shows them again.',
        controls: ['Show hidden ports'],
      },
    ],
    links: [
      {
        label: `Open ${NAMES.monitoring}`,
        target: { kind: 'ports' },
      },
    ],
  },
  {
    id: 'models',
    group: 'housekeeping',
    title: NAMES.models,
    lead: 'Models decides which providers the Lead uses, which models are heavy, standard or light, and what happens when one runs out.',
    points: [
      {
        term: 'Order',
        desc: 'Models lists the providers in order, each On, Backup or Off. Drag a row, or press Alt and an arrow, to move it. The first one with room gets the work.',
        controls: ['On', 'Backup', 'Off'],
      },
      {
        term: 'Models by weight',
        desc: 'Heavy, Standard and Light list your models. Move one between them, or turn one off. The Lead asks for a weight and an effort, and the app picks the model.',
        controls: ['Standard', 'Light'],
      },
      {
        term: 'Fallback',
        desc: 'When a provider runs out, the turn can move to the next provider the order allows, and the chat says where it went.',
      },
    ],
    links: [
      {
        label: `Open ${NAMES.models}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'models' }),
        },
      },
    ],
  },
  {
    id: 'storage',
    group: 'housekeeping',
    title: 'Storage and cleanup',
    lead: 'See what is kept on disk, free space safely, and catch a secret before it travels.',
    points: [
      {
        term: 'Worktrees',
        desc: 'Worktree folders of archived, deleted or gone sessions, with size and whether each is safe to remove. Folders with changes or running agents are skipped, with the reason.',
      },
      {
        term: 'Scope',
        desc: 'The picker in the page header cleans up this workspace, other workspaces, removed ones or all of them.',
      },
      {
        term: NAMES.branches,
        desc: `Under Worktrees, the branches safe to delete; Recently deleted restores one. Rules, Branches on Workspace says what goes after a merge: Ask first, Delete on this ${computerWord()} or Delete here and on origin. A branch with later commits stays.`,
        controls: [
          'Worktrees',
          'Recently deleted',
          'Ask first',
          'Delete on this',
          'Delete here and on origin',
        ],
      },
      {
        term: 'Other tools',
        desc: `The Claude Code, Codex and Cursor folders on this ${computerWord()}, read only, with how much came from Goodboy sessions.`,
      },
      {
        term: 'Secrets in saved scripts',
        desc: `A band of the workspace Permissions page. Saving a script checks it for keys and tokens on your ${computerWord()}; Not a secret dismisses a finding, and Flag again restores it.`,
        controls: ['Permissions', 'Flag again'],
      },
    ],
    links: [
      {
        label: `Open ${NAMES.storageAndSearch}`,
        target: {
          kind: 'studio',
          studio: { kind: 'settings', focus: { scope: 'app', section: 'storage' } },
        },
      },
      {
        label: `Open ${NAMES.branches}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'branches' }),
        },
      },
    ],
  },
];
