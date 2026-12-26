import { Notice } from '@goodboy/ui';

type Props = {
  readonly title: string;
};

export const TrimmedTranscriptNotice = ({ title }: Props) => (
  <Notice
    tone="info"
    placement="transcript"
    title={title}
    body="Archived transcripts are deleted after 90 days."
  />
);
