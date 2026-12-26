import type { MailAccount, MailMessage } from '@goodboy/types';
import type { MailContext, MailWorkRef } from '../rules/mailRuleTypes';

type Params = {
  readonly accounts: ReadonlyArray<MailAccount>;
  readonly profileName: string;
  readonly messages: ReadonlyArray<MailMessage>;
  readonly projects: ReadonlyArray<string>;
  readonly openWork: ReadonlyArray<MailWorkRef>;
};

export const mailContextOf = ({
  accounts,
  profileName,
  messages,
  projects,
  openWork,
}: Params): MailContext => {
  const name = profileName.trim();
  const myAddresses = accounts.map((account) => account.address.toLowerCase());
  const sentTo = messages
    .filter((message) => message.box === 'sent')
    .flatMap((message) => [...message.to, ...message.cc])
    .map((address) => address.toLowerCase());
  return {
    myAddresses,
    myNames: name === '' ? [] : [...new Set([name, name.split(' ')[0] ?? name])],
    knownPeople: [...new Set(sentTo)].filter((address) => !myAddresses.includes(address)),
    projects,
    openWork,
  };
};
