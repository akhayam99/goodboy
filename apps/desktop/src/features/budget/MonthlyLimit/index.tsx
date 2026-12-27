import { useCallback, useEffect, useState } from 'react';
import type { ProviderId } from '@goodboy/types';
import { ErrorStrip, formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { useProviderCaps } from '../hooks/useProviderCaps';
import { CapEditor } from '../components/spend/CapEditor';

type Props = {
  readonly providerId: ProviderId;
};

type Read =
  | { readonly kind: 'reading' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'failed'; readonly error: Error };

const HINT = 'One limit for every workspace.';

export const MonthlyLimit = ({ providerId }: Props) => {
  const loadBudgetRules = useAppStore((state) => state.loadBudgetRules);
  const { rules, saveProviderCap, removeProviderCap } = useProviderCaps();
  const [read, setRead] = useState<Read>({ kind: 'reading' });
  const rule = rules.find((candidate) => candidate.provider === providerId) ?? null;

  const load = useCallback(async () => {
    try {
      await loadBudgetRules();
      setRead({ kind: 'ready' });
    } catch (error) {
      setRead({ kind: 'failed', error: new Error(formatError(error)) });
    }
  }, [loadBudgetRules]);

  useEffect(() => {
    void load();
  }, [load]);

  if (read.kind === 'reading') {
    return null;
  }
  if (read.kind === 'failed') {
    return <ErrorStrip labels={['limits']} error={read.error} onRetry={() => void load()} />;
  }
  return (
    <CapEditor
      key={providerId}
      label="Monthly limit"
      hint={HINT}
      currentCapUsd={rule?.capUsd ?? null}
      currentThresholdPct={rule?.alertThresholdPct ?? null}
      onSave={({ capUsd, thresholdPct }) =>
        saveProviderCap({ provider: providerId, capUsd, thresholdPct })
      }
      onRemove={() => removeProviderCap({ provider: providerId })}
    />
  );
};
