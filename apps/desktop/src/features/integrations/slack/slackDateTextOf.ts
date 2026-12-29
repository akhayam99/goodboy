import { formatClock } from '../../../shared/utils/time/formatClock';
import { formatDate } from '../../../shared/utils/time/formatDate';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { formatIntl } from '../../../shared/utils/time/formatIntl';

type Params = {
  readonly seconds: string;
  readonly format: string;
};

type TokenParams = {
  readonly token: string;
  readonly at: number;
};

const TOKEN_PATTERN = /\{([a-z_]{1,20})\}/g;
const SECONDS_PATTERN = /^\d{1,12}$/;

const dateTokenTextOf = ({ token, at }: TokenParams): string | null => {
  if (token.startsWith('date')) {
    return formatDate({ at });
  }
  if (token === 'time') {
    return formatClock({ at });
  }
  if (token === 'time_secs') {
    return formatIntl({
      at,
      options: { hour: '2-digit', minute: '2-digit', second: '2-digit' },
    });
  }
  return token === 'ago' ? formatDateTime({ at }) : null;
};

export const slackDateTextOf = ({ seconds, format }: Params): string | null => {
  if (!SECONDS_PATTERN.test(seconds)) {
    return null;
  }
  const at = Number(seconds) * 1000;
  if (formatDate({ at }) === '') {
    return null;
  }
  return format.replace(
    TOKEN_PATTERN,
    (whole: string, token: string) => dateTokenTextOf({ token, at }) ?? whole,
  );
};
