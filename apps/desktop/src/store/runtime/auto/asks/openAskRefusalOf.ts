import type { ChildRefusal } from '../resolveChild/resolvedDelegateChild';
import { openAsksOf, type OpenAsksOfParams } from './openAsksOf';

type Params = OpenAsksOfParams & {
  readonly slot: number;
};

export const openAskRefusalOf = async ({
  slot,
  ...asked
}: Params): Promise<ChildRefusal | null> => {
  const [call] = await openAsksOf(asked);
  return call === undefined
    ? null
    : {
        slot,
        code: 'retry_unavailable',
        message: `that agent waits for the user to answer its permission request for \`${call}\` and goes on by itself after it: leave its work to it, tell the user it waits, and end your turn`,
      };
};
