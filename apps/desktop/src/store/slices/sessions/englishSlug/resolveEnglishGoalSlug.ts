import { getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import type { SessionId, TaskModelPreference } from '@goodboy/types';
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

const ENGLISH_SLUG_SYSTEM_PROMPT = [
  'Turn the task description below into a git branch slug in English.',
  'Reply with the slug only: 3 to 5 meaningful English words, lowercase, joined by dashes, using only a to z and 0 to 9.',
  'Translate the meaning into English, keep product and code names as they are, drop filler words, and leave out ticket ids such as ABC-123.',
  'No quotes, no explanation, no extra lines.',
].join(' ');

type AskParams = TaskModelPreference &
  Readonly<{
    text: string;
    workingDir?: string;
  }>;

const askEnglishSlug = async ({
  text,
  providerId,
  model,
  effort,
  workingDir,
}: AskParams): Promise<string | null> => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timeoutId = setTimeout(() => resolve(TIMED_OUT), ENGLISH_SLUG_TIMEOUT_MS);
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
        invokeFn: invokeCommand,
      }),
      timeout,
    ]);
    if (result === TIMED_OUT) {
      throw new Error('english slug generation timed out');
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
  readonly text: string;
};

const generate = async ({ set, get, sessionId, text }: GenerateParams): Promise<string | null> => {
  try {
    const chain = await runHelperTask({
      set,
      get,
      sessionId,
      first: selectTaskModel({ state: get(), sessionId, task: 'agent_naming' }),
      budgetMs: ENGLISH_SLUG_TIMEOUT_MS,
      run: ({ ...model }) => askEnglishSlug({ text, ...model }),
    });
    return chain.ok ? chain.value : null;
  } catch (error) {
    console.error(`english branch slug failed: ${formatError(error)}`);
    return null;
  }
};

const pending = new Map<string, Promise<string | null>>();

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly goal: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

export const resolveEnglishGoalSlug = async ({
  set,
  get,
  sessionId,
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
  const started = generate({ set, get, sessionId, text }).then((slug) => {
    englishSlugCache.write({ text, slug });
    pending.delete(text);
    return slug;
  });
  pending.set(text, started);
  return started;
};
