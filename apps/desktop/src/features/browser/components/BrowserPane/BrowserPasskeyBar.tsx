import type { ReactNode } from 'react';
import { KeyRound } from '@goodboy/ui/icons';
import { Notice, ScrollFade } from '@goodboy/ui';

type Props = {
  readonly title: string;
  readonly actions: ReactNode;
};

export const BrowserPasskeyBar = ({ title, actions }: Props) => (
  <div className="shrink-0 px-2">
    <div className="@container/passkey">
      <ScrollFade
        fadeFrom="subtle"
        className="h-34 rounded-md bg-subtle @md/passkey:h-22"
        isPageScroller={false}
      >
        <div data-passkey-bar="" className="flex min-h-full flex-col justify-center">
          <Notice
            tone="info"
            placement="banner"
            role="status"
            icon={KeyRound}
            title={title}
            actions={actions}
          />
        </div>
      </ScrollFade>
    </div>
  </div>
);
