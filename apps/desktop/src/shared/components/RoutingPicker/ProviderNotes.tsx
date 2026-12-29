import type { ProviderStanding } from '@goodboy/core/providers';
import { cn, tintClasses } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { canCallGoodboyHere } from '../../utils/canCallGoodboyHere';

type Props = {
  readonly provider: ProviderId;
  readonly label: string;
  readonly isConnected: boolean;
  readonly standing: Readonly<{ standing: ProviderStanding; text: string }> | null;
};

export const ProviderNotes = ({ provider, label, isConnected, standing }: Props) => {
  const canCall = canCallGoodboyHere({ provider });

  return (
    <>
      {standing !== null && standing.standing !== 'not-connected' ? (
        <p
          role="note"
          className={cn(
            'px-3 pb-1 text-meta',
            standing.standing === 'at-limit'
              ? tintClasses('warning').text
              : 'text-muted-foreground',
          )}
        >
          {label} · {standing.text}
        </p>
      ) : null}
      {isConnected && !canCall ? (
        <p role="note" className="px-3 pb-1 text-meta text-muted-foreground">
          {label} · Can&apos;t use your connected tools on Windows
        </p>
      ) : null}
    </>
  );
};
