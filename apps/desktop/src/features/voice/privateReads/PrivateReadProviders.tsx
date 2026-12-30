import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { providerNamesOf } from './providerNamesOf';
import type { PrivateReadView } from '../hooks/usePrivateRead';

type Props = {
  readonly providers: ReadonlyArray<ProviderId>;
  readonly view: PrivateReadView;
  readonly onAnswered?: () => void;
};

type Answer = 'allow' | 'refuse';

type AnswerParams = { readonly kind: Answer };

export const PrivateReadProviders = ({ providers, view, onAnswered }: Props) => {
  const [pressed, setPressed] = useState<Answer | null>(null);
  const answer = async ({ kind }: AnswerParams): Promise<void> => {
    setPressed(kind);
    const isSaved = await view.change({ change: { kind, providers } });
    setPressed(null);
    if (isSaved && (kind === 'allow' || view.readers.length > 0)) {
      onAnswered?.();
    }
  };
  return (
    <div data-private-read-providers="" className="flex min-w-0 flex-wrap items-center gap-tight">
      <Button
        size="sm"
        variant="secondary"
        isBusy={pressed === 'allow'}
        disabled={view.isBusy}
        onClick={() => void answer({ kind: 'allow' })}
      >
        {`Allow ${providerNamesOf({ providers })}`}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        isBusy={pressed === 'refuse'}
        disabled={view.isBusy}
        onClick={() => void answer({ kind: 'refuse' })}
      >
        {"Don't allow"}
      </Button>
    </div>
  );
};
