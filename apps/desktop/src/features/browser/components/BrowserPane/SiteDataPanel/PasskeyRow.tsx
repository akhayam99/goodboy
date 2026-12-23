import { useState } from 'react';
import { KeyRound } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import { formatDate } from '../../../../../shared/utils/time/formatDate';
import type { BrowserPasskey } from '../../../types';
import { BrowserFavicon } from '../BrowserFavicon';

type RemoveParams = {
  readonly credentialId: string;
};

type Props = {
  readonly passkey: BrowserPasskey;
  readonly onRemove: (params: RemoveParams) => Promise<void>;
};

const REMOVE_VERB = 'Remove passkey';

export const PasskeyRow = ({ passkey, onRemove }: Props) => {
  const [isAsking, setIsAsking] = useState(false);
  const site = passkey.site;
  const made = formatDate({ at: passkey.createdMs });
  const owner = passkey.account === '' ? site : passkey.account;
  if (isAsking) {
    return (
      <InlineConfirm
        role="danger"
        icon={<KeyRound size={ICON_SIZE.row} aria-hidden />}
        title={`Remove the passkey for ${owner}?`}
        description="The site still lists it, so keep another way to sign in."
        confirmLabel="Remove"
        onConfirm={async () => {
          await onRemove({ credentialId: passkey.credentialId });
          setIsAsking(false);
        }}
        onCancel={() => setIsAsking(false)}
      />
    );
  }
  return (
    <div
      data-passkey={passkey.credentialId}
      className="flex min-w-0 items-center gap-tight rounded-md px-2 py-2"
    >
      <BrowserFavicon url={`https://${site}`} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-foreground">{site}</span>
        <span className="truncate text-meta text-muted-foreground">
          {passkey.account === '' ? made : `${passkey.account}, ${made}`}
        </span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        intent={actionIntentOf({ verb: REMOVE_VERB })}
        aria-label={`Remove the passkey for ${owner}`}
        onClick={() => setIsAsking(true)}
      >
        Remove
      </Button>
    </div>
  );
};
