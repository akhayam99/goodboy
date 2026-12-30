import type { WorkspaceId } from '@goodboy/types';
import { Fragment } from 'react';
import { useAppStore } from '../../../../../store';
import { answerFilesOf } from '../../../work/answerFilesOf';
import { openAnswerFile } from '../../../work/openAnswerFile';
import { TeamAsideLink } from './TeamAsideLink';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly text: string;
};

export const TeamAsideAnswer = ({ workspaceId, text }: Props) => {
  const projects = useAppStore((state) => state.projects);
  return (
    <p className="min-w-0 whitespace-pre-line break-words text-ui text-foreground">
      {answerFilesOf({ text, projects, workspaceId }).map(({ at, text: said, file }) =>
        file === null ? (
          <Fragment key={at}>{said}</Fragment>
        ) : (
          <TeamAsideLink
            key={at}
            text={said.slice(said.lastIndexOf('/') + 1)}
            fullText={said}
            look="word"
            onOpen={() => void openAnswerFile({ workspaceId, file })}
          />
        ),
      )}
    </p>
  );
};
