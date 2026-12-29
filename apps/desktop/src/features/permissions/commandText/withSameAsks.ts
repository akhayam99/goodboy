import type { OpenPermissionAsk } from '../openPermissionAsksOf';
import { requestedCallOf } from '../requestedCallOf';
import { askTextOf } from './askTextOf';
import type { RequestToRead } from './requestToReadOf';

type Params = {
  readonly request: RequestToRead;
  readonly item: OpenPermissionAsk;
  readonly same: ReadonlyArray<OpenPermissionAsk>;
};

type LineParams = {
  readonly ask: OpenPermissionAsk;
};

const askLineOf = ({ ask: { toolName, input } }: LineParams): string | null =>
  toolName === 'Read' ? requestedCallOf({ toolName, input }) : askTextOf({ toolName, input });

export const withSameAsks = ({ request, item, same }: Params): RequestToRead => {
  if (request.text === null || same.length === 0) {
    return request;
  }
  const lines = [item, ...same].flatMap((ask) => askLineOf({ ask })?.trim() ?? []);
  return { ...request, text: [...new Set(lines)].join('\n') };
};
