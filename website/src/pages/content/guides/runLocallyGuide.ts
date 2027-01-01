import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const RUN_LOCALLY_GUIDE = {
  path: SITE.guides.local,
  published: '2026-12-16',
  updated: '2026-12-16',
  title: 'How to run AI coding agents locally',
  navLabel: GUIDE_NAV.local,
  description:
    'Run coding agents on your own computer: a local agent with a hosted model, or a fully local setup with Ollama or LM Studio, with the commands for each.',
  summary:
    'What runs where, the commands for a local agent and a local model, and what to expect from each.',
  definition:
    'A local coding agent runs on your computer and edits a checkout on your disk. The model behind it can be hosted, through your plan or key, or run on your machine too, through Ollama or LM Studio.',
  sections: [
    {
      id: 'what-runs-where',
      heading: 'What "local" means for a coding agent',
      paragraphs: [
        'A coding agent has two parts: the agent, which reads files, runs commands and edits code, and the model, which decides what to do next. Either one can run on your machine.',
        "A cloud agent runs both in someone else's sandbox, clones your repository there and hands back a pull request. A local agent such as Claude Code, Codex or Gemini CLI runs in your terminal, on your files, with your tools and your dev server, and sends only its prompts to a hosted model.",
        'Fully local means the model runs on your machine too. Then the code and the prompts never leave it, and a turn costs nothing but electricity.',
      ],
      links: [
        { label: 'Coding agent apps for Linux', href: SITE.guides.linux },
        { label: 'What open source covers', href: SITE.guides.openSource },
      ],
    },
    {
      id: 'local-agent',
      heading: 'Run a local agent on its own branch',
      paragraphs: [
        'A local agent edits the folder you start it in. Give it a worktree on a fresh branch, so its changes stay apart from yours. These steps use a repository called payments-api.',
      ],
      steps: [
        {
          text: 'Fetch, then create a worktree on a new branch from the latest main.',
          command:
            'git fetch origin\ngit worktree add -b fix/refund-rounding ../payments-api-refund origin/main',
        },
        {
          text: 'A worktree has no ignored files and no installed dependencies. Copy what the task needs and install before you start the agent.',
          command: 'cd ../payments-api-refund\ncp ../payments-api/.env.local .\npnpm install',
        },
        {
          text: 'Start the agent inside it. It signs in with your plan or your key the first time.',
          command: 'claude',
        },
      ],
      links: [{ label: 'Git worktrees for coding agents', href: SITE.guides.worktrees }],
    },
    {
      id: 'local-model',
      heading: 'Point the agent at a local model',
      paragraphs: [
        'Ollama and LM Studio serve open models on your machine. Claude Code and Codex can both talk to them, so the agent stays the same and only the model changes.',
      ],
      steps: [
        {
          text: "Install Ollama and quit its app if it is running. Then start the server yourself with a large context window: an agent's instructions and tool definitions fill a small window before your task even starts.",
          command: 'OLLAMA_CONTEXT_LENGTH=64000 ollama serve',
        },
        {
          text: 'In a second terminal, pull a coding model. gpt-oss:20b is the model Codex uses by default in local mode.',
          command: 'ollama pull gpt-oss:20b',
        },
        {
          text: 'In your worktree, launch Claude Code on that model. Ollama sets up the connection, with no environment variables to write.',
          command: 'ollama launch claude --model gpt-oss:20b',
        },
        {
          text: 'Or run Codex in local mode. The flag picks a local provider, and the second line picks LM Studio instead of Ollama.',
          command: 'codex --oss -m gpt-oss:20b\ncodex --oss --local-provider lmstudio',
        },
      ],
    },
    {
      id: 'what-to-expect',
      heading: 'What to expect from a local model',
      paragraphs: [
        'A local model changes three things: what it costs, how fast it is and how far it gets alone.',
      ],
      items: [
        {
          id: 'memory',
          title: 'Memory decides the model',
          paragraphs: [
            'A model has to fit in your memory with its context. OpenAI sizes gpt-oss-20b for 16 GB. A bigger model is smarter and slower, and a laptop runs it slower than a desktop GPU.',
          ],
          links: [],
        },
        {
          id: 'long-tasks',
          title: 'Long tasks fail first',
          paragraphs: [
            'Small open models handle a clear task in a few files well. They lose the thread sooner on a change across many files, so give them smaller steps and run the tests after each one.',
          ],
          links: [{ label: 'Why coding agents forget', href: SITE.guides.forget }],
        },
        {
          id: 'mix',
          title: 'Mix local and hosted',
          paragraphs: [
            'A local model is good for the light work: a test, a docs line, a rename. Keep a hosted model for the plan and the hard change, and you spend your plan only where it pays.',
          ],
          links: [{ label: 'Control coding agent costs', href: SITE.guides.costs }],
        },
      ],
    },
    {
      id: 'in-goodboy',
      heading: 'How Goodboy runs agents locally',
      paragraphs: [
        'Goodboy is a desktop app that runs the coding agents already on your computer. Each branch of a repository that is online gets its own worktree, and the app has no servers of ours: your keys and your history stay on your machine. With a hosted model, the code an agent reads goes to that provider. With a local model, it stays home.',
      ],
      items: [
        {
          id: 'your-agents',
          title: 'The agents you already use',
          paragraphs: [
            'Sign in to each agent from the app or paste its key. Keys stay in your system keychain.',
          ],
          links: [
            { label: 'A GUI for CLI coding agents', href: SITE.guides.gui },
            { label: 'Providers', href: SITE.doc('providers') },
          ],
        },
        {
          id: 'local-provider',
          title: 'A local model in two clicks',
          paragraphs: [
            'Under Connections, Providers, pick the Ollama or LM Studio tile and its address is filled in. A local model needs no key. It stays off for Auto until you turn it on.',
          ],
          links: [
            { label: 'Your own provider', href: `${SITE.doc('providers')}#your-own-provider` },
          ],
        },
      ],
      links: [{ label: 'Agentic development environment', href: SITE.ade }],
    },
  ],
  faq: {
    heading: 'Questions about running coding agents locally',
    items: [
      {
        question: 'Does a local coding agent send my code anywhere?',
        answer:
          'With a hosted model, the files the agent reads go to the model provider as part of its prompts. With a local model through Ollama or LM Studio, they stay on your machine.',
      },
      {
        question: 'Is a local model good enough for coding?',
        answer:
          'For small, clear tasks, often yes. For a plan across many files, a hosted model still gets further alone. Many people use both.',
      },
      {
        question: 'Do I need a GPU?',
        answer:
          'No, but it helps. A Mac with enough unified memory runs a 20B model. Without a GPU or that memory, a local model is too slow for agent work.',
      },
      {
        question: 'Can I run several local agents at once?',
        answer:
          'Yes, each in its own worktree. With a local model they share your machine, so two agents on one model wait on each other.',
      },
    ],
  },
  cta: {
    heading: 'Run your agents on your own machine',
    lead: 'Install Goodboy, sign in to an agent you use or add Ollama, and start a session.',
  },
  related: [
    SITE.guides.worktrees,
    SITE.guides.together,
    SITE.guides.costs,
    SITE.guides.parallel,
    SITE.guides.agenticIde,
  ],
} as const satisfies Guide;
