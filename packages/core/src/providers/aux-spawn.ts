import type { EffortLevel, ProviderId } from '@goodboy/types';
import { cliModelId } from './cliModelId';
import { customRunOf } from './custom/customRun';
import { ProviderRunError } from './failure/ProviderRunError';
import { providerRunFailureOf } from './failure/providerRunFailureOf';
import { providerFlags } from './providerFlags';

export type AuxSpawnResult = {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
  readonly isTimedOut?: boolean;
};

type Params = {
  readonly providerId: ProviderId;
  readonly model: string;
  readonly effort?: EffortLevel;
  readonly binary: string;
  readonly userMessage: string;
  readonly systemPrompt: string;
  readonly workingDir?: string;
  readonly runId?: string;
  readonly invokeFn: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
};

export const runAuxOneShot = async ({
  providerId,
  model,
  effort,
  binary,
  userMessage,
  systemPrompt,
  workingDir,
  runId,
  invokeFn,
}: Params): Promise<AuxSpawnResult> => {
  const customRun = providerFlags({ id: providerId }).hasCustomEndpoint
    ? customRunOf({ model })
    : null;
  const result = await invokeFn<AuxSpawnResult>('summarize_session', {
    args: {
      ...(customRun !== null && { customRun }),
      providerId,
      model: cliModelId({ provider: providerId, model }),
      ...(effort != null && { effort }),
      binary,
      userMessage,
      systemPrompt,
      ...(workingDir != null && { workingDir }),
      ...(runId != null && { runId }),
    },
  });
  const failure = providerRunFailureOf({ providerId, ...result });
  if (failure !== null) {
    throw new ProviderRunError({ failure });
  }
  return result;
};
