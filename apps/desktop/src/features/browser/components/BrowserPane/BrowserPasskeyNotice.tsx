import { KeyRound } from '@goodboy/ui/icons';
import { Button, Notice } from '@goodboy/ui';
import type { BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
};

const BLOCKED_TITLE = 'This sign-in needs your own browser. Open this page there.';
const MISSING_TITLE = "This passkey isn't in Goodboy. Sign in another way once, then add one.";

export const BrowserPasskeyNotice = ({ model }: Props) => {
  const ask = model.passkeyAsk;
  if (ask !== null && ask.kind === 'choose') {
    return (
      <div className="px-2">
        <Notice
          tone="info"
          placement="banner"
          role="status"
          icon={KeyRound}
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
                  {account.name === '' ? ask.site : account.name}
                </Button>
              ))}
            </>
          }
        />
      </div>
    );
  }
  if (ask === null && !model.isPasskeyBlocked) {
    return null;
  }
  return (
    <div className="px-2">
      <Notice
        tone="info"
        placement="banner"
        role="status"
        icon={KeyRound}
        title={ask === null ? BLOCKED_TITLE : MISSING_TITLE}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={model.dismissPasskey}>
              Dismiss
            </Button>
            <Button variant="secondary" size="sm" onClick={model.openOutside}>
              Open in your browser
            </Button>
          </>
        }
      />
    </div>
  );
};
