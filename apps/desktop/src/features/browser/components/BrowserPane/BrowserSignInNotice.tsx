import { KeyRound } from '@goodboy/ui/icons';
import { Button, Notice } from '@goodboy/ui';
import { useSignInNotice } from '../../hooks/useSignInNotice';
import type { BrowserConsoleEntry, BrowserPaneModel } from '../../types';

type Props = {
  readonly model: BrowserPaneModel;
  readonly entries: ReadonlyArray<BrowserConsoleEntry>;
};

export const BrowserSignInNotice = ({ model, entries }: Props) => {
  const notice = useSignInNotice({
    sessionId: model.sessionId,
    siteHost: model.siteHost,
    entries,
  });
  if (!notice.isShown) {
    return null;
  }
  return (
    <div className="px-2">
      <Notice
        tone="info"
        placement="banner"
        role="status"
        icon={KeyRound}
        title={`This browser keeps its own sign-ins for ${notice.workspaceName ?? 'this workspace'}`}
        body="Sign in here once, or open the page in your browser."
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={notice.dismiss}>
              Dismiss
            </Button>
            {model.canOpenOutside ? (
              <Button variant="secondary" size="sm" onClick={model.openOutside}>
                Open in your browser
              </Button>
            ) : null}
          </>
        }
      />
    </div>
  );
};
