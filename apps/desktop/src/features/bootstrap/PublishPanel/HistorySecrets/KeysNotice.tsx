import type { ReactNode } from 'react';
import { Notice, ScrollFade } from '@goodboy/ui';
import type { HistorySecret } from '../../../../shared/lib/folderPublish/publishPlan';
import { heldKeyOf } from '../heldKeyOf';

type Props = {
  readonly secrets: ReadonlyArray<HistorySecret>;
  readonly title: string;
  readonly body: string;
  readonly actions?: ReactNode;
};

export const KeysNotice = ({ secrets, title, body, actions }: Props) => (
  <Notice tone="danger" placement="inline" role="alert" title={title} body={body} actions={actions}>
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
