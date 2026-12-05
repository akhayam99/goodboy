import type { SessionId } from '@goodboy/types';
import { openWebLink } from '../../browser/openWebLink';
import { ownBrowserClickWord } from '../../browser/ownBrowserClickWord';

type Props = {
  readonly port: number;
  readonly sessionId: SessionId | null;
};

export const PortLinkButton = ({ port, sessionId }: Props) => (
  <button
    type="button"
    aria-label={`Open localhost:${port}`}
    title={`${ownBrowserClickWord()} opens your browser`}
    onClick={(event) => void openWebLink({ sessionId, url: `http://localhost:${port}`, event })}
    className="rounded-sm bg-fill px-2 tabular-nums text-foreground hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
  >
    {`:${port}`}
  </button>
);
