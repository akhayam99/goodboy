import { mailCommands } from './mailCommands';

type Params = { readonly domain: string };

const asked = new Map<string, Promise<string | null>>();

export const readSenderLogo = ({ domain }: Params): Promise<string | null> => {
  const known = asked.get(domain);
  if (known !== undefined) {
    return known;
  }
  const answer = mailCommands.senderLogo({ domain }).then(
    ({ logo }) => logo,
    () => null,
  );
  asked.set(domain, answer);
  return answer;
};
