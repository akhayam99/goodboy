import type { ProviderId } from '@goodboy/types';
import type { ProviderErrorClassification } from '../types';
import type { ProviderRunEnd } from '../providerRunFailureOf';

export type RecordedEnd = Readonly<{
  name: string;
  end: ProviderRunEnd;
  kind: ProviderErrorClassification['kind'] | null;
}>;

type LinesParams = {
  readonly events: ReadonlyArray<unknown>;
};

type CodexParams = {
  readonly message: string;
};

type ResultParams = {
  readonly result: string;
};

type StderrParams = {
  readonly providerId: ProviderId;
  readonly stderr: string;
};

export const CONNECTOR_NOISE =
  '2026-12-25T13:27:23.684018Z ERROR rmcp::transport::worker: worker quit with fatal: Transport channel closed, when AuthRequired(AuthRequiredError { www_authenticate_header: "Bearer error=\\"invalid_token\\", error_description=\\"401 Unauthorized\\", resource_metadata=\\"https://mcp.harborline.example/.well-known/oauth-protected-resource\\"" })';

export const CODEX_LIMIT_MESSAGE =
  'You’ve hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit https://chatgpt.com/settings/usage to purchase more credits or try again at 4:00 PM.';

export const CODEX_LIMIT_DATED_MESSAGE =
  'You’ve hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit https://chatgpt.com/settings/usage to purchase more credits or try again at Dec 28th, 2026 2:48 PM.';

const CODEX_OFFLINE_MESSAGE =
  'Reconnecting... waiting for network (Connection failed: error sending request)';

const CODEX_START = [
  { type: 'thread.started', thread_id: '01a2ad65-c167-7170-81a8-b7f2b5c6d211' },
  { type: 'turn.started' },
];

const linesOf = ({ events }: LinesParams): string =>
  events.map((event) => JSON.stringify(event)).join('\n');

export const codexFailedEnd = ({ message }: CodexParams): ProviderRunEnd => ({
  providerId: 'codex',
  exitCode: 1,
  stdout: linesOf({
    events: [
      ...CODEX_START,
      { type: 'error', message },
      { type: 'turn.failed', error: { message } },
    ],
  }),
  stderr: CONNECTOR_NOISE,
});

const claudeFailedEnd = ({ result }: ResultParams): ProviderRunEnd => ({
  providerId: 'anthropic',
  exitCode: 1,
  stdout: JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result }),
  stderr: '',
});

const stderrEnd = ({ providerId, stderr }: StderrParams): ProviderRunEnd => ({
  providerId,
  exitCode: 1,
  stdout: '',
  stderr,
});

export const PROVIDER_RUN_ENDS: ReadonlyArray<RecordedEnd> = [
  {
    name: 'codex at its limit until later today, with a connector that wants a sign-in',
    end: codexFailedEnd({ message: CODEX_LIMIT_MESSAGE }),
    kind: 'usage_limit',
  },
  {
    name: 'codex at its limit for days',
    end: codexFailedEnd({ message: CODEX_LIMIT_DATED_MESSAGE }),
    kind: 'usage_limit',
  },
  {
    name: 'codex signed out',
    end: codexFailedEnd({
      message:
        'unexpected status 401 Unauthorized: Your authentication token has been invalidated., url: https://api.example.com/v1/responses',
    }),
    kind: 'authentication',
  },
  {
    name: 'codex asked too often',
    end: codexFailedEnd({
      message: 'exceeded retry limit, last status: 429 Too Many Requests',
    }),
    kind: 'rate_limit',
  },
  {
    name: 'codex older than the model',
    end: codexFailedEnd({
      message:
        '{"error": {"type": "invalid_request_error", "message": "The \'harborline-model\' model requires a newer version of Codex. Please upgrade to the latest app or CLI and try again."}}',
    }),
    kind: 'cli_too_old',
  },
  {
    name: 'codex without the model in the plan',
    end: codexFailedEnd({
      message:
        '{"detail": "The \'harborline-model\' model is not supported when using Codex with a ChatGPT account."}',
    }),
    kind: 'model_not_available',
  },
  {
    name: 'codex with its service down',
    end: codexFailedEnd({
      message:
        'unexpected status 503 Service Unavailable: oops, url: https://api.example.com/v1/responses',
    }),
    kind: 'unreachable',
  },
  {
    name: 'codex offline until it was stopped',
    end: {
      providerId: 'codex',
      exitCode: null,
      stdout: linesOf({
        events: [...CODEX_START, { type: 'error', message: CODEX_OFFLINE_MESSAGE }],
      }),
      stderr: CONNECTOR_NOISE,
      isTimedOut: true,
    },
    kind: 'unreachable',
  },
  {
    name: 'codex quiet until it was stopped',
    end: {
      providerId: 'codex',
      exitCode: null,
      stdout: linesOf({ events: CODEX_START }),
      stderr: CONNECTOR_NOISE,
      isTimedOut: true,
    },
    kind: 'timeout',
  },
  {
    name: 'codex that left only the noise of a connector',
    end: {
      providerId: 'codex',
      exitCode: 1,
      stdout: linesOf({ events: CODEX_START }),
      stderr: CONNECTOR_NOISE,
    },
    kind: 'other',
  },
  {
    name: 'codex that lost the network for a moment and then answered',
    end: {
      providerId: 'codex',
      exitCode: 0,
      stdout: linesOf({
        events: [
          ...CODEX_START,
          { type: 'error', message: 'Reconnecting... 2/5 (stream disconnected before completion)' },
          { type: 'item.completed', item: { id: 'item_0', type: 'agent_message', text: 'hi' } },
          { type: 'turn.completed', usage: { input_tokens: 1, output_tokens: 1 } },
        ],
      }),
      stderr: CONNECTOR_NOISE,
    },
    kind: null,
  },
  {
    name: 'claude at its limit',
    end: claudeFailedEnd({ result: "You've hit your limit · resets 4pm (Europe/Rome)" }),
    kind: 'usage_limit',
  },
  {
    name: 'claude at its session limit',
    end: claudeFailedEnd({ result: "You've hit your session limit · resets 4pm (Europe/Rome)" }),
    kind: 'usage_limit',
  },
  {
    name: 'claude without credit',
    end: claudeFailedEnd({ result: 'Credit balance is too low' }),
    kind: 'usage_limit',
  },
  {
    name: 'claude signed out',
    end: claudeFailedEnd({ result: 'Not logged in · Please run /login' }),
    kind: 'authentication',
  },
  {
    name: 'claude with an expired sign-in',
    end: claudeFailedEnd({ result: 'Login expired · Please run /login' }),
    kind: 'authentication',
  },
  {
    name: 'claude without the model',
    end: claudeFailedEnd({
      result:
        "There's an issue with the selected model (harborline-model). It may not exist or you may not have access to it. Run /model to pick a different model.",
    }),
    kind: 'model_not_available',
  },
  {
    name: 'claude offline',
    end: claudeFailedEnd({ result: 'API Error: Unable to connect to API (ConnectionRefused)' }),
    kind: 'unreachable',
  },
  {
    name: 'claude that named nothing',
    end: {
      providerId: 'anthropic',
      exitCode: 1,
      stdout: '{"type":"result","subtype":"error_during_execution","is_error":true}',
      stderr: '',
    },
    kind: 'other',
  },
  {
    name: 'cursor signed out',
    end: stderrEnd({
      providerId: 'cursor',
      stderr:
        "Error: Authentication required. Please run 'cursor-agent login' first, or set CURSOR_API_KEY environment variable.",
    }),
    kind: 'authentication',
  },
  {
    name: 'cursor at its limit',
    end: stderrEnd({
      providerId: 'cursor',
      stderr: 'b: [resource_exhausted] You hit your usage limit',
    }),
    kind: 'usage_limit',
  },
  {
    name: 'cursor without the model',
    end: {
      providerId: 'cursor',
      exitCode: 1,
      stdout: JSON.stringify({
        type: 'result',
        subtype: 'error',
        is_error: true,
        result: 'The model "harborline-model" is not available for this account',
      }),
      stderr: '',
    },
    kind: 'model_not_available',
  },
  {
    name: 'cursor offline',
    end: stderrEnd({
      providerId: 'cursor',
      stderr: 'getaddrinfo ENOTFOUND api.example.com',
    }),
    kind: 'unreachable',
  },
  {
    name: 'copilot without the model',
    end: stderrEnd({
      providerId: 'copilot',
      stderr: 'Error: Model "harborline-model" from --model flag is not available.',
    }),
    kind: 'model_not_available',
  },
  {
    name: 'opencode at its limit',
    end: {
      providerId: 'opencode',
      exitCode: 1,
      stdout: JSON.stringify({
        type: 'error',
        error: {
          name: 'APIError',
          data: { message: '5 hour usage limit reached. It will reset in 2 hours 10 minutes.' },
        },
      }),
      stderr: '',
    },
    kind: 'usage_limit',
  },
  {
    name: 'opencode out of quota',
    end: {
      providerId: 'opencode',
      exitCode: 1,
      stdout: JSON.stringify({
        type: 'error',
        error: {
          name: 'APIError',
          data: { message: 'Quota exceeded. Check your plan and billing details.' },
        },
      }),
      stderr: '',
    },
    kind: 'usage_limit',
  },
  {
    name: 'opencode signed out',
    end: {
      providerId: 'opencode',
      exitCode: 1,
      stdout: JSON.stringify({
        type: 'error',
        error: {
          name: 'APIError',
          data: { message: 'Unauthorized: request was blocked by a gateway or proxy.' },
        },
      }),
      stderr: '',
    },
    kind: 'authentication',
  },
  {
    name: 'antigravity asked too often',
    end: stderrEnd({ providerId: 'gemini', stderr: 'quota exceeded' }),
    kind: 'rate_limit',
  },
  {
    name: 'antigravity that said nothing',
    end: stderrEnd({ providerId: 'gemini', stderr: '' }),
    kind: 'other',
  },
];
