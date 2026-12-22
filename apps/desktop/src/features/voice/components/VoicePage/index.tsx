import { PageColumn, PaneShell } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { ExperimentalChip } from '../../../../shared/components/ExperimentalChip';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { useAssistantInput } from '../../hooks/useAssistantInput';
import { useVoiceTurnIds } from '../../hooks/useVoiceTurnIds';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { openChoiceTurnIdOf } from '../../openChoiceTurnIdOf';
import { planHereOf } from '../../planHereOf';
import { AssistantEmpty } from '../AssistantPane/AssistantEmpty';
import { AssistantInput } from '../AssistantPane/AssistantInput';
import { AssistantThread } from '../AssistantPane/AssistantThread';
import { TalkingAbout } from '../TalkingAbout';
import { EarlierList } from './EarlierList';
import { HeardLine } from './HeardLine';
import { MicChip } from './MicChip';
import { MicNotice } from './MicNotice';

export const VoicePage = () => {
  const input = useAssistantInput();
  const mic = useAppStore((state) => state.voiceMic);
  const plan = useAppStore((state) => planHereOf({ state }));
  const hasTurns = useVoiceTurnIds().length > 0;
  const openChoiceTurnId = useAppStore((state) => openChoiceTurnIdOf({ state }));
  useAssistantKeys({ plan, openChoiceTurnId, ports: input.ports });

  return (
    <StudioDetail>
      <PaneShell
        page="voice"
        title={NAMES.voiceControl}
        badge={<ExperimentalChip />}
        actions={
          <span className="flex min-w-0 items-center gap-default">
            <TalkingAbout />
            <MicChip />
          </span>
        }
        guide={<PageGuideButton />}
      >
        <PageColumn className="min-w-0">
          <div data-voice-page="" className="flex min-w-0 flex-col gap-section">
            <MicNotice mic={mic} />
            {hasTurns || mic === 'listening' ? (
              <AssistantThread ports={input.ports} />
            ) : (
              <AssistantEmpty commands={input.ports.commands} onExample={input.fill} isWide />
            )}
            <HeardLine ports={input.ports} />
            <AssistantInput input={input} />
            <EarlierList ports={input.ports} />
          </div>
        </PageColumn>
      </PaneShell>
    </StudioDetail>
  );
};
