# Connect a provider

> **Read this when** you install, sign in to, sign out of or switch the account
> of a provider, or a provider does not connect.
> **Not for** how Connect works inside ([sign-in-checks.md](sign-in-checks.md))
> or what the provider page shows ([provider-page.md](provider-page.md)).

Every provider has a page in **Accounts**: open it with **Go to Accounts** in ⌘K,
then pick the provider's tile. An agent connects in three steps, in the same frame as a
tool, on its page, in setup and under a run that needs it:

1. **Install it.** The official command is visible, and runs only when you press
   **Install**. While it downloads, the step says so, that it can take a few minutes, and
   how long it has been going. Its terminal opens when the last line reads like a
   question, or after five minutes with no output (`armInstallStall`). A step that is
   already true starts as done. A program that is here but doesn't start can be installed
   again
2. **Sign in with your browser.** Goodboy waits, and offers the page again after four
   seconds and a terminal after two minutes
3. **The proof**: your account, your plan and how much of the week is left

No installer needs Node on a Mac or on Linux. On Windows only OpenCode does. Each
command, with the official page it was read on, is in `PROVIDER_LIFECYCLE_COMMANDS`. On
Windows the commands run in PowerShell.

**Disconnect** sits in the page menu and asks you to **Confirm**. It removes the
sign-in from your machine only; your account with the vendor stays as it is.

## Claude

**What you need:** a paid Claude plan or a Console account, or an Anthropic API key under
**API keys**. The free plan has no Claude Code: the third step says so and offers another
account.

- Claude Code 2.1.318 and later tells the last day of a sign-in, and the proof shows it

## Cursor

**What you need:** a Cursor Pro plan on cursor.com, or a Cursor API key.

- Goodboy installs `cursor-agent` into `~/.local/bin`, or into
  `%LOCALAPPDATA%\cursor-agent` on Windows, and opens a tab on cursor.com.
  Cursor's own pages now send people to another product, but its installer still answers
- You stay signed in until you sign out. On a Mac or on Linux, if Goodboy doesn't find
  `cursor-agent` after the install, restart Goodboy so it sees the new `PATH`
- On Windows Goodboy starts Cursor's own program, not its `.cmd` launcher, which would
  change a quote in a message. If Cursor changes its folders, Goodboy says it can't
  start this version

## Codex

**What you need:** a ChatGPT Plus, Pro, Business or Edu plan, or an OpenAI API key.

- Codex opens your browser on its own. Sign in with ChatGPT and approve
- **Sign in again** on a connected Codex asks first: Codex signs you out before it
  signs you back in, so cancelling halfway leaves you signed out
- Codex saves your sign-in in `~/.codex/auth.json`, which **Disconnect** deletes.
  `OPENAI_API_KEY` in your shell, or a key under **API keys**, also shows Codex as
  connected

## Gemini

**What you need:** a Google account. Gemini runs through Antigravity (`agy`), the app that
replaces the Gemini CLI.

It connects like the others. `agy` signs in from 1.5.28 on; an older one asks for an
update first. A `GEMINI_API_KEY` alone has no effect on `agy`, so sign in.

## Copilot

**What you need:** a Copilot plan on github.com.

- Copilot opens your browser on its own: sign in with GitHub. On a remote shell it
  prints a device code instead
- Copilot can't say whether you are signed in, so the card shows **Connected** as
  soon as the CLI is installed and names no account. Signed out, the first turn
  fails with the CLI's message: use **Sign in again**. While a sign-in is open,
  setup waits for it to end
- It bills premium requests, not dollars. A turn shows how many it used ("1
  premium request"), never a price
- A `GH_TOKEN` or `GITHUB_TOKEN` in your shell beats the saved sign-in. Copilot
  refuses classic tokens (`ghp_`), so Goodboy leaves every token that isn't
  fine-grained (`github_pat_`) out of a Copilot run
- To sign out, type `/logout` inside `copilot`. The CLI has no logout command,
  so the page menu shows no **Disconnect**

## OpenCode

**What you need:** nothing. OpenCode comes with some models that need no key;
sign in to your OpenCode account to get more.

After **Sign in**, a terminal with a menu appears in the frame: pick the provider
and sign in. Goodboy installs OpenCode 1, whose commands it speaks: version 2 is another
tool under the same name. When the login ends, Goodboy checks your sign-in again.
**Disconnect** asks which account to remove.

## OpenRouter and Moonshot

**What you need:** an API key from [OpenRouter](https://openrouter.ai/docs) or
Moonshot. Both run on top of OpenCode.

1. Install OpenCode (see [OpenCode](#opencode)), then click **Detect** on the card
2. Under **API keys**, click **Add key**, give it a name (for example "work") and
   paste it
3. Click **Save key**. Goodboy tests the key with the provider first. A failed
   save keeps what you typed and says why, with **Retry**

To disconnect, remove the key. Goodboy keeps a key while a workspace uses it.

## Your own provider

**What you need:** a service that answers like the OpenAI API (a gateway, a hosted model or a local server), its base URL and a key. It runs on top of OpenCode.

1. Install OpenCode if the form says it is missing, then open **Connections**, **Providers**
2. Under **Add a provider**, click the tile of a service (**Groq**, **DeepSeek**, **xAI**, **Together AI**, **Fireworks**, **Cerebras**, **Z.ai GLM**, **Mistral**, **TrustedRouter**, **Vercel AI Gateway**, **Ollama**, **LM Studio**) and its name and address are filled in, or click **Custom API** and give a name and the base URL. Paste the key, except for a local model, which needs none
3. Click **Check connection**. Goodboy asks `{base URL}/models` with the key, then asks once more with a made-up key. When the made-up key is refused, yours is proved and the form says **Connected**. When the list opens anyway, it says **Key not checked**: you can still add the models, and a wrong key fails on the first reply. The tile of a local model has no key, so it says **Connected** once the list is read. Both requests read the list, so neither runs a model. The lists of TrustedRouter and Vercel AI Gateway are public, so Goodboy checks the key first, at `{base URL}/key` and `{base URL}/credits`, and then reads the list without it. This proves the key, not that it has credit left. A model that its service lists as not for text, such as an embedding model, is left out. A service with no model to add says so. The address must be https, or http on localhost. A refusal shows the status and the host only, and nothing is saved. A list larger than 8 MB is stopped, and a list of more than 2,000 models shows 2,000 and says how many there are
4. Every model starts off. Turn on the ones you want, or click **Turn on all** when there are 20 or fewer. A list of more than 20 has a search. Rename them and, if you know them, give a price per million tokens. Without a price, spend marks the turns of that model **unpriced**
5. Click **Add n models**. Only the ones you turned on are saved: to use another one later, remove the provider and add it again

The key goes to your system keychain under `provider_credential.<id>` and nowhere else. The database keeps the name, the address and the models. The mark on its replies is the first letter of the name. Remove the provider to delete the key and its models.

A model you turn on starts as Standard. Auto may use it at once while the workspace has no saved **Order** (Workspace, Models). All added providers share one place there, which starts off when the **Order** was saved before the first one was added.

## An agent you run

**What you need:** a program that speaks the Agent Client Protocol over stdio, and the command that starts it.

1. Open **Connections**, **Providers**. Under **Add a provider**, click **Custom agent**, or the tile of an agent such as **Junie**
2. Give it a name, the command and its arguments. Put only the program in **Command**; quote an argument that has spaces
3. Click **Check connection**. Goodboy starts it once, asks it to open a session and reads the modes it offers. It is refused, and nothing is saved, when the command is not found, the program is not an agent, it needs you to sign in first, it doesn't answer in time, or it offers modes but none of them asks before changing something
4. Click **Add agent**

The database keeps the name, the command and the arguments in `acp_agents`; no key is stored. Sign in to the agent in its own tool first. Remove the agent to take it out of the picker. A running turn is stopped, not resumed, when the agent exits.

An agent you add is off for Auto until you turn it on in **Order** on Workspace, Models.

## Grok Build

**What you need:** the `grok` command and a Grok sign-in. It is an agent you run, so the steps above apply, and **Add Grok Build** fills in the name `Grok Build`, the command `grok` and the arguments `agent stdio`. Install it first with `curl -fsSL https://x.ai/cli/unified/install.sh | bash`, or on Windows `irm https://x.ai/cli/unified/install.ps1 | iex`, and sign in with `grok login` (`grok login --device-auth` over SSH). **Check connection** names whichever of the two is missing. You pick Grok Build's model in its own tool, with its `-m` flag or `~/.grok/config.toml`.

## Droid

**What you need:** the `droid` command and a Factory sign-in. It is an agent you run, so the steps above apply, and **Add Droid** fills in the name `Droid`, the command `droid` and the arguments `exec --output-format acp`. Install it first with `curl -fsSL https://app.factory.ai/cli | sh`, or on Windows `irm https://app.factory.ai/cli/windows | iex`, then run `droid` in a terminal and type `/login` to finish its browser sign-in. **Check connection** names whichever of the two is missing. You pick Droid's model in its own tool.

## Kimi Code

**What you need:** the `kimi` command and a Kimi Code sign-in. It is an agent you run, so the steps above apply, and **Add Kimi Code** fills in the name `Kimi Code`, the command `kimi` and the argument `acp`. Install it first with `npm install -g @moonshot-ai/kimi-code`, or on Windows `irm https://code.kimi.ai/kimi-code/install.ps1 | iex`, and sign in with `kimi login`. **Check connection** names whichever of the two is missing. Kimi Code takes its default model from its own config. Moonshot with a key is a separate provider, under [OpenRouter and Moonshot](#openrouter-and-moonshot).

## Junie, Qwen Code, Kiro and Mistral Vibe

These are agents you run, so the steps above apply. **Add Junie** fills in `junie` with `--acp true`, **Add Qwen Code** `qwen --acp`, **Add Kiro** `kiro-cli acp` and **Add Mistral Vibe** `vibe-acp`. Install and sign in to each in its own tool first. Junie installs with `curl -fsSL https://junie.jetbrains.com/install.sh | bash`, or on Windows `irm https://junie.jetbrains.com/install.ps1 | iex`, and signs in from `junie`, with **Continue with JetBrains account**. Qwen Code installs with `npm install -g @qwen-code/qwen-code`, and Kiro signs in with `kiro-cli login`; on Windows Kiro installs with `irm https://cli.kiro.dev/install.ps1 | iex`. Mistral Vibe installs with `curl -LsSf https://mistral.ai/vibe/install.sh | bash` and signs in from `vibe`, with the browser or an API key. On Windows, take Mistral Vibe from its maker's page. You pick each agent's model in its own tool.

## Cline, Goose and Devin

These are agents you run, so the steps above apply. **Check connection** names the install or the sign in when it is missing. Cline and Goose ask before every tool, reads too: use **Full access**, or allow each tool when Goodboy shows it.

- **Add Cline** fills in `cline --acp`. Install it with `npm i -g cline` and sign in with `cline auth`
- **Add Goose** fills in `goose acp`. Install it with `curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash`, then pick its model and give its key with `goose configure`
- **Add Devin** fills in `devin acp`. Install it with `curl -fsSL https://cli.devin.ai/install.sh | bash` and sign in with `devin auth login`

## Preset sources

A preset ships only an address or a launch command its provider publishes. `CUSTOM_PRESETS` (`packages/core/src/providers/custom/customPresets.ts`) and `ACP_PRESETS` keep the `sourceUrl` of each, and a test fails on a preset without one.

- Groq `https://api.groq.com/openai/v1`: https://console.groq.com/docs/openai
- DeepSeek `https://api.deepseek.com`: https://api-docs.deepseek.com/
- xAI `https://api.x.ai/v1`: https://docs.grok.com/docs/overview
- Together AI `https://api.together.ai/v1`: https://docs.together.ai/docs/openai-api-compatibility
- Fireworks `https://api.fireworks.ai/inference/v1`: https://docs.fireworks.ai/tools-sdks/openai-compatibility
- Cerebras `https://api.cerebras.ai/v1`: https://inference-docs.cerebras.ai/resources/openai
- Z.ai GLM `https://api.z.ai/api/paas/v4`: https://docs.z.ai/guides/overview/quick-start
- Mistral `https://api.mistral.ai/v1`: https://docs.mistral.ai/api/endpoint/models
- TrustedRouter `https://api.trustedrouter.com/v1`: https://trustedrouter.com/docs
- Vercel AI Gateway `https://ai-gateway.vercel.sh/v1`: https://vercel.com/docs/ai-gateway/sdks-and-apis/rest-api
- Ollama `http://localhost:11434/v1`: https://docs.ollama.com/api/openai-compatibility
- LM Studio `http://localhost:1234/v1`: https://lmstudio.ai/docs/developer/openai-compat
- Junie `junie --acp true`: https://junie.jetbrains.com/docs/junie-cli-acp.html
- Qwen Code `qwen --acp`: https://qwenlm.github.io/qwen-code-docs/en/users/integration-zed/
- Kiro `kiro-cli acp`: https://kiro.dev/docs/cli/acp/
- Mistral Vibe `vibe-acp`: https://docs.mistral.ai/vibe/code/use-vibe-in-other-ides
- Cline `cline --acp`: https://docs.cline.bot/usage/acp
- Goose `goose acp`: https://goose-docs.ai/docs/guides/zed
- Devin `devin acp`: https://docs.devin.ai/cli/reference/commands
- Grok Build, Droid, Kimi Code: the pages in each `sourceUrl`

Not added, because no page we could read states the address or command: Qwen API (its address depends on your workspace) and Amp. The local server presets send a placeholder key that Ollama ignores; the LM Studio placeholder is not stated in its page.

## API keys per workspace

Claude, Cursor, Codex, Gemini, OpenRouter and Moonshot take API keys as well as
the CLI sign-in. Keys sit in your system keychain, not in Goodboy's database.

- Add as many keys as you want, each with its own name
- Under **Workspace credentials**, pick for each workspace the CLI login or one of
  your keys. Without a pick, a workspace uses the CLI login, or your first key for
  OpenRouter and Moonshot

## Switching accounts

Each provider uses one account at a time, shown on the card, and that account
pays for every turn.

1. Choose **Disconnect** in the page menu and **Confirm**
2. Click **Connect** and sign in with the other account
3. Choose **Check again** and check the account in the header before you continue

## Troubleshooting

- **Provider not detected**: Goodboy looks for CLIs on your `PATH`. Find the CLI
  (`which claude`, `npm root -g`), add its folder to your shell profile, open a new
  shell and restart Goodboy. On Windows find it with `where.exe claude` and add its
  folder to your `Path`; Goodboy reads it again by itself
- **Can't check**: the CLI didn't answer three times in 10 minutes. Goodboy shows
  what it last knew and asks again on the next focus or **Check again**
- **Refused your runs**: three runs in 10 minutes were turned down for
  authentication while the CLI says you are signed in. Auto and the fallbacks leave
  the provider alone. Use **Sign in again**. Picking it yourself still runs, and
  one accepted run closes the breaker
- **Browser sign-in stuck**: after 4 seconds the card offers **Open the sign-in
  page again**. After two minutes, **Open in Terminal.app** (or the terminal from
  Settings, Open with, when it can take a command: iTerm does, Warp and Ghostty do
  not) runs the command in your own terminal, and the hint shows it with **Copy
  command**. Goodboy notices when it finishes
- **How close am I to a limit?** The provider rings in the top bar draw one logo
  for every connected provider, each with a ring for its tightest window. A ring
  turns amber from 80%, red and full when used up, and fades when old. Click them
  for a row per connected provider with its windows and reset times, and click a
  row for that provider's page. A provider that shares no usage keeps a row that
  says "Doesn't share usage"
- **Rate limit reached**: every turn, session summaries too, counts against your
  plan. Wait for the reset (about 5 hours on Claude Max), or let the fallback order
  send the next turn elsewhere
- **Wrong account**: follow [Switching accounts](#switching-accounts)
- **A model needs a newer CLI**: the composer and the picker say so before you
  send, and the provider shows **Update needed**. **Update Claude CLI**, under the
  Account rows, runs the update in the card, after any running turn on that
  provider. A refused turn keeps your message for a retry. A CLI whose version
  Goodboy can't read is never flagged
- **A model your account can't use**: the turn fails with the provider's reason
  instead of ending empty, and Goodboy stops picking that model for this account
  until the provider answers on it again
