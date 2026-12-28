import { mailLinkSightOf } from '../../../view/mailLinkSightOf';
import type { MailLinkSender, MailRun } from '../../../view/mailProseTypes';
import { MailProseLink } from './MailProseLink';

type Props = {
  readonly runs: ReadonlyArray<MailRun>;
  readonly ends: ReadonlySet<MailRun>;
  readonly sender: MailLinkSender;
  readonly isLinkOff: boolean;
};

export const MailRuns = ({ runs, ends, sender, isLinkOff }: Props) =>
  runs.map((run, index) => {
    const { text, link } = run;
    const sight = link === null ? null : mailLinkSightOf({ link, sender });
    if (link === null || sight === null) {
      return <span key={index}>{text}</span>;
    }
    const hasNote = sight.tone === 'warning' || ends.has(run);
    if (isLinkOff) {
      return (
        <span key={index}>
          {text}
          {link.words === null || !hasNote ? null : (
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
        hasNote={hasNote}
      />
    );
  });
