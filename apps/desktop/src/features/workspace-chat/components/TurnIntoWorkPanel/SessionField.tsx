import { useMemo } from 'react';
import { Listbox } from '@goodboy/ui';
import type { Project, Session, SessionId } from '@goodboy/types';
import { useProjectMountsForSessions, useSessionStageInfos } from '../../../../store';
import { sessionPickerOptions } from './sessionPickerOptions';

type Props = {
  readonly sessions: ReadonlyArray<Session>;
  readonly projects: ReadonlyArray<Project>;
  readonly value: SessionId | null;
  readonly onChange: (sessionId: SessionId) => void;
};

export const SessionField = ({ sessions, projects, value, onChange }: Props) => {
  const infos = useSessionStageInfos(sessions);
  const mounts = useProjectMountsForSessions({ sessions });
  const options = useMemo(
    () =>
      sessionPickerOptions({
        sessions,
        infos,
        mounts,
        projectNames: new Map(projects.map((project) => [project.id, project.name])),
        nowMs: Date.now(),
      }),
    [sessions, infos, mounts, projects],
  );
  return (
    <Listbox
      ariaLabel="Session"
      size="sm"
      isBlock
      popupWidth="trigger"
      searchable
      searchLabel="Search sessions"
      searchPlaceholder="Search sessions"
      placeholder="Pick a session"
      emptyLabel="No sessions yet"
      noMatchLabel="No sessions match"
      options={options}
      value={value}
      onChange={onChange}
    />
  );
};
