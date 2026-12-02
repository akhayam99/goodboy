import type { ProviderId, ProviderLifecycleAction } from '@goodboy/types';

type GuideStep = {
  readonly title: string;
  readonly body: string;
};

export type ProviderGuide = {
  readonly headline: string;
  readonly subscription: string;
  readonly steps: ReadonlyArray<GuideStep>;
  readonly docsUrl: string;
  readonly docsLabel: string;
};

const ANTHROPIC_DOCS = 'https://docs.claude.com/en/docs/claude-code/overview';
const CURSOR_DOCS = 'https://docs.cursor.com/en/cli/installation';
const CODEX_DOCS = 'https://github.com/openai/codex#installation';
const GEMINI_DOCS = 'https://antigravity.google/cli';
const COPILOT_DOCS = 'https://docs.github.com/copilot/how-tos/copilot-cli';
const OPENCODE_DOCS = 'https://opencode.ai/docs';
const OPENROUTER_DOCS = 'https://openrouter.ai/docs';

const INSTALL_GUIDES: Partial<Record<ProviderId, ProviderGuide>> = {
  anthropic: {
    headline: 'Install Claude Code',
    subscription: 'Claude Pro or Max subscription on claude.ai.',
    steps: [
      {
        title: 'Watch the install run',
        body: 'npm adds `claude` to your PATH. Takes 5 to 30 seconds.',
      },
      {
        title: 'If it asks for your password',
        body: 'Global npm may need sudo. Type your password in the terminal.',
      },
      {
        title: 'After install',
        body: 'The sign-in step opens next.',
      },
    ],
    docsUrl: ANTHROPIC_DOCS,
    docsLabel: 'Claude Code docs',
  },
  cursor: {
    headline: 'Install Cursor CLI',
    subscription: 'Cursor Pro subscription on cursor.com.',
    steps: [
      {
        title: 'Curl + bash installer',
        body: "Cursor isn't on npm. The official script installs it into `~/.local/bin`.",
      },
      {
        title: 'PATH check',
        body: "Restart Goodboy if `cursor-agent` isn't found after install.",
      },
      {
        title: 'Then sign in',
        body: 'Sign-in opens Cursor in your browser. The CLI keeps a long-lived token.',
      },
    ],
    docsUrl: CURSOR_DOCS,
    docsLabel: 'Cursor CLI docs',
  },
  codex: {
    headline: 'Install OpenAI Codex',
    subscription: 'ChatGPT Plus, Pro, or Business plan on chat.openai.com.',
    steps: [
      {
        title: 'npm global install',
        body: 'Installs `@openai/codex` and adds the `codex` command. Global npm may need sudo.',
      },
      {
        title: 'Sign in with ChatGPT',
        body: 'Sign in once. Codex keeps an OAuth token in `~/.codex/auth.json`.',
      },
      {
        title: 'API-key alternative',
        body: 'Skip sign-in and set OPENAI_API_KEY in your shell. Codex still shows as connected.',
      },
    ],
    docsUrl: CODEX_DOCS,
    docsLabel: 'Codex install guide',
  },
  gemini: {
    headline: 'Install Antigravity CLI',
    subscription: 'Google AI Pro plan, or a Gemini API key on the free tier.',
    steps: [
      {
        title: 'Curl installer',
        body: 'The official script installs the `agy` binary into `~/.local/bin`.',
      },
      {
        title: 'PATH check',
        body: "Restart Goodboy if `agy` isn't found after install.",
      },
      {
        title: 'Then connect it outside Goodboy',
        body: 'No sign-in command. Use the Antigravity app, or set a Gemini API key.',
      },
    ],
    docsUrl: GEMINI_DOCS,
    docsLabel: 'Antigravity CLI docs',
  },
  copilot: {
    headline: 'Install Copilot CLI',
    subscription: 'A Copilot plan on github.com.',
    steps: [
      {
        title: 'npm global install',
        body: 'Installs `@github/copilot` and adds the `copilot` command.',
      },
      {
        title: 'PATH check',
        body: "Restart Goodboy if `copilot` isn't found after the install.",
      },
      {
        title: 'Then sign in',
        body: 'Next you sign in once, in your browser or with a device code.',
      },
    ],
    docsUrl: COPILOT_DOCS,
    docsLabel: 'Copilot CLI docs',
  },
  opencode: {
    headline: 'Install OpenCode',
    subscription: 'OpenCode includes a curated set of zero-key models.',
    steps: [
      {
        title: 'npm global install',
        body: 'The installer adds the `opencode` command to your PATH.',
      },
      {
        title: 'Then sign in',
        body: 'The login step opens next. Connect an OpenCode account.',
      },
    ],
    docsUrl: OPENCODE_DOCS,
    docsLabel: 'OpenCode docs',
  },
};

const LOGIN_GUIDES: Partial<Record<ProviderId, ProviderGuide>> = {
  anthropic: {
    headline: 'Sign in to Claude',
    subscription: 'Your Claude Pro or Max account.',
    steps: [
      {
        title: 'Sign in in the browser',
        body: 'The CLI opens your browser. Sign in with Anthropic and approve.',
      },
      {
        title: 'You can close the browser',
        body: 'Return here after approving. The new token is detected.',
      },
    ],
    docsUrl: ANTHROPIC_DOCS,
    docsLabel: 'Claude Code sign-in',
  },
  cursor: {
    headline: 'Sign in to Cursor',
    subscription: 'Your Cursor Pro account.',
    steps: [
      {
        title: 'Sign in in the browser',
        body: 'A browser tab opens to cursor.com. Sign in and approve the CLI request.',
      },
      {
        title: 'Token is long-lived',
        body: 'You stay signed in until you log out.',
      },
    ],
    docsUrl: CURSOR_DOCS,
    docsLabel: 'Cursor CLI docs',
  },
  codex: {
    headline: 'Sign in to Codex',
    subscription: 'Your ChatGPT plan.',
    steps: [
      {
        title: 'Sign in in the browser',
        body: 'Codex opens your browser. Sign in with ChatGPT and approve.',
      },
      {
        title: 'Signing in again signs you out first',
        body: 'A new sign-in signs you out first. Finish it in the browser.',
      },
    ],
    docsUrl: CODEX_DOCS,
    docsLabel: 'Codex sign-in',
  },
  gemini: {
    headline: 'Connect Antigravity',
    subscription: 'Your Google account, or a Gemini API key.',
    steps: [
      {
        title: 'Sign in from the Antigravity app',
        body: '`agy` has no login command. The app keeps the session in `~/.gemini/antigravity-cli/`.',
      },
      {
        title: 'API-key alternative',
        body: 'Or paste a Gemini API key, saved as GEMINI_API_KEY for `agy`.',
      },
    ],
    docsUrl: GEMINI_DOCS,
    docsLabel: 'Antigravity CLI auth',
  },
  copilot: {
    headline: 'Sign in to Copilot',
    subscription: 'Your GitHub account with a Copilot plan.',
    steps: [
      {
        title: 'Sign in in the browser',
        body: 'It opens your browser, or prints a device code on a remote shell.',
      },
      {
        title: "The sign-in isn't checked",
        body: 'Copilot has no status command, so it always shows as connected.',
      },
      {
        title: 'When you are signed out',
        body: "The first turn fails with the CLI's own message.",
      },
      {
        title: 'Tokens in your shell',
        body: 'A `GH_TOKEN` or `GITHUB_TOKEN` beats the saved sign-in.',
      },
      {
        title: 'Classic tokens',
        body: 'Copilot refuses `ghp_` tokens, so runs leave them out.',
      },
    ],
    docsUrl: COPILOT_DOCS,
    docsLabel: 'Copilot CLI docs',
  },
  opencode: {
    headline: 'Connect OpenCode',
    subscription: 'Your OpenCode account.',
    steps: [
      {
        title: 'Choose a provider',
        body: '`opencode auth login` opens an interactive provider login flow in the terminal.',
      },
      {
        title: 'Return when complete',
        body: 'The OpenCode runtime is checked again after the login exits.',
      },
    ],
    docsUrl: OPENCODE_DOCS,
    docsLabel: 'OpenCode authentication',
  },
};

const LOGOUT_GUIDES: Partial<Record<ProviderId, ProviderGuide>> = {
  anthropic: {
    headline: 'Sign out of Claude',
    subscription: '',
    steps: [
      {
        title: 'Local-only',
        body: '`claude auth logout` clears the local token. Your Anthropic account stays.',
      },
    ],
    docsUrl: ANTHROPIC_DOCS,
    docsLabel: 'Claude Code docs',
  },
  cursor: {
    headline: 'Sign out of Cursor',
    subscription: '',
    steps: [
      {
        title: 'Local-only',
        body: '`cursor-agent logout` removes the local token. Sign back in any time.',
      },
    ],
    docsUrl: CURSOR_DOCS,
    docsLabel: 'Cursor CLI docs',
  },
  codex: {
    headline: 'Sign out of Codex',
    subscription: '',
    steps: [
      {
        title: 'Local-only',
        body: '`codex logout` deletes `~/.codex/auth.json`. Your OpenAI plan stays intact.',
      },
    ],
    docsUrl: CODEX_DOCS,
    docsLabel: 'Codex docs',
  },
  gemini: {
    headline: 'Sign out of Antigravity',
    subscription: '',
    steps: [
      {
        title: 'Local-only',
        body: 'Removes `~/.gemini/antigravity-cli/`. Your Google account stays intact.',
      },
    ],
    docsUrl: GEMINI_DOCS,
    docsLabel: 'Antigravity CLI docs',
  },
  opencode: {
    headline: 'Disconnect OpenCode',
    subscription: '',
    steps: [
      {
        title: 'Choose an account',
        body: '`opencode auth logout` removes the selected local provider credentials.',
      },
    ],
    docsUrl: OPENCODE_DOCS,
    docsLabel: 'OpenCode docs',
  },
};

const API_PROVIDER_GUIDE: ProviderGuide = {
  headline: 'Connect with an API key',
  subscription: 'Runs use the OpenCode runtime with your provider API key.',
  steps: [
    {
      title: 'Install the runtime',
      body: 'Install OpenCode first, then return to Providers.',
    },
    {
      title: 'Add an API key',
      body: 'Paste a key in Providers to link the provider.',
    },
  ],
  docsUrl: OPENROUTER_DOCS,
  docsLabel: 'OpenRouter docs',
};

export const guideFor = (
  providerId: ProviderId,
  action: ProviderLifecycleAction,
): ProviderGuide => {
  if (action === 'install') {
    return INSTALL_GUIDES[providerId] ?? API_PROVIDER_GUIDE;
  }
  if (action === 'login') {
    return LOGIN_GUIDES[providerId] ?? API_PROVIDER_GUIDE;
  }
  return LOGOUT_GUIDES[providerId] ?? API_PROVIDER_GUIDE;
};
