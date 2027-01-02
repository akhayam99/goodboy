import type { GuideChapter } from './guideChapters';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { NAMES } from '../../../shared/utils/names';
import { workspaceStudioOf } from '../../workspace/workspaceStudioOf';

export const START_CHAPTERS: ReadonlyArray<GuideChapter> = [
  {
    id: 'overview',
    group: 'start',
    title: 'What is Goodboy',
    lead: 'One goal in, a reviewed branch out. Each session has one goal, with its own agents, branches and history.',
    points: [
      {
        term: 'Your own CLIs',
        desc: "Your agents run in each provider's own CLI. Your sign in, usage and plan stay there.",
      },
      {
        term: 'Setup',
        desc: 'The first launch is one page: the agent that works first, your code and a first task. It fills itself in. Set up later closes it, and Go on opens it where you stopped.',
      },
    ],
    links: [],
  },
  {
    id: 'kickoff',
    group: 'start',
    title: 'Start a session',
    lead: 'A session starts from one goal: write it or pick one from Tasks, then pick the kind of run. It stays a draft until you press Start or Start blank.',
    points: [
      {
        term: 'Plan',
        desc: 'The Lead plans it. Use a workflow, in the + menu, gives it the steps of one you saved.',
      },
      {
        term: NAMES.start,
        desc: 'Press no kind and a Lead plans the run; @Scout starts that role alone. Esc closes the draft, asking first if you wrote something.',
      },
      {
        term: 'Start from Tasks',
        desc: `${NAMES.start}, on an issue in Tasks, opens New session with the issue linked and its goal written in. Pick from Tasks does the same on the page, with a tab per source.`,
      },
      {
        term: 'Pin folders',
        desc: 'The folders chip reads Auto picks: an agent adds the folder it must edit. Pin folders there from Starred, Recent or All projects, and star a row to keep it on top.',
      },
      {
        term: 'New menu',
        desc: "New, in a session's Overview header, opens Start a run on Runs, or Write a report and Draw a wireframe, each a form in a pane.",
      },
      {
        term: 'Start blank',
        desc: 'Opens the session on its Overview, to add the goal, folders and work later.',
      },
    ],
    links: [{ label: 'Start a new session', target: { kind: 'newSession' } }],
  },
  {
    id: 'agents',
    group: 'start',
    title: 'The Lead and its agents',
    lead: 'An agent is one run of a provider CLI inside a session. Its role sets its instructions, its default model and what it hands back.',
    points: [
      {
        term: 'Roles',
        desc: 'Scout, Plan, Implement, Debug, Test, Review, Docs, Resolve and Generalist. Resolve answers review comments, never as a workflow step.',
      },

      {
        term: 'Runs page',
        desc: 'Every run of the session, what needs you first. Each agent opens as one page with its brief and what came back.',
      },
      {
        term: 'The Lead',
        desc: 'Leads each new run: reads the code, sizes the work and starts the agents it needs, under a limit. A small change gets one Implement agent.',
      },
      {
        term: NAMES.sendToLeadReadOnly,
        desc: 'Hands the Lead an agent you started; Take back from the Lead returns it to you. A Lead that stops on a problem offers Retry.',
      },
      {
        term: 'Overview',
        desc: 'Reads the state, Needs you, Now, Next, Projects and Activity. Ask opens in a pane beside it. Enter runs the move in front.',
      },
    ],
    links: [],
  },
  {
    id: 'answer',
    group: 'start',
    title: 'Approve, answer, stop',
    lead: 'A run comes to you when it needs a yes, an answer or more room. Everything that waits is in Needs you.',
    points: [
      {
        term: 'How far it goes',
        desc: 'Runs with a Lead, under Initiative, sets from 1 to 5 how far a run goes before it asks you. To stop pushing without your yes, pick 1 or 2: here the app does the git push, and then it always asks first. Or forbid git push in Permission rules: then it asks at any level.',
      },
      {
        term: 'Approve a plan',
        desc: 'Approve, on the plan, lets the work begin. Edit changes it first.',
      },
      {
        term: 'Forbid something',
        desc: 'In Initiative, under Permission rules, Add rule forbids a command: pick Never, then This workspace or All workspaces. Of the agents, only Claude agents keep to it. The app asks before its own push.',
      },
      {
        term: 'Open questions',
        desc: 'Each question is a tile in Needs you: pick an answer by its number and press Enter, or write your own. Let an agent decide hands it to an agent.',
      },
      {
        term: 'First check and stop',
        desc: 'The Lead reports the first check before any agent writes. A failed check offers Switch to, Continue with or Stop the run.',
      },
      {
        term: NAMES.spendCap,
        desc: 'Limits, in Rules on Workspace, sets where each run pauses. Raise it and the run goes on.',
      },
      {
        term: 'Talking to an agent',
        desc: `Enter queues your message for the next turn, and ${shortcutGlyphs('composer.submit')} sends it now. Stop names what it stops and offers Continue. A message that can't start reads Not delivered, with Retry.`,
      },
    ],
    links: [
      {
        label: `Open ${NAMES.initiative}`,
        target: { kind: 'studio', studio: workspaceStudioOf({ section: 'initiative' }) },
      },
    ],
  },
  {
    id: 'review',
    group: 'start',
    title: 'Review and merge',
    lead: 'One page per branch, so you read the code, fix review comments and merge without leaving the app.',
    points: [
      {
        term: 'Branch page',
        desc: 'Each branch is a row on the Overview. Click it and its page opens in place, on the tab its state names: Pull request, Changes, Comments, Checks, Commits and Runs. Its header opens a terminal, the browser or a new run there.',
      },
      {
        term: 'Pull request',
        desc: 'One line says if it can merge, a list what is left, next step first. Add reviewers or merge the ways the host allows; with none yet, a create form offers Write with Scribe.',
      },

      {
        term: NAMES.comments,
        desc: 'Threads and notes, grouped Needs you, Working and Done. A row opens the code, the thread and Fix, Reply and Skip on F, R and S.',
      },
      {
        term: 'Fix comments',
        desc: 'In the Branch header, one agent works through the comments you check, in its own copy of the branch. Each ends in a fix, reply or question, and nothing leaves until Push.',
      },
      {
        term: 'Changes',
        desc: 'The diff, with its files in a rail on the left, Changed or All files. Viewed ticks a file off, and the rail counts what is left. Comment on a line or a file, then review with Approve, Request changes or Submit comments.',
      },
      {
        term: 'Checks',
        desc: 'CI runs grouped Failing, Running, Passed and Skipped. Analyze on a failing row shows the Debugger at work, then Cause found, Review fix, Apply fix and Push.',
      },
    ],
    links: [
      {
        label: `Go to ${NAMES.repliesAndCommits}`,
        target: {
          kind: 'studio',
          studio: workspaceStudioOf({ section: 'review-replies' }),
        },
      },
    ],
  },
];
