import type { ReactNode } from 'react';
import type { SessionArtifact } from '@goodboy/types';
import { Markdown } from '@goodboy/ui';
import { artifactFactsOf } from './artifactFactsOf';
import { CONTENTS_MIN_SECTIONS, documentOutline } from './documentOutline';
import { dropLeadingTitleHeading } from '../../../../shared/utils/dropLeadingTitleHeading';
import { PrintContents } from './PrintContents';
import { PrintLetterhead } from './PrintLetterhead';
import { splitLead } from '../../../../shared/utils/splitLead';
import './artifactDocument.css';

type ArtifactDocumentMedium = 'screen' | 'file';

type Props = {
  readonly artifact: SessionArtifact;
  readonly medium: ArtifactDocumentMedium;
  readonly author?: string | undefined;
  readonly contents?: ReactNode;
};

export const ArtifactDocument = ({ artifact, medium, author, contents }: Props) => {
  const body = dropLeadingTitleHeading({
    sourceText: artifact.sourceText,
    title: artifact.title,
  });
  const { lead, rest } = splitLead({ sourceText: body });
  const sections = documentOutline({ sourceText: rest });
  return (
    <article
      data-testid="artifact-document"
      data-find-root
      data-reading-region=""
      data-medium={medium}
      className="print-document"
    >
      <PrintLetterhead
        facts={artifactFactsOf({ artifact, author })}
        contents={contents}
        title={medium === 'file' ? artifact.title : null}
      />
      {lead.length > 0 ? (
        <div className="print-body print-lead">
          <Markdown text={lead} />
        </div>
      ) : null}
      {medium === 'file' && sections.length >= CONTENTS_MIN_SECTIONS ? (
        <PrintContents sections={sections} />
      ) : null}
      <div className="print-body">
        <Markdown text={rest} />
      </div>
    </article>
  );
};
