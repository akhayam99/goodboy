import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const OPEN_SOURCE_GUIDE = {
  path: SITE.guides.openSource,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Open source agentic development environments',
  navLabel: GUIDE_NAV.openSource,
  description:
    'What "free" and "open source" cover in an agentic development environment: the app, the agent, the model and the bill. And how to check each one.',
  summary:
    'The app, the agent, the model and the bill: what is open, what is free and how to check.',
  definition:
    'An open source agentic development environment gives you the code of the app, not of everything that runs in it. The agent inside may be closed, the model almost always is, and you still pay for it. Goodboy is one example: the app is free under the MIT license, and the agents run on the plans you already have.',
  sections: [
    {
      id: 'four-layers',
      heading: 'Four layers, four answers',
      paragraphs: [
        'A label on a home page usually describes the first row only. Ask about the other three before you choose.',
      ],
      table: {
        columns: ['What to ask', 'The answer for Goodboy'],
        rows: [
          {
            label: 'The app',
            cells: ['Which license? Can you fork it and use it at work?', 'MIT, so yes to both'],
          },
          {
            label: 'The agent',
            cells: [
              'Is the CLI open too?',
              "It depends on the one you run. Codex CLI and Gemini CLI are Apache 2.0. Claude Code's repository is public, but its license reserves all rights",
            ],
          },
          {
            label: 'The model',
            cells: [
              'Hosted, or on your machine?',
              'Hosted by the provider you pick, or a local one through Ollama or LM Studio',
            ],
          },
          {
            label: 'The bill',
            cells: [
              'Who charges you, and for what?',
              'Only the provider. Goodboy has no paid plan and no account',
            ],
          },
        ],
      },
      links: [
        { label: 'Goodboy license', href: SITE.license },
        { label: 'Codex CLI license', href: 'https://github.com/openai/codex/blob/main/LICENSE' },
        {
          label: 'Gemini CLI license',
          href: 'https://github.com/google-gemini/gemini-cli/blob/main/LICENSE',
        },
        {
          label: 'Claude Code license',
          href: 'https://github.com/anthropics/claude-code/blob/main/LICENSE.md',
        },
      ],
    },
    {
      id: 'check-it',
      heading: 'Check it yourself in five minutes',
      paragraphs: [
        'The commands use our repository. Put any other one in its place. The first two need the GitHub CLI.',
      ],
      steps: [
        {
          text: 'Read the license GitHub detected. NOASSERTION means it is not a standard license, so open the file and read it. Words like "source available" or "non-commercial" mean you can look, and not much more.',
          command: 'gh api repos/akhayam99/goodboy/license --jq .license.spdx_id',
        },
        {
          text: 'Check that the releases come from the public code: the newest tag should match the newest version you can download, and have recent commits behind it.',
          command: 'gh release list --repo akhayam99/goodboy --limit 3',
        },
        {
          text: 'Start the app without signing in to anything. If the first screen asks for an account, the app depends on a server you do not control.',
        },
        {
          text: 'See whom it talks to while you do nothing. Each line is an open connection, with the host on the right.',
          command: 'lsof -i -P | grep -i goodboy',
        },
        {
          text: 'Find your data. If sessions sit in a folder on your disk, you can back them up, and they survive the project.',
          command: 'ls -la ~/.goodboy',
        },
      ],
    },
    {
      id: 'what-goodboy-sends',
      heading: 'What Goodboy sends, and to whom',
      paragraphs: [
        "The app has no server and no telemetry. Your prompts and the code an agent reads go to that agent's provider, the same as in the terminal.",
        'It does go online by itself in a few cases, and you should know them. It checks for a new version, it downloads the transcription models on Macs with Apple silicon, and it reads the calendars, mailboxes or Slack channels you connected. The security page lists every request with the reason. This website is separate from the app and counts page views.',
      ],
      links: [
        { label: 'Every network request', href: `${SITE.security}#network-requests` },
        { label: 'Run coding agents locally', href: SITE.guides.local },
      ],
    },
    {
      id: 'when-it-matters',
      heading: 'When the license should decide',
      paragraphs: [
        'It should weigh a lot when the tool holds your history. An environment keeps months of goals, decisions and reviews, and with open code you can still read and build it if the project stops.',
        'It should weigh less when your worry is privacy alone. An open app that sends your code to a hosted model is as private as that model. For code that must not leave the machine, the license of the app changes nothing: you need a local model.',
      ],
      links: [
        { label: 'What an ADE has to do', href: SITE.ade },
        { label: 'IDE vs ADE', href: SITE.guides.agenticIde },
        { label: 'Read the source', href: SITE.repo },
      ],
    },
  ],
  cta: {
    heading: 'Read the code, then try the app',
    lead: 'Goodboy is free on macOS and Linux. You need one coding agent and a repository.',
  },
  related: [SITE.guides.local, SITE.guides.linux, SITE.guides.agenticIde],
} as const satisfies Guide;
