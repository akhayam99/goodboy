import type { CoordinateParams } from './types';
import type { UtteranceRoute } from './utteranceRoute';

type Params = CoordinateParams & {
  readonly coordinate: (params: CoordinateParams) => Promise<UtteranceRoute>;
};

export const understandUtterance = async ({
  text,
  language,
  ports,
  coordinate,
}: Params): Promise<UtteranceRoute> => {
  const steps = await ports.understand({ text, language });
  if (steps !== null && steps.length > 0) {
    return { kind: 'steps', steps };
  }
  return coordinate({ text, language, ports });
};
