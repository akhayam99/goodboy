import { mailBlockGroupsOf } from '../../../view/mailBlockGroupsOf';
import { mailLinkEndsOf } from '../../../view/mailLinkEndsOf';
import type { MailBlock, MailLinkSender } from '../../../view/mailProseTypes';
import { MailRuns } from './MailRuns';

type Props = {
  readonly blocks: ReadonlyArray<MailBlock>;
  readonly sender: MailLinkSender;
  readonly isLinkOff: boolean;
};

export const MailBlocks = ({ blocks, sender, isLinkOff }: Props) => {
  const ends = mailLinkEndsOf({ blocks });
  return mailBlockGroupsOf({ blocks }).map((group, index) => {
    const [first] = group;
    if (first === undefined) {
      return null;
    }
    if (first.kind === 'item') {
      return (
        <ul key={index} className="flex min-w-0 flex-col gap-tight">
          {group.map((item, position) => (
            <li key={position} dir="auto" className="flex min-w-0 gap-tight">
              <span className="min-w-4 shrink-0 text-muted-foreground">{item.mark}</span>
              <div className="min-w-0 flex-1 whitespace-pre-wrap">
                <MailRuns runs={item.runs} ends={ends} sender={sender} isLinkOff={isLinkOff} />
              </div>
            </li>
          ))}
        </ul>
      );
    }
    const runs = <MailRuns runs={first.runs} ends={ends} sender={sender} isLinkOff={isLinkOff} />;
    return first.kind === 'title' ? (
      <h3 key={index} dir="auto" className="min-w-0 text-heading">
        {runs}
      </h3>
    ) : (
      <div key={index} dir="auto" className="min-w-0 whitespace-pre-wrap">
        {runs}
      </div>
    );
  });
};
