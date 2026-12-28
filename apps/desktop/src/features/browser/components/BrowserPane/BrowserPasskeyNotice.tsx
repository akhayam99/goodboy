import { Button } from '@goodboy/ui';
import { passkeyLabels } from '../../passkeyLabels';
import { passkeyLineOf } from '../../passkeyLineOf';
import type { BrowserPaneModel } from '../../types';
import { BrowserPasskeyBar } from './BrowserPasskeyBar';

type Props = {
  readonly model: BrowserPaneModel;
};

const REPEATED_TITLE = 'This site keeps asking for a passkey.';

export const BrowserPasskeyNotice = ({ model }: Props) => {
  const ask = model.passkeyAsk;
  if (ask !== null && ask.kind === 'choose') {
    const labels = passkeyLabels({
      items: ask.accounts.map((account) => ({ ...account, site: ask.site })),
    });
    return (
      <BrowserPasskeyBar
        title={`Choose the account to sign in to ${ask.site}.`}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={model.dismissPasskey}>
              Dismiss
            </Button>
            {ask.accounts.map((account) => (
              <Button
                key={account.credentialId}
                variant="secondary"
                size="sm"
                onClick={() => model.choosePasskey({ credentialId: account.credentialId })}
              >
                {labels.get(account.credentialId)?.owner ?? ask.site}
              </Button>
            ))}
          </>
        }
      />
    );
  }
  if (ask !== null && ask.kind === 'repeated') {
    return (
      <BrowserPasskeyBar
        title={REPEATED_TITLE}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={model.dismissPasskey}>
              Dismiss
            </Button>
            <Button variant="secondary" size="sm" onClick={model.askPasskeyAgain}>
              Ask again
            </Button>
          </>
        }
      />
    );
  }
  if (ask === null && !model.isPasskeyBlocked) {
    return null;
  }
  const line = passkeyLineOf({ ask });
  return (
    <BrowserPasskeyBar
      title={line.title}
      actions={
        <Button
          variant={line.button === 'Dismiss' ? 'ghost' : 'secondary'}
          size="sm"
          onClick={model.dismissPasskey}
        >
          {line.button}
        </Button>
      }
    />
  );
};
