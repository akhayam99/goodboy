import type { WorkspaceId } from '@goodboy/types';
import { newReaderLineOf } from './newReaderLineOf';
import type { ConsentRead } from './consentReads';
import { PrivateReadProviders } from './PrivateReadProviders';
import { PrivateReadRow } from './PrivateReadRow';
import { RefusedReaders } from './RefusedReaders';
import { usePrivateRead } from '../hooks/usePrivateRead';

type Props = {
  readonly read: ConsentRead;
  readonly workspaceId: WorkspaceId;
};

export const AssistantReads = ({ read, workspaceId }: Props) => {
  const view = usePrivateRead({ read, workspaceId });
  const { ask } = view;
  const isReady = view.phase === 'ready';
  return (
    <div className="flex min-w-0 max-w-[var(--form)] flex-col gap-default">
      <PrivateReadRow read={read} view={view} />
      {isReady && ask.kind === 'providers' ? (
        <div className="flex min-w-0 flex-col gap-tight">
          <p className="text-meta text-foreground">
            {newReaderLineOf({ read: read.id, providers: ask.providers })}
          </p>
          <PrivateReadProviders providers={ask.providers} view={view} />
        </div>
      ) : null}
      {isReady && ask.kind !== 'providers' && view.refused.length > 0 ? (
        <RefusedReaders view={view} />
      ) : null}
    </div>
  );
};
