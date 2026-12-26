import { GUIDE_CAPTURES } from '../../../lib/GUIDE_CAPTURES';
import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const GLOSSARY_GUIDE = {
  path: SITE.guides.glossary,
  published: '2026-11-25',
  updated: '2026-12-16',
  title: 'Agentic coding definition and glossary of terms',
  navLabel: GUIDE_NAV.glossary,
  description:
    'What agentic coding and coding agents mean, in plain words, plus short definitions of session, worktree, branch, Lead, workflow, decision and more.',
  summary: 'Short definitions of session, worktree, Lead, workflow, decision and more.',
  definition:
    'Agentic coding is building software by directing coding agents that read, edit and test code, while you set the goal, decide and review. The first list holds the general terms, and the second the words Goodboy uses on screen.',
  sections: [
    {
      id: 'terms',
      heading: 'Agentic coding terms',
      paragraphs: [
        'These terms hold for any coding agent, in alphabetical order. For the bigger picture, start with the guide to the agentic development environment.',
      ],
      links: [{ label: 'What is an agentic development environment?', href: SITE.ade }],
      items: [
        {
          id: 'agent',
          title: 'Agent',
          paragraphs: [
            'A coding agent is a tool such as Claude Code or Codex that reads, edits and tests code on your instructions. In Goodboy each agent is one chat inside a session, with its own provider and model.',
          ],
          links: [
            { label: 'Agents', href: SITE.doc('agents') },
            { label: 'Use several coding agents together', href: SITE.guides.together },
          ],
        },
        {
          id: 'agentic-coding',
          title: 'Agentic coding',
          paragraphs: [
            'Building software by directing coding agents that read, edit and test code, while you set the goal, decide and review. It differs from vibe coding in that you stay in charge of the result.',
          ],
          links: [{ label: 'What is an ADE?', href: SITE.ade }],
        },
        {
          id: 'ade',
          title: 'Agentic development environment (ADE)',
          paragraphs: [
            'Where you run several coding agents at once and stay in charge of the work. Each agent works on its own branch in an isolated copy of the code, and you review the result before anything merges.',
          ],
          links: [{ label: 'What is an ADE?', href: SITE.ade }],
        },
        {
          id: 'agentic-ide',
          title: 'Agentic IDE',
          paragraphs: [
            'A code editor with a coding agent built in, working in the project you have open. An ADE runs several agents at once instead, each on its own branch.',
          ],
          links: [{ label: 'IDE vs ADE', href: SITE.guides.agenticIde }],
        },
        {
          id: 'branch',
          title: 'Branch',
          paragraphs: [
            'The line of commits an agent works on. Each branch ends as its own pull request, and in Goodboy it also gets its own worktree and Branch page.',
          ],
          links: [
            {
              label: 'Branch page',
              href: `${SITE.doc('review')}#pull-request-on-the-branch-page`,
            },
            { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
          ],
        },
        {
          id: 'context',
          title: 'Context',
          paragraphs: [
            'Everything an agent sees while it works: your instructions, the files it read, the output of its commands and the chat so far. It lives in the context window and is gone when the session ends.',
          ],
          links: [
            { label: 'Shared context', href: SITE.doc('context') },
            { label: 'Context handoff between agents', href: SITE.guides.handoff },
            { label: 'Why coding agents forget', href: SITE.guides.forget },
            { label: 'AGENTS.md vs CLAUDE.md', href: SITE.guides.agentsMd },
          ],
        },
        {
          id: 'context-handoff',
          title: 'Context handoff',
          paragraphs: [
            "Passing the goal, the decisions made and a running summary from one coding agent session to the next, so the next agent doesn't start from zero.",
          ],
          links: [{ label: 'Context handoff between coding agents', href: SITE.guides.handoff }],
        },
        {
          id: 'context-rot',
          title: 'Context rot',
          paragraphs: [
            'The loss of quality in a long agent chat, as old detail and dead ends crowd the context and the agent drifts from the task. A fresh session that starts from a handoff is the usual fix.',
          ],
          links: [{ label: 'Context handoff between coding agents', href: SITE.guides.handoff }],
        },
        {
          id: 'local-model',
          title: 'Local model',
          paragraphs: [
            'A model that runs on your own machine, served by a tool like Ollama or LM Studio. The code and the prompts never leave the computer.',
          ],
          links: [{ label: 'Run coding agents locally', href: SITE.guides.local }],
        },
        {
          id: 'orchestrator',
          title: 'Orchestrator',
          paragraphs: [
            'A program or an agent that splits a goal into tasks, starts a coding agent on each and reads what comes back.',
          ],
          links: [{ label: 'Coding agent orchestrator', href: SITE.guides.orchestrator }],
        },
        {
          id: 'provider',
          title: 'Provider',
          paragraphs: [
            'The company whose model an agent runs on. You sign in with your own plan or key, and the provider bills you.',
          ],
          links: [
            { label: 'Providers', href: SITE.doc('providers') },
            { label: 'Use several coding agents together', href: SITE.guides.together },
          ],
        },
        {
          id: 'vibe-coding',
          title: 'Vibe coding',
          paragraphs: [
            'Prompting an agent and accepting what it writes without reading the code closely. Agentic coding keeps the review step.',
          ],
          links: [{ label: 'What is an ADE?', href: SITE.ade }],
        },
        {
          id: 'worktree',
          title: 'Worktree',
          paragraphs: [
            'A second working folder for the same repository, checked out on its own branch. It lets agents edit in parallel without touching each other or your checkout.',
          ],
          links: [
            { label: 'Worktrees', href: `${SITE.doc('workspace')}#worktrees` },
            { label: 'Git worktrees for coding agents', href: SITE.guides.worktrees },
          ],
        },
      ],
    },
    {
      id: 'goodboy-terms',
      heading: 'Terms in Goodboy',
      paragraphs: ['These are the words the app uses on screen, in alphabetical order.'],
      figure: GUIDE_CAPTURES.hero,
      items: [
        {
          id: 'artifact',
          title: 'Artifact',
          paragraphs: ['A plan, report or wireframe that an agent saves as its own page.'],
          links: [{ label: 'Artifacts', href: SITE.doc('artifacts') }],
        },
        {
          id: 'board',
          title: 'Board',
          paragraphs: [
            'The page that shows every session of a workspace in lanes by stage: Open, Running, In review, Done and Archive. Sessions that wait on you sit at the top of Running.',
          ],
          links: [
            { label: 'Stage board', href: `${SITE.doc('board')}#stage-board` },
            { label: 'Run agents in parallel', href: SITE.guides.parallel },
          ],
        },
        {
          id: 'decision',
          title: 'Decision',
          paragraphs: [
            'A choice you settled, recorded once with a number so the agents after it read it. To replace or withdraw one, you give a reason.',
          ],
          links: [{ label: 'Decisions', href: `${SITE.doc('context')}#decisions` }],
        },
        {
          id: 'lead',
          title: 'Lead',
          paragraphs: [
            'The agent that plans a run and hands the work to helpers. It answers questions and reads the code itself, fixes a typo itself and asks you only when your level of initiative says so.',
          ],
          links: [{ label: 'Lead', href: `${SITE.doc('agents')}#lead` }],
        },
        {
          id: 'limit',
          title: 'Limit',
          paragraphs: [
            'A cap on what a run or a session can spend. It either pauses the work or only warns you, as you choose.',
          ],
          links: [
            { label: 'Limit', href: `${SITE.doc('workflows')}#limit` },
            { label: 'Control coding agent costs', href: SITE.guides.costs },
          ],
        },
        {
          id: 'merge-train',
          title: 'Merge train',
          paragraphs: [
            'It merges approved pull requests with green checks one at a time, in order, across sessions and repositories, and only when you start it.',
          ],
          links: [
            { label: 'Merge train', href: `${SITE.doc('board')}#merge-train` },
            { label: 'Multi-repo changes with agents', href: SITE.guides.multiRepo },
          ],
        },
        {
          id: 'monthly-cap',
          title: 'Monthly cap',
          paragraphs: [
            'A spending cap on one provider for the month, with a warning at the share of it you choose. Past that share, the next turn goes to another provider with room.',
          ],
          links: [
            {
              label: 'Monthly cap and budget alert',
              href: `${SITE.doc('providers')}#monthly-cap-and-budget-alert`,
            },
          ],
        },
        {
          id: 'needs-you',
          title: 'Needs you',
          paragraphs: [
            'The cards at the top of the Running lane, one for each session that waits on you, oldest first. A click opens the session at the point that needs you.',
          ],
          links: [{ label: 'Needs you', href: `${SITE.doc('board')}#needs-you` }],
        },
        {
          id: 'open-question',
          title: 'Open question',
          paragraphs: [
            'A question an agent asks you. A blocking question holds its step until you answer, and you can hand it to another agent.',
          ],
          links: [{ label: 'Open questions', href: `${SITE.doc('workflows')}#open-questions` }],
        },
        {
          id: 'plan',
          title: 'Plan',
          paragraphs: [
            'The steps an agent writes before it builds, kept as an artifact that you approve or revise.',
          ],
          links: [{ label: 'Artifacts', href: SITE.doc('artifacts') }],
        },
        {
          id: 'project',
          title: 'Project',
          paragraphs: ['One repository or plain folder inside a workspace.'],
          links: [
            {
              label: 'Workspace with several folders',
              href: `${SITE.doc('workspace')}#workspace-with-several-folders`,
            },
          ],
        },
        {
          id: 'resolve',
          title: 'Resolve',
          paragraphs: [
            'Turning review comments into commits. You check the comments and press Fix, and an agent ends each one with a fix, a reply or a question.',
          ],
          links: [
            { label: 'Resolve', href: `${SITE.doc('review')}#resolve` },
            { label: 'Fix pull request review comments', href: SITE.guides.review },
          ],
        },
        {
          id: 'role',
          title: 'Role',
          paragraphs: [
            'The job of an agent. A role sets its instructions and what it hands back. Goodboy has Scout, Debug, Plan, Implement, Review, Test, Resolve, Docs and Generalist.',
          ],
          links: [{ label: 'Roles', href: `${SITE.doc('agents')}#roles` }],
        },
        {
          id: 'run',
          title: 'Run',
          paragraphs: [
            'One go at a goal inside a session. Every run starts with a Lead, which may follow a workflow you picked.',
          ],
          links: [{ label: 'Start a run', href: `${SITE.doc('start')}#start-a-run` }],
        },
        {
          id: 'scout',
          title: 'Scout',
          paragraphs: ['A role that reads the code and answers, and changes nothing.'],
          links: [{ label: 'Roles', href: `${SITE.doc('agents')}#roles` }],
        },
        {
          id: 'session',
          title: 'Session',
          paragraphs: [
            'One goal, the unit of work, with its own limit and shared notes. A session holds the agents, the runs and the artifacts for that goal.',
          ],
          links: [
            { label: 'Sessions', href: `${SITE.doc('switching')}#sessions` },
            { label: 'Run agents in parallel', href: SITE.guides.parallel },
          ],
        },
        {
          id: 'workflow',
          title: 'Workflow',
          paragraphs: [
            'A list of steps you can reuse, where each step gets its own agent. A run follows it as written or adapts it as it goes.',
          ],
          links: [
            { label: 'Workflows', href: SITE.doc('workflows') },
            { label: 'Multi-agent coding workflow', href: SITE.guides.workflow },
          ],
        },
        {
          id: 'workspace',
          title: 'Workspace',
          paragraphs: [
            'Where you work, named after what you work on. It holds your folders and your sessions.',
          ],
          links: [{ label: 'Workspaces and folders', href: SITE.doc('workspace') }],
        },
      ],
    },
  ],
  faq: {
    heading: 'Common questions',
    items: [
      {
        question: 'What is agentic coding?',
        answer:
          'Agentic coding is building software by directing coding agents that read, edit and test code on their own, while you set the goal, make the decisions and review the result before it merges.',
      },
      {
        question: 'What is a coding agent?',
        answer:
          'A coding agent is an AI tool, such as Claude Code or Codex, that works in your repository: it reads files, edits code, runs commands and tests, and reports back. Unlike autocomplete, it carries a task through several steps.',
      },
      {
        question: 'How is agentic coding different from vibe coding?',
        answer:
          'In vibe coding you accept what the model writes without reading it closely. In agentic coding you stay in charge: you give the goal, approve the plan and review the diff.',
      },
    ],
  },
  cta: {
    heading: 'See the terms at work',
    lead: 'Install Goodboy and start a session. The board, the Lead and the worktrees are all there from the first goal.',
  },
  related: [
    SITE.guides.parallel,
    SITE.guides.worktrees,
    SITE.guides.handoff,
    SITE.guides.costs,
    SITE.guides.review,
  ],
} as const satisfies Guide;
