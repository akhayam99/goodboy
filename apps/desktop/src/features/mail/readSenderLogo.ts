import { mailCommands } from './mailCommands';
import { SENDER_LOGO_ANSWERS } from './SENDER_LOGO_ANSWERS';

type Params = { readonly domain: string };

export const readSenderLogo = ({ domain }: Params): Promise<string | null> => {
  const known = SENDER_LOGO_ANSWERS.get(domain);
  if (known !== undefined) {
    return known;
  }
  const answer = mailCommands.senderLogo({ domain }).then(
    ({ logo }) => logo,
    () => null,
  );
  SENDER_LOGO_ANSWERS.set(domain, answer);
  return answer;
};
