import type { ReactNode } from 'react';
import { PageHeader } from '@goodboy/ui';
import { PageGuideButton } from '../../../../shared/components/PageGuideButton';

type Props = {
  readonly actions?: ReactNode;
};

export const BrowserPageHeader = ({ actions }: Props) => (
  <PageHeader
    page="browser"
    title="Browser"
    rhythm="section"
    actions={
      <>
        {actions}
        <PageGuideButton place="browser" />
      </>
    }
  />
);
