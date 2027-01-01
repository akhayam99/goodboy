import { GUIDE_NAV } from '../../../lib/GUIDE_NAV';
import { SITE } from '../../../lib/site';
import type { Guide } from '../Guide';

export const LINUX_GUIDE = {
  path: SITE.guides.linux,
  published: '2027-01-01',
  updated: '2027-01-01',
  title: 'Coding agent apps for Linux: what runs on yours',
  navLabel: GUIDE_NAV.linux,
  description:
    'Claude, ChatGPT with Codex and Goodboy all have a desktop app for Linux. Which distributions and processors each one supports, and how to install Goodboy.',
  summary: 'Three desktop apps with Linux packages, by distribution and processor.',
  definition:
    "Three desktop apps for coding agents have Linux packages today: Claude, in beta, ChatGPT with Codex, in preview, and Goodboy. Your distribution and your processor decide which ones you can install. Every agent's CLI still works in a terminal when none of them fits.",
  sections: [
    {
      id: 'which-one',
      heading: 'Which app runs on your system',
      paragraphs: [
        'Goodboy is ours. The other two columns come from the install pages of Anthropic and OpenAI, read on January 1, 2027.',
      ],
      table: {
        columns: ['Claude', 'ChatGPT with Codex', 'Goodboy'],
        rows: [
          {
            label: 'Ubuntu',
            cells: ['22.04 or later', '24.04 and 26.04', '24.04 or later with the .deb'],
          },
          {
            label: 'Debian',
            cells: ['12 or later', '13', '13 or later with the .deb'],
          },
          {
            label: 'Fedora',
            cells: ['No package, use the CLI', '43 and 44', 'The .rpm'],
          },
          {
            label: 'Arch',
            cells: ['No package, use the CLI', 'An install script', 'The AppImage'],
          },
          {
            label: 'ARM64',
            cells: ['Yes', 'Yes', 'No, x86_64 only'],
          },
          {
            label: 'Updates',
            cells: [
              'With apt',
              "With your distribution's package manager",
              'You download the new package',
            ],
          },
          {
            label: 'Agents',
            cells: ['Claude Code', 'Codex', 'The ones you have, from several vendors'],
          },
        ],
      },
      links: [
        {
          label: 'Claude Desktop on Linux',
          href: 'https://code.claude.com/docs/en/desktop-linux',
        },
        {
          label: 'ChatGPT desktop app for Linux',
          href: 'https://learn.chatgpt.com/docs/linux/linux-app',
        },
      ],
    },
    {
      id: 'check-first',
      heading: 'Three things to check before you install',
      paragraphs: ['Two minutes here save you an error that says little.'],
      steps: [
        {
          text: 'The processor. Goodboy needs x86_64. If this prints aarch64, use one of the other two.',
          command: 'uname -m',
        },
        {
          text: "The C library. Goodboy's .deb needs glibc 2.39 or newer. Ubuntu 24.04 has it and 22.04 doesn't, so apt refuses the package there.",
          command: 'ldd --version | head -n 1',
        },
        {
          text: 'The password store. Goodboy keeps API keys in GNOME Keyring or KWallet, never in a file. GNOME and KDE start one for you. On a bare window manager such as i3 or Sway you may have none, and a key then fails to save. This prints a line when one is running.',
          command: 'busctl --user list | grep org.freedesktop.secrets',
        },
      ],
      links: [{ label: 'How keys are stored', href: `${SITE.security}#your-keys` }],
    },
    {
      id: 'install-goodboy',
      heading: 'Install Goodboy',
      paragraphs: [
        'Download one file from the latest release, then run the line for your system from the folder that holds it. The packages are not signed, so compare the checksum with the one GitHub shows next to the file.',
      ],
      steps: [
        { text: 'Check the file.', command: 'sha256sum Goodboy*' },
        { text: 'Ubuntu and Debian.', command: 'sudo apt install ./Goodboy_*_amd64.deb' },
        { text: 'Fedora.', command: 'sudo dnf install ./Goodboy-*.x86_64.rpm' },
        {
          text: 'Everything else.',
          command: 'chmod +x Goodboy_*_amd64.AppImage\n./Goodboy_*_amd64.AppImage',
        },
      ],
      links: [
        { label: 'Latest release', href: `${SITE.releases}/latest` },
        { label: 'Set up Goodboy', href: SITE.doc('setup') },
      ],
    },
    {
      id: 'differences',
      heading: 'What differs from the Mac version',
      paragraphs: [
        'Agents, the board, worktrees, review and merging are the same. Shortcuts use Ctrl where the docs say ⌘, and a ⌘⌥ shortcut becomes Ctrl+Shift+Alt with the same key.',
        "Call transcription needs a Mac with Apple silicon, so the Linux app doesn't offer it. Mail connects to a mailbox with an app password, because the one-click way goes through Apple's Mail. And nothing tells you that a new version is out: watch the releases on GitHub, then install the new package over the old one.",
        'Your sessions live in ~/.goodboy. They stay there when you remove the package, so delete the folder too if you want a clean exit.',
      ],
      links: [
        { label: 'Where transcription works', href: `${SITE.doc('transcription')}#where-it-works` },
        { label: 'Keyboard shortcuts', href: SITE.doc('keyboard') },
        { label: 'Changelog feed', href: SITE.changelogFeed },
      ],
    },
  ],
  cta: {
    heading: 'Try Goodboy on your Linux machine',
    lead: 'Download the .deb, the .rpm or the AppImage and open a repository you know.',
  },
  related: [SITE.guides.gui, SITE.guides.openSource, SITE.guides.local, SITE.guides.worktrees],
} as const satisfies Guide;
