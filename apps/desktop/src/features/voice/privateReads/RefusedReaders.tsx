import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { providerNamesOf } from './providerNamesOf';
import type { PrivateReadView } from '../hooks/usePrivateRead';

type Props = { readonly view: PrivateReadView };

type AllowParams = { readonly providerId: ProviderId };

export const RefusedReaders = ({ view }: Props) => {
  const [pressed, setPressed] = useState<ProviderId | null>(null);
  const allow = async ({ providerId }: AllowParams): Promise<void> => {
    setPressed(providerId);
    await view.change({ change: { kind: 'allow', providers: [providerId] } });
    setPressed(null);
  };
  return (
    <div data-private-read-refused="" className="flex min-w-0 flex-wrap items-center gap-tight">
      {view.refused.map((providerId) => (
        <Button
          key={providerId}
          size="sm"
          variant="secondary"
          isBusy={pressed === providerId}
          disabled={view.isBusy}
          onClick={() => void allow({ providerId })}
        >
          {`Allow ${providerNamesOf({ providers: [providerId] })}`}
        </Button>
      ))}
    </div>
  );
};
