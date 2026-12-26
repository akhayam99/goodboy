import { Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { SquareArrowOutUpRight } from '@goodboy/ui/icons';
import { useState } from 'react';
import { requestOpenLink } from '../../../../shared/lib/requestOpenLink';

type Props = {
  readonly url: string;
  readonly host: string;
};

export const MailProseLink = ({ url, host }: Props) => {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button variant="fact" size="xs" isFlush onClick={() => setIsAsking(true)}>
        {url}
      </Button>
      <span className="text-meta text-faint-foreground">{` ${host}`}</span>
      {isAsking ? (
        <InlineConfirm
          role="alert"
          icon={<SquareArrowOutUpRight size={ICON_SIZE.control} aria-hidden />}
          title={`Open ${host}?`}
          description="The link comes from a mail."
          confirmLabel="Open link"
          onConfirm={() => {
            requestOpenLink({ url });
            setIsAsking(false);
          }}
          onCancel={() => setIsAsking(false)}
        />
      ) : null}
    </>
  );
};
