import { useEffect } from 'react';
import { Band } from '@goodboy/ui';
import { isOffered } from '../../../../../shared/platform/isOffered';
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
    <Band
      inset="content"
      label={isOffered({ thing: 'talking' }) ? 'Meetings' : undefined}
      ariaLabel={isOffered({ thing: 'talking' }) ? undefined : 'Meetings'}
      headingLevel={2}
    >
      <div className="flex flex-col">
        <CallPromptRow />
        {isOffered({ thing: 'transcripts' }) ? (
          <>
            <ModelSettingsRow />
            <TranscriptionLanguageRow />
          </>
        ) : null}
        <MeetingsTranscriptsRow />
      </div>
    </Band>
  );
};
