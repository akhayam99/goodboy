import { Button } from '@goodboy/ui';
import { requestOpenLink } from '../../../../shared/lib/requestOpenLink';

const GOOGLE = 'https://myaccount.google.com/apppasswords';
const APPLE = 'https://account.apple.com/account/manage';

export const MailPasswordHelp = () => (
  <div className="flex min-w-0 flex-col gap-1">
    <div className="flex min-w-0 flex-wrap items-center gap-default">
      <Button variant="fact" size="xs" isFlush onClick={() => requestOpenLink({ url: GOOGLE })}>
        Make an app password for Google
      </Button>
      <Button variant="fact" size="xs" isFlush onClick={() => requestOpenLink({ url: APPLE })}>
        Make an app password for Apple
      </Button>
    </div>
    <p className="text-meta text-faint-foreground">
      Microsoft accounts and work Google accounts can't connect this way yet.
    </p>
  </div>
);
