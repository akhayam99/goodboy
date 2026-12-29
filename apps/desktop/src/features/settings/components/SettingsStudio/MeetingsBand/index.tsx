import { useEffect } from 'react';
import { Band } from '@goodboy/ui';
import { isWindows } from '../../../../../shared/platform/isWindows';
import { useAppStore } from '../../../../../store';
import { ModelSettingsRow } from '../../../../transcribe/ModelSettingsRow';
import { CallPromptRow } from './CallPromptRow';
import { MeetingsTranscriptsRow } from './MeetingsTranscriptsRow';
import { TranscriptionLanguageRow } from './TranscriptionLanguageRow';

export const MeetingsBand = () => {
  const loadMeetings = useAppStore((state) => state.loadMeetings);

  useEffect(() => {
    void loadMeetings();
  }, [loadMeetings]);

  return (
    <Band inset="content" label="Meetings" headingLevel={2}>
      <div className="flex flex-col">
        {isWindows() ? null : (
          <>
            <CallPromptRow />
            <ModelSettingsRow />
            <TranscriptionLanguageRow />
          </>
        )}
        <MeetingsTranscriptsRow />
      </div>
    </Band>
  );
};
