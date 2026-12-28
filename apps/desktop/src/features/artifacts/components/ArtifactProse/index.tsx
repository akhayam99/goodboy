import { Markdown } from '@goodboy/ui';
import './artifactProse.css';

type Props = {
  readonly text: string;
  readonly measure?: 'reading' | 'full';
};

export const ArtifactProse = ({ text, measure = 'reading' }: Props) => (
  <div
    data-testid="artifact-prose"
    data-find-root
    data-measure={measure}
    className="artifact-prose min-w-0"
  >
    <Markdown text={text} />
  </div>
);
