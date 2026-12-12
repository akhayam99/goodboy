import { Button } from '@goodboy/ui';

import type { GuideLink, GuideTarget } from '../../../guide/guideTarget';

type Props = {
  readonly links: ReadonlyArray<GuideLink>;
  readonly onOpen: (target: GuideTarget) => void;
};

export const ChapterLinks = ({ links, onOpen }: Props) => {
  if (links.length === 0) {
    return null;
  }
  return (
    <div data-chapter-links="" className="flex flex-wrap items-center gap-tight">
      {links.map((link) => (
        <Button key={link.label} variant="ghost" size="sm" onClick={() => onOpen(link.target)}>
          {link.label}
        </Button>
      ))}
    </div>
  );
};
