import { formatError, formatUsd, useDropdown } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { SettingWords } from '../../../../shared/components/SettingChip/settingWords';
import { SettingChip } from '../../../../shared/components/SettingChip';
import { LimitAmountForm } from '../../../../shared/components/SettingChip/LimitAmountForm';
import { useLimitAmountDraft } from '../../../../shared/hooks/useLimitAmountDraft';

type Props = {
  readonly sessionId: SessionId;
  readonly chipText?: string;
};

type WordsParams = {
  readonly capUsd: number | null;
};

type ApplyParams = {
  readonly usd: number | null;
};

const HELP =
  'What this session may spend, every agent and run in it. Applies when you press Enter or close.';

const wordsOf = ({ capUsd }: WordsParams): SettingWords => {
  if (capUsd === null) {
    return {
      value: 'none',
      source: '',
      fact: 'No limit',
      chain: 'Session none. Nothing stops this agent.',
    };
  }
  return {
    value: formatUsd(capUsd),
    source: 'from session',
    chain: `Session ${formatUsd(capUsd)}. It counts everything this session spends.`,
  };
};

export const SessionLimitSetting = ({ sessionId, chipText }: Props) => {
  const dropdown = useDropdown({ expectedHeight: 240, expectedWidth: 320, width: 'w-80' });
  const budget = useAppStore((state) => state.sessionBudgets[sessionId] ?? null);
  const setSessionBudget = useAppStore((state) => state.setSessionBudget);
  const clearSessionBudget = useAppStore((state) => state.clearSessionBudget);
  const capUsd = budget?.softCapUsd ?? null;

  const apply = async ({ usd }: ApplyParams): Promise<string | null> => {
    try {
      if (usd === null) {
        await clearSessionBudget(sessionId);
        return null;
      }
      await setSessionBudget(sessionId, usd, budget?.onExceed ?? 'pause');
      return null;
    } catch (error) {
      return `Couldn't change it. ${formatError(error)}`;
    }
  };

  const draft = useLimitAmountDraft({
    reportTo: { sessionId },
    currentUsd: capUsd,
    isOpen: dropdown.open,
    failureTitle: "Couldn't change the session limit",
    apply,
  });

  return (
    <SettingChip
      dropdown={dropdown}
      label={NAMES.spendCap}
      {...(chipText !== undefined && { chipText, title: 'Spend and limit' })}
      words={wordsOf({ capUsd })}
      help={HELP}
      error={draft.error}
    >
      <LimitAmountForm
        label="Limit for this session"
        inputId={`session-limit-${sessionId}`}
        draft={draft}
      />
    </SettingChip>
  );
};
