import { Band } from '@goodboy/ui';
import { ExperimentalChip } from '../../../../../shared/components/ExperimentalChip';
import { MeetingsBand } from '../MeetingsBand';
import { ReplyVoiceField } from '../ReplyVoiceField';
import { SpeechLanguageField } from '../SpeechLanguageField';

export const AppVoiceSection = () => (
  <div className="flex flex-col gap-section">
    <Band inset="content" label="Talking to Goodboy" headingLevel={2} action={<ExperimentalChip />}>
      <div className="flex flex-col">
        <SpeechLanguageField />
        <ReplyVoiceField />
      </div>
    </Band>
    <MeetingsBand />
  </div>
);
