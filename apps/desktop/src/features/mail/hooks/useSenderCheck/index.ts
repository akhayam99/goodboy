import type { MailDomainAge, MailMessage } from '@goodboy/types';
import { prefersReducedMotion } from '@goodboy/ui';
import { useEffect, useRef, useState } from 'react';
import { mailCommands } from '../../mailCommands';
import { readSenderLogo } from '../../readSenderLogo';
import { senderCheckOf, type SenderCheckReport } from '../../view/senderCheckOf';
import { senderFactsOf } from '../../view/senderFactsOf';

type Params = {
  readonly message: MailMessage | null;
  readonly messages: ReadonlyArray<MailMessage>;
};

export type SenderCheck = {
  readonly isRunning: boolean;
  readonly report: SenderCheckReport | null;
  readonly shownRows: number;
  readonly run: () => Promise<void>;
  readonly close: () => void;
};

const ROW_STEP_MS = 110;

export const useSenderCheck = ({ message, messages }: Params): SenderCheck => {
  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState<SenderCheckReport | null>(null);
  const [shownRows, setShownRows] = useState(0);
  const ticket = useRef(0);

  useEffect(
    () => () => {
      ticket.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (report === null || shownRows >= report.rows.length) {
      return;
    }
    const timer = window.setTimeout(() => setShownRows((rows) => rows + 1), ROW_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [report, shownRows]);

  const run = async (): Promise<void> => {
    if (message === null || isRunning) {
      return;
    }
    ticket.current += 1;
    const current = ticket.current;
    setIsRunning(true);
    const facts = senderFactsOf({ message, messages });
    const address = message.from.address.toLowerCase();
    const [age, logo] = await Promise.all([
      mailCommands.domainAge({ domain: facts.domain }).catch((): MailDomainAge | null => null),
      message.isVerified ? readSenderLogo({ domain: facts.domain }) : null,
    ]);
    if (ticket.current !== current) {
      return;
    }
    const next = senderCheckOf({
      message,
      facts,
      logo,
      age,
      now: Date.now(),
      isWrittenTo: messages.some(
        (entry) =>
          entry.box === 'sent' &&
          [...entry.to, ...entry.cc].some((to) => to.toLowerCase() === address),
      ),
    });
    setShownRows(prefersReducedMotion() ? next.rows.length : 0);
    setReport(next);
    setIsRunning(false);
  };

  const close = (): void => {
    ticket.current += 1;
    setReport(null);
    setIsRunning(false);
  };

  return { isRunning, report, shownRows, run, close };
};
