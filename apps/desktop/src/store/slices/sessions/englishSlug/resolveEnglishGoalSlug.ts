import { getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import type { SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { selectTaskModel } from '../../../runtime/models/selectTaskModel';
import type { GetFn, SetFn } from '../../../slice-types';
import { runHelperTask } from '../../providerLimits/runHelperTask';
import { branchGoalText } from '../branchGoalText';
import { englishSlugCache } from './englishSlugCache';
import { isEnglishGoal } from './isEnglishGoal';
import { parseEnglishSlug } from './parseEnglishSlug';

const ENGLISH_SLUG_TIMEOUT_MS = 3_000;
const TIMED_OUT = Symbol('timed-out');
const TIMED_OUT_MESSAGE = 'english slug generation timed out';

const ENGLISH_SLUG_SYSTEM_PROMPT = [
  'Turn the task description below into a git branch slug in English.',
  'Reply with the slug only: 3 to 5 meaningful English words, lowercase, joined by dashes, using only a to z and 0 to 9.',
  'Translate the meaning into English, keep product and code names as they are, drop filler words, and leave out ticket ids such as ABC-123.',
  'No quotes, no explanation, no extra lines.',
].join(' ');

type AskParams = TaskModelPreference &
  Readonly<{
    text: string;
    deadlineAt: number;
    workingDir?: string;
  }>;

const askEnglishSlug = async ({
  text,
  deadlineAt,
  providerId,
  model,
  effort,
  workingDir,
}: AskParams): Promise<string | null> => {
  const remainingMs = deadlineAt - Date.now();
  if (remainingMs <= 0) {
    throw new Error(TIMED_OUT_MESSAGE);
  }
  const runId = crypto.randomUUID();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timeoutId = setTimeout(() => {
      resolve(TIMED_OUT);
      void Promise.resolve(invokeCommand('summarize_cancel', { runId })).catch((error: unknown) =>
        console.warn(`english branch slug cancel failed: ${formatError(error)}`),
      );
    }, remainingMs);
  });
  try {
    const result = await Promise.race([
      runAuxOneShot({
        providerId,
        model,
        ...(effort != null && { effort }),
        binary: getDefaultBinary(providerId),
        userMessage: text,
        systemPrompt: ENGLISH_SLUG_SYSTEM_PROMPT,
        ...(workingDir != null && { workingDir }),
        runId,
        invokeFn: invokeCommand,
      }),
      timeout,
    ]);
    if (result === TIMED_OUT) {
      throw new Error(TIMED_OUT_MESSAGE);
    }
    if ((result.exitCode ?? 0) !== 0) {
      return null;
    }
    return parseEnglishSlug({ providerId, stdout: result.stdout, goal: text });
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
};

type GenerateParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId | null;
  readonly text: string;
};

const generate = async ({
  set,
  get,
  sessionId,
  workspaceId,
  text,
}: GenerateParams): Promise<string | null> => {
  const deadlineAt = Date.now() + ENGLISH_SLUG_TIMEOUT_MS;
  let isExpired = false;
  let expiryId: ReturnType<typeof setTimeout> | null = null;
  const expiry = new Promise<null>((resolve) => {
    expiryId = setTimeout(() => {
      isExpired = true;
      resolve(null);
    }, ENGLISH_SLUG_TIMEOUT_MS);
  });
  try {
    const chain = await Promise.race([
      runHelperTask({
        set,
        get,
        sessionId,
        workspaceId,
        first: selectTaskModel({ state: get(), sessionId, workspaceId, task: 'agent_naming' }),
        budgetMs: ENGLISH_SLUG_TIMEOUT_MS,
        shouldStop: () => isExpired,
        run: ({ ...model }) => askEnglishSlug({ text, deadlineAt, ...model }),
      }),
      expiry,
    ]);
    return chain?.ok === true ? chain.value : null;
  } catch (error) {
    console.error(`english branch slug failed: ${formatError(error)}`);
    return null;
  } finally {
    if (expiryId !== null) {
      clearTimeout(expiryId);
    }
  }
};

const pending = new Map<string, Promise<string | null>>();

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly goal: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

export const resolveEnglishGoalSlug = async ({
  set,
  get,
  sessionId,
  workspaceId = null,
  goal,
  taskIdentifiers = [],
}: Params): Promise<string | null> => {
  const text = branchGoalText({ goal, taskIdentifiers });
  if (text === '' || isEnglishGoal({ text })) {
    return null;
  }
  const cached = englishSlugCache.read({ text });
  if (cached !== undefined) {
    return cached.slug;
  }
  const running = pending.get(text);
  if (running !== undefined) {
    return running;
  }
  const started = generate({ set, get, sessionId, workspaceId, text }).then((slug) => {
    englishSlugCache.write({ text, slug });
    pending.delete(text);
    return slug;
  });
  pending.set(text, started);
  return started;
};
