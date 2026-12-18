import { useCallback, useRef, useState } from 'react';
import { PageColumn, PaneShell, useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { useVoiceTurnList } from '../../hooks/useVoiceTurnList';
import { pageKeyOf } from '../../pageKeyOf';
import { EarlierList } from './EarlierList';
import { EveryCommand } from './EveryCommand';
import { HeardLine } from './HeardLine';
import { LanguageMenu } from './LanguageMenu';
import { MicChip } from './MicChip';
import { MicNotice } from './MicNotice';
import { PlanView } from './PlanView';
import { TalkingAbout } from '../TalkingAbout';
import { TalkBox } from './TalkBox';
import { VoiceEmpty } from './VoiceEmpty';

const RETRYABLE_VERDICTS: ReadonlySet<string> = new Set(['notUnderstood', 'failed', 'unloaded']);

export const VoicePage = () => {
  const ports = useVoicePorts();
  const mic = useAppStore((state) => state.voiceMic);
  const plan = useAppStore((state) => state.voicePlan);
  const history = useVoiceTurnList();
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const send = useCallback(() => {
    const text = draft.trim();
    if (text === '') {
      return;
    }
    setDraft('');
    inputRef.current?.blur();
    void useAppStore.getState().submitUtterance({ text, language: null, source: 'typed', ports });
  }, [draft, ports]);

  const reuseFailedPhrase = useCallback(() => {
    if (draft !== '') {
      return;
    }
    const state = useAppStore.getState();
    const heard = state.voiceHeard;
    if (heard !== null && RETRYABLE_VERDICTS.has(heard.verdict)) {
      setDraft(heard.said);
      return;
    }
    const open = state.voicePlan;
    if (open !== null && (open.status === 'failed' || open.status === 'cancelled')) {
      setDraft(open.utterance);
    }
  }, [draft]);

  const pickExample = useCallback((phrase: string) => {
    setDraft(phrase);
    inputRef.current?.focus();
  }, []);

  const isPlanOpen = plan !== null && (plan.status === 'needs' || plan.status === 'running');
  const isEscapeLive = mic !== 'listening' && (isPlanOpen || draft !== '');
  useEscapeLayer(() => {
    const isDraftFirst =
      draft !== '' && plan?.status !== 'needs' && document.activeElement === inputRef.current;
    if (plan !== null && isPlanOpen && !isDraftFirst) {
      void useAppStore.getState().cancelPlan({ planId: plan.id });
      return;
    }
    setDraft('');
    inputRef.current?.blur();
  }, isEscapeLive);

  const isUndone =
    plan !== null && history.some((entry) => entry.id === plan.id && entry.status === 'undone');

  return (
    <StudioDetail>
      <PaneShell
        page="voice"
        title={NAMES.voiceControl}
        actions={
          <span className="flex min-w-0 items-center gap-default">
            <TalkingAbout />
            <MicChip />
            <LanguageMenu />
          </span>
        }
        guide={<PageGuideButton />}
      >
        <PageColumn className="min-w-0">
          <div
            data-voice-page=""
            tabIndex={-1}
            onKeyDown={(event) => {
              const key = pageKeyOf({ event: event.nativeEvent, plan });
              if (key === null || plan === null) {
                return;
              }
              event.preventDefault();
              const state = useAppStore.getState();
              const target = { planId: plan.id, stepIndex: key.stepIndex };
              if (key.kind === 'confirm') {
                void state.confirmStep(target);
                return;
              }
              void state.pickCandidate({ ...target, candidateIndex: key.candidateIndex });
            }}
            className="flex min-w-0 flex-col gap-section focus:outline-none"
          >
            <MicNotice mic={mic} />
            <TalkBox
              draft={draft}
              inputRef={inputRef}
              onDraft={setDraft}
              onSend={send}
              onFocusInput={reuseFailedPhrase}
            />
            {plan === null && history.length === 0 ? null : (
              <EveryCommand commands={ports.commands} />
            )}
            <HeardLine ports={ports} />
            {plan === null ? null : (
              <PlanView plan={plan} ports={ports} isUndone={isUndone} isCompact={false} />
            )}
            {plan === null && history.length === 0 ? (
              <VoiceEmpty commands={ports.commands} onExample={pickExample} />
            ) : null}
            {history.length > 0 ? <EarlierList entries={history} ports={ports} /> : null}
          </div>
        </PageColumn>
      </PaneShell>
    </StudioDetail>
  );
};
