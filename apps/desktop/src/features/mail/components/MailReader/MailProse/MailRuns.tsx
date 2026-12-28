import { mailLinkSightOf } from '../../../view/mailLinkSightOf';
import type { MailLinkSender, MailRun } from '../../../view/mailProseTypes';
import { MailProseLink } from './MailProseLink';

type Props = {
  readonly runs: ReadonlyArray<MailRun>;
  readonly sender: MailLinkSender;
  readonly isLinkOff: boolean;
};

export const MailRuns = ({ runs, sender, isLinkOff }: Props) =>
  runs.map(({ text, link, isLinkEnd }, index) => {
    const sight = link === null ? null : mailLinkSightOf({ link, sender });
    if (link === null || sight === null) {
      return <span key={index}>{text}</span>;
    }
    if (isLinkOff) {
      return (
        <span key={index}>
          {text}
          {link.words === null || !isLinkEnd ? null : (
            <span className="text-meta text-faint-foreground">{` ${sight.host}`}</span>
          )}
        </span>
      );
    }
    return (
      <MailProseLink
        key={index}
        text={text}
        address={link.address}
        sight={sight}
        hasNote={isLinkEnd}
      />
    );
  });
