import { extractAuxOutput } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { ASK_COPY } from './askCopy';

type Params = {
  readonly providerId: ProviderId;
  readonly stdout: string;
};

export const askAnswerOf = ({ providerId, stdout }: Params): string => {
  const extracted = extractAuxOutput({ providerId, stdout });
  if (extracted.isError) {
    throw new Error(extracted.errorMessage ?? 'The provider returned an error.');
  }
  const answer = extracted.text.trim();
  if (answer === '') {
    throw new Error(ASK_COPY.emptyAnswerLine);
  }
  return answer;
};
