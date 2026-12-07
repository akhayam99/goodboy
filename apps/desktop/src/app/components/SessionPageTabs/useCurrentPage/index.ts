import type { Session } from '@goodboy/types';
import { useSessionPageLens } from '../../../../features/session/hooks/useSessionPageLens';
import type { Page } from '../../../../features/session/pageRegistry';
import { useCardPages } from '../../../../features/workspace/hooks/useCardPages';
import { currentSignOf } from '../currentSign';

type Params = {
  readonly session: Session;
};

type Current = ReturnType<typeof useCardPages> & {
  readonly page: Page | null;
};

export const useCurrentPage = ({ session }: Params): Current => {
  const cardPages = useCardPages({ session });
  const lens = useSessionPageLens({ session });
  const current = currentSignOf({ activeLens: lens, pages: cardPages.pages, hasStudioOver: false });
  return { ...cardPages, page: cardPages.pages.find((page) => page.id === current) ?? null };
};
