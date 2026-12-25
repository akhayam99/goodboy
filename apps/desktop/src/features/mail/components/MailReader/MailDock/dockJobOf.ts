import type { MailWork } from '../../../rules/mailRuleTypes';

type Params = {
  readonly work: MailWork;
  readonly name: string;
  readonly freeLabel: string | null;
};

type JobParams = {
  readonly line: string;
  readonly verb: string;
  readonly isReaderNeeded?: boolean;
  readonly isSessionOffered?: boolean;
};

export type DockJob = {
  readonly line: string;
  readonly verb: string;
  readonly isReaderNeeded: boolean;
  readonly isSessionOffered: boolean;
};

export const dockJobOf = ({ work, name, freeLabel }: Params): DockJob | null => {
  const job = ({ line, verb, isReaderNeeded = false, isSessionOffered = true }: JobParams) => ({
    line,
    verb,
    isReaderNeeded,
    isSessionOffered,
  });
  switch (work) {
    case 'reply':
      return job({
        line: `${name} waits for a reply`,
        verb: 'Draft a reply',
        isReaderNeeded: true,
      });
    case 'time':
      return job({
        line: freeLabel ?? `${name} asks for a time`,
        verb: 'Check my calendar',
        isReaderNeeded: true,
      });
    case 'review':
      return job({ line: 'The reviewer reads GitHub and your code', verb: 'Review' });
    case 'cause':
      return job({
        line: 'An agent reads the checks and the code',
        verb: 'Find the cause',
        isSessionOffered: false,
      });
    case 'fix':
      return job({
        line: 'An agent can work on the fix',
        verb: 'Start a session',
        isSessionOffered: false,
      });
    case 'list':
      return job({ line: 'With a reminder two days before', verb: 'Add to Your list' });
    case 'calendar':
      return job({
        line: 'It is about your calendar',
        verb: 'Open calendar',
        isSessionOffered: false,
      });
    case 'openSession':
      return job({
        line: 'A session already works on it',
        verb: 'Open session',
        isSessionOffered: false,
      });
    case 'openItem':
      return job({ line: 'It asks you to look at the thread', verb: 'Open the thread' });
    case 'check':
    case 'openMail':
    case 'none':
      return null;
    default: {
      const unknown: never = work;
      return unknown;
    }
  }
};
