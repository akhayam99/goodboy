import { browserHost } from './browserHost';
import type { BrowserPaneModel, BrowserTabFacts } from './types';

type HostTabParams = {
  readonly tabId: string;
};

type CommandParams = {
  readonly command: (params: HostTabParams) => Promise<unknown>;
};

type Params = {
  readonly fact: BrowserTabFacts | undefined;
  readonly onShown: (params: CommandParams) => void;
};

type PasskeyActions = Pick<
  BrowserPaneModel,
  'dismissPasskey' | 'askPasskeyAgain' | 'choosePasskey' | 'passkeyOffer' | 'addPasskey'
>;

export const passkeyActionsOf = ({ fact, onShown }: Params): PasskeyActions => {
  const passkeyOffer = fact?.passkeyOffer ?? null;
  return {
    dismissPasskey: () => onShown({ command: browserHost.dismissPasskey }),
    askPasskeyAgain: () => onShown({ command: browserHost.askPasskeyAgain }),
    choosePasskey: ({ credentialId }) =>
      onShown({ command: ({ tabId }) => browserHost.choosePasskey({ tabId, credentialId }) }),
    passkeyOffer,
    addPasskey: () => {
      if (passkeyOffer === null) {
        return;
      }
      onShown({ command: ({ tabId }) => browserHost.navigate({ tabId, url: passkeyOffer.url }) });
    },
  };
};
