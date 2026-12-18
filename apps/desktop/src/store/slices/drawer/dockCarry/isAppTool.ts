import type { DrawerContent } from '../state';

type Params = {
  readonly content: DrawerContent;
};

export const isAppTool = ({ content }: Params): boolean => content.kind === 'assistant';
