import type { GuideChapter } from './guideChapters';
import { NAMES } from '../../../shared/utils/names';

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
        controls: ['Go on'],
      },
    ],
    links: [],
  },
  {
    id: 'words',
    group: 'start',
    title: 'Words',
    lead: 'The words used here, one sentence each.',
    points: [
      {
        term: 'Workspace',
        desc: 'Where you work, named after what you work on, with your projects, connected tools and sessions.',
      },
      {
        term: 'Project',
        desc: 'One repository or plain folder in a workspace, with its own scripts and settings.',
      },
      {
        term: 'Session',
        desc: 'One goal with its own agents, limit and notes, moving across the board until it is done.',
      },
      {
        term: 'Agent',
        desc: 'One chat in a session with its own provider and model; every session has at least one.',
      },
      {
        term: 'Run',
        desc: 'One go at a goal inside a session.',
      },
      {
        term: 'Plan',
        desc: 'The steps an agent writes before it builds.',
      },
      {
        term: 'Workflow',
        desc: 'Saved steps a Lead follows as its plan.',
      },
      {
        term: NAMES.lead,
        desc: 'The agent that plans a run and starts the agents it needs.',
      },
      {
        term: 'Scout',
        desc: 'A role that reads the code and changes nothing.',
      },
      {
        term: 'Turn',
        desc: 'One message from you and the answer, which adds to what the model reads.',
      },
      {
        term: 'Worktree and branch',
        desc: 'A copy of an online repository on its own branch, named gb- and six characters, so a session never touches your checkout.',
      },
      {
        term: NAMES.spendCap,
        desc: 'The most a session, a run or a provider may spend, with a warning near it.',
      },
    ],
    links: [],
  },
];
