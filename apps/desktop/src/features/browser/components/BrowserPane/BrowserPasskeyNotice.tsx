import { KeyRound } from '@goodboy/ui/icons';
import { Button, Notice } from '@goodboy/ui';
import { passkeyLabels } from '../../passkeyLabels';
import type { BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
};

const BLOCKED_TITLE =
  "This passkey request can't be answered here. Sign in another way on this page.";
const MISSING_TITLE =
  "Passkeys saved in iCloud or another app can't open here. Sign in another way, then add one.";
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
              <Button variant="ghost" size="sm" onClick={model.dismissPasskey}>
                Dismiss
              </Button>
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
  if (ask !== null) {
    return (
      <div className="px-2">
        <Notice
          tone="info"
          placement="banner"
          role="status"
          icon={KeyRound}
          title={MISSING_TITLE}
          actions={
            <Button variant="secondary" size="sm" onClick={model.dismissPasskey}>
              Skip passkey
            </Button>
          }
        />
      </div>
    );
  }
  if (!model.isPasskeyBlocked) {
    return null;
  }
  return (
    <div className="px-2">
      <Notice
        tone="info"
        placement="banner"
        role="status"
        icon={KeyRound}
        title={BLOCKED_TITLE}
        actions={
          <Button variant="ghost" size="sm" onClick={model.dismissPasskey}>
            Dismiss
          </Button>
        }
      />
    </div>
  );
};
