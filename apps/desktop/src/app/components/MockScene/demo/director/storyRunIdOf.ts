import { brandId, type ProviderRunId } from '@goodboy/types';

type Params = {
  readonly label: string;
};

export const storyRunIdOf = ({ label }: Params): ProviderRunId =>
  brandId<ProviderRunId>({ value: `demo-story-${label}-${crypto.randomUUID()}` });
