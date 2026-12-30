import { Band } from '@goodboy/ui';
import { ExperimentalChip } from '../../../../../shared/components/ExperimentalChip';
import { NAMES } from '../../../../../shared/utils/names';
import { MeetingsBand } from '../MeetingsBand';
import { ReplyInCallsField } from '../ReplyInCallsField';
import { ReplyVoiceField } from '../ReplyVoiceField';
import { SpeechLanguageField } from '../SpeechLanguageField';
import { VoiceWordsField } from '../VoiceWordsField';
import { isOffered } from '../../../../../shared/platform/isOffered';

export const AppVoiceSection = () => (
  <div className="flex flex-col gap-section">
    {isOffered({ thing: 'talking' }) ? (
      <Band
        inset="content"
        label={`Talking to ${NAMES.assistant}`}
        headingLevel={2}
        action={<ExperimentalChip />}
      >
        <div className="flex flex-col">
          <SpeechLanguageField />
          <ReplyVoiceField />
          <ReplyInCallsField />
          <VoiceWordsField />
        </div>
      </Band>
    ) : null}
    <MeetingsBand />
  </div>
);
