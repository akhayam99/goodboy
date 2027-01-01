import { Notice, ScrollFade } from '@goodboy/ui';
import type { HistorySecret } from '../../../../shared/lib/folderPublish/publishPlan';
import { heldKeyOf } from '../heldKeyOf';

type Props = {
  readonly secrets: ReadonlyArray<HistorySecret>;
};

const WAY_ON =
  'To publish without the earlier commits, copy your files to a new folder and add it as a project.';

export const KeysNotice = ({ secrets }: Props) => (
  <Notice
    tone="danger"
    placement="inline"
    role="alert"
    title={
      secrets.length === 1
        ? '1 file in earlier commits holds a key'
        : `${secrets.length} files in earlier commits hold keys`
    }
    body={`${secrets.length === 1 ? 'It' : 'They'} can't go online. ${WAY_ON}`}
  >
    <ScrollFade fadeFrom="muted" viewportClassName="max-h-64">
      <ul aria-label="Files that hold a key" className="flex flex-col gap-1 text-meta">
        {secrets.map((secret) => (
          <li key={secret.path} className="flex min-w-0 flex-wrap items-center gap-tight">
            <span className="min-w-0 flex-1 break-all text-code text-foreground">
              {secret.path}
            </span>
            <span className="text-muted-foreground">
              {heldKeyOf({ secret }) === 'token' ? 'Holds an access token' : 'Holds a private key'}
            </span>
          </li>
        ))}
      </ul>
    </ScrollFade>
  </Notice>
);
