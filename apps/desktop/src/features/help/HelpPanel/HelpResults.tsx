import { EmptyLine } from '@goodboy/ui';
import { helpChaptersMatching } from '../helpChaptersMatching';
import { HelpChapterRow } from './HelpChapterRow';
import { HelpSection } from './HelpSection';

type Props = {
  readonly query: string;
};

export const HelpResults = ({ query }: Props) => {
  const hits = helpChaptersMatching({ query });
  if (hits.length === 0) {
    return <EmptyLine>No chapter matches.</EmptyLine>;
  }
  return (
    <HelpSection title="Chapters">
      {hits.map((hit) => (
        <HelpChapterRow key={hit.id} id={hit.id} title={hit.title} />
      ))}
    </HelpSection>
  );
};
