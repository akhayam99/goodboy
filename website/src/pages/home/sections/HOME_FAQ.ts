import { AGENT_NAMES } from '../../../lib/agentNames';
import { SITE } from '../../../lib/site';
import type { GuideQuestion } from '../../content/Guide';

type HomeQuestion = GuideQuestion & {
  readonly link?: {
    readonly label: string;
    readonly href: string;
  };
};

type HomeFaq = {
  readonly heading: string;
  readonly items: readonly HomeQuestion[];
};

export const HOME_FAQ: HomeFaq = {
  heading: 'Common questions about Goodboy',
  items: [
    {
      question: 'Is Goodboy free?',
      answer:
        "Yes. Goodboy is open source under the MIT license, and you don't need an account. You only pay for the coding agents you already use, on your own plans.",
    },
    {
      question: 'Which coding agents can I use?',
      answer: `Goodboy runs ${AGENT_NAMES}. One is enough to start, and you can mix several in the same session.`,
      link: { label: 'See the agents and their limits', href: SITE.doc('providers') },
    },
    {
      question: 'What do I need to start?',
      answer:
        'You need one coding agent and a folder with your code. Goodboy checks which agents are on your computer and helps you sign in. Then you write your first task and press Start.',
      link: { label: 'Follow the setup step by step', href: SITE.doc('setup') },
    },
    {
      question: 'Does my code leave my computer?',
      answer:
        'Goodboy has no server and sends no telemetry, and your sessions stay on your computer. Your prompts and your code go only to the providers you connect.',
      link: { label: 'Read how your data is handled', href: `${SITE.security}#your-data` },
    },
    {
      question: 'Do agents push code on their own?',
      answer:
        'You choose. Goodboy can ask you before every push, or push its own branch while you do something else. Merging is always up to you. In a repository that is online, agents work in a copy, so the files you have open stay untouched.',
      link: { label: 'See how worktrees work', href: `${SITE.doc('workspace')}#worktrees` },
    },
    {
      question: 'Which systems does Goodboy run on?',
      answer:
        'Goodboy runs on macOS and Linux. On a Mac you install it with Homebrew or a disk image. On Linux you choose an AppImage, a .deb or an .rpm.',
    },
  ],
};
