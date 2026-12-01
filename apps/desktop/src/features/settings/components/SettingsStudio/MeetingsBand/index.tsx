import { useEffect } from 'react';
import { Band } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { ModelSettingsRow } from '../../../../transcribe/ModelSettingsRow';
import { MeetingsTranscriptsRow } from './MeetingsTranscriptsRow';

export const MeetingsBand = () => {
  const loadMeetings = useAppStore((state) => state.loadMeetings);

  useEffect(() => {
    void loadMeetings();
  }, [loadMeetings]);

  return (
    <Band inset="content" label="Meetings" headingLevel={2}>
      <div className="flex flex-col">
        <ModelSettingsRow />
        <MeetingsTranscriptsRow />
      </div>
    </Band>
  );
};
