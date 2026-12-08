import { createContext } from 'react';

type LinkParams = {
  readonly id: string | null;
};

export type AgentsCardLink = Readonly<{
  linkedId: string | null;
  link: (params: LinkParams) => void;
}>;

export const AgentsCardLinkContext = createContext<AgentsCardLink>({
  linkedId: null,
  link: () => undefined,
});
