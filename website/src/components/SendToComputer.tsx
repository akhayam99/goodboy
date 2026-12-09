import './SendToComputer.css';
import { useState } from 'react';
import { SEND_TO_COMPUTER_URL } from '../lib/SEND_TO_COMPUTER_URL';
import { sendLink } from '../lib/sendLink';
import type { SendResult } from '../lib/sendLink';
import { trackAttributes } from '../lib/trackAttributes';

type Status = Exclude<SendResult, 'cancelled'> | 'idle';

const STATUS_TEXT = {
  idle: 'Share the link and open it on your Mac or Linux machine.',
  shared: 'Link shared. Open it on your computer.',
  copied: 'Link copied. Open it on your computer.',
  failed: `Copy this link by hand: ${SEND_TO_COMPUTER_URL}`,
} as const satisfies Record<Status, string>;

type Props = {
  readonly location: 'hero' | 'install';
};

export const SendToComputer = ({ location }: Props) => {
  const [status, setStatus] = useState<Status>('idle');

  const handleSend = () => {
    const share =
      typeof navigator.share === 'function' ? navigator.share.bind(navigator) : undefined;
    const writeText =
      navigator.clipboard === undefined
        ? undefined
        : navigator.clipboard.writeText.bind(navigator.clipboard);
    void sendLink({ title: document.title, url: SEND_TO_COMPUTER_URL, share, writeText }).then(
      (result) => {
        if (result === 'cancelled') {
          return;
        }
        setStatus(result);
      },
    );
  };

  return (
    <div className="sendToComputer">
      <button
        type="button"
        className="btn sendButton"
        onClick={handleSend}
        {...trackAttributes({ event: 'send_to_computer', params: { cta_location: location } })}
      >
        Send to your computer
      </button>
      <p className="sendStatus" aria-live="polite">
        {STATUS_TEXT[status]}
      </p>
    </div>
  );
};
