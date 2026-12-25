import { Band } from '@goodboy/ui';
import { ReplyVoiceField } from '../ReplyVoiceField';
import { SpeechLanguageField } from '../SpeechLanguageField';

export const AppVoiceSection = () => (
  <div className="flex flex-col gap-section">
    <Band inset="content" label="Speech" headingLevel={2}>
      <div className="flex flex-col">
        <SpeechLanguageField />
        <ReplyVoiceField />
      </div>
    </Band>
  </div>
);
