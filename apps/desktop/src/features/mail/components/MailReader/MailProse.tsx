import { cn } from '@goodboy/ui';
import { mailProseOf } from '../../view/mailProseOf';
import { MailProseLink } from './MailProseLink';

type Props = {
  readonly text: string;
  readonly isLinkOff: boolean;
};

export const MailProse = ({ text, isLinkOff }: Props) => (
  <div
    data-mail-text=""
    className={cn(
      'flex min-w-0 flex-col gap-tight break-words text-prose',
      isLinkOff ? 'text-muted-foreground' : 'text-foreground',
    )}
  >
    {mailProseOf({ text }).map((parts, paragraph) => (
      <div key={paragraph} className="whitespace-pre-wrap">
        {parts.map((part, index) =>
          part.url === null || part.host === null || isLinkOff ? (
            <span key={index}>{part.text}</span>
          ) : (
            <MailProseLink key={index} url={part.url} host={part.host} />
          ),
        )}
      </div>
    ))}
  </div>
);
