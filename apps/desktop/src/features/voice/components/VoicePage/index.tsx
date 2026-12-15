import { useCallback, useState } from 'react';
import { PageColumn, PaneShell } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { historyActionOf } from '../../historyActionOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { EarlierList } from './EarlierList';
import { HeardLine } from './HeardLine';
import { LanguageMenu } from './LanguageMenu';
import { MicChip } from './MicChip';
import { MicNotice } from './MicNotice';
import { PlanView } from './PlanView';
import { TalkBox } from './TalkBox';
import { VoiceEmpty } from './VoiceEmpty';

export const VoicePage = () => {
  const ports = useVoicePorts();
  const mic = useAppStore((state) => state.voiceMic);
  const plan = useAppStore((state) => state.voicePlan);
  const history = useAppStore((state) => state.voiceHistory);
  const [draft, setDraft] = useState('');

  const send = useCallback(() => {
    const text = draft.trim();
    if (text === '') {
      return;
    }
    setDraft('');
    void useAppStore.getState().submitUtterance({ text, language: null, source: 'typed', ports });
  }, [draft, ports]);

  const planEntry = plan === null ? null : (history.find((entry) => entry.id === plan.id) ?? null);
  const canUndo = planEntry !== null && historyActionOf({ entry: planEntry }) === 'undo';
  const earlier = history.filter((entry) => entry.id !== plan?.id);

  return (
    <StudioDetail>
      <PaneShell
        page="voice"
        title={NAMES.voiceControl}
        meta={<MicChip mic={mic} />}
        actions={<LanguageMenu />}
        guide={<PageGuideButton />}
      >
        <PageColumn className="flex min-w-0 flex-col gap-section pb-default">
          <MicNotice mic={mic} />
          <TalkBox draft={draft} onDraft={setDraft} onSend={send} />
          <HeardLine />
          {plan === null ? null : (
            <PlanView
              plan={plan}
              ports={ports}
              canUndo={canUndo}
              isUndone={planEntry?.status === 'undone'}
            />
          )}
          {plan === null && history.length === 0 ? (
            <VoiceEmpty commands={ports.commands} onExample={setDraft} />
          ) : null}
          {earlier.length > 0 ? <EarlierList entries={earlier} ports={ports} /> : null}
        </PageColumn>
      </PaneShell>
    </StudioDetail>
  );
};
