import type { MailText } from '@goodboy/types';
import { Disclosure, cn } from '@goodboy/ui';
import { useMemo, useState } from 'react';
import { mailBlocksOf } from '../../../view/mailBlocksOf';
import { mailEndIndexOf } from '../../../view/mailEndIndexOf';
import type { MailLinkSender } from '../../../view/mailProseTypes';
import { MailBlocks } from './MailBlocks';

type Props = {
  readonly read: MailText;
  readonly sender: MailLinkSender;
  readonly isAutomatic: boolean;
  readonly isLinkOff: boolean;
};

export const MailProse = ({ read, sender, isAutomatic, isLinkOff }: Props) => {
  const { text, spans, isTextCut } = read;
  const [isEndOpen, setIsEndOpen] = useState(false);
  const { body, end } = useMemo(() => {
    const blocks = mailBlocksOf({ text, spans, isCut: isTextCut });
    const index = isTextCut ? null : mailEndIndexOf({ blocks, isAutomatic });
    return { body: blocks.slice(0, index ?? blocks.length), end: blocks.slice(index ?? Infinity) };
  }, [text, spans, isTextCut, isAutomatic]);
  return (
    <div
      data-mail-text=""
      className={cn(
        'flex min-w-0 flex-col gap-default wrap-anywhere text-prose',
        isLinkOff ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      <MailBlocks blocks={body} sender={sender} isLinkOff={isLinkOff} />
      {end.length === 0 ? null : (
        <Disclosure
          label={<span className="text-muted-foreground">Footer</span>}
          isOpen={isEndOpen}
          onToggle={() => setIsEndOpen((isOpen) => !isOpen)}
        >
          <div className="flex min-w-0 flex-col gap-tight pt-tight text-muted-foreground">
            <MailBlocks blocks={end} sender={sender} isLinkOff={isLinkOff} />
          </div>
        </Disclosure>
      )}
    </div>
  );
};
