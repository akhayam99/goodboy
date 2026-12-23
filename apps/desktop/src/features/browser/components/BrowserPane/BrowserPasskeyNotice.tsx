import { KeyRound } from '@goodboy/ui/icons';
import { Button, Notice } from '@goodboy/ui';
import { passkeyLabels } from '../../passkeyLabels';
import type { BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
};

const BLOCKED_TITLE = 'This sign-in needs your own browser. Open this page there.';
const MISSING_TITLE = "This passkey isn't in Goodboy. Sign in another way once, then add one.";
const REPEATED_TITLE = 'This site keeps asking for a passkey.';

export const BrowserPasskeyNotice = ({ model }: Props) => {
  const ask = model.passkeyAsk;
  if (ask !== null && ask.kind === 'choose') {
    const labels = passkeyLabels({
      items: ask.accounts.map((account) => ({ ...account, site: ask.site })),
    });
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
                  {labels.get(account.credentialId)?.owner ?? ask.site}
                </Button>
              ))}
            </>
          }
        />
      </div>
    );
  }
  if (ask !== null && ask.kind === 'repeated') {
    return (
      <div className="px-2">
        <Notice
          tone="info"
          placement="banner"
          role="status"
          icon={KeyRound}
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
