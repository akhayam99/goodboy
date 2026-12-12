import { SearchField } from '@goodboy/ui';

type Props = {
  readonly query: string;
  readonly onChange: (query: string) => void;
};

export const TranscriptFind = ({ query, onChange }: Props) => (
  <SearchField
    ariaLabel="Find in the transcript"
    placeholder="Find in the transcript"
    clearLabel="Clear find"
    value={query}
    onChange={onChange}
  />
);
