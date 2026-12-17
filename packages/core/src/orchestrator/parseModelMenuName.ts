import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';

type Params = {
  readonly text: string;
};

export type ParsedModelMenuName = Readonly<{
  provider: ProviderId | null;
  name: string;
}>;

export const parseModelMenuName = ({ text }: Params): ParsedModelMenuName => {
  const trimmed = text.trim();
  const slash = trimmed.indexOf('/');
  if (slash > 0) {
    const head = trimmed.slice(0, slash).toLowerCase();
    const provider = PROVIDER_IDS.find((id) => id === head);
    if (provider !== undefined) {
      return { provider, name: trimmed.slice(slash + 1).trim() };
    }
  }
  return { provider: null, name: trimmed };
};
