import { invokeCommand } from '../../shared/lib/invokeCommand';
import { extractAuxOutput, getDefaultBinary, runAuxOneShot } from '@goodboy/core/providers';
import type { SummarizeForWorkParams } from './chatBackend';

export const summarizeForWorkViaAux = async ({
  provider,
  model,
  effort,
  systemPrompt,
  userMessage,
}: SummarizeForWorkParams): Promise<string> => {
  const result = await runAuxOneShot({
    providerId: provider,
    model,
    ...(effort != null && { effort }),
    binary: getDefaultBinary(provider),
    userMessage,
    systemPrompt,
    invokeFn: invokeCommand,
  });
  return extractAuxOutput({ providerId: provider, stdout: result.stdout }).text;
};
