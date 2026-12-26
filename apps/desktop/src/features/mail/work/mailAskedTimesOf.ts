type Params = { readonly words: string };

type ClockParams = {
  readonly hour: string;
  readonly minute: string | undefined;
  readonly meridiem: string | undefined;
};

export type MailAskedTime = {
  readonly minutes: number;
  readonly endMinutes: number | null;
};

export type MailAskedTimes = {
  readonly times: ReadonlyArray<MailAskedTime>;
  readonly isUnsure: boolean;
};

const TIME =
  /(?<![\p{L}\p{N}:.,/€$£-])((?:at|alle|ore|dalle|from)\s{1,3})?(\d{1,2})(?:([:.])([0-5]\d))?(?:\s?([ap]\.?m\.?)(?!\p{L}))?(?:\s{0,2}(?:-|\u2013|to|alle|fino alle)\s{0,2}(\d{1,2})(?:[:.]([0-5]\d))?(?:\s?([ap]\.?m\.?)(?!\p{L}))?)?(?![\p{N}%€$£/]|[.,:]\p{N})/giu;
const ZONE = /(?<!\p{L})(?:UTC|GMT|CET|CEST|BST|PST|PDT|EST|EDT|PT|ET)(?!\p{L})/u;
const UNSURE_BELOW = 8;

const minutesOf = ({ hour, minute, meridiem }: ClockParams): number | null => {
  const said = Number(hour);
  const rest = Number(minute ?? '0');
  if (meridiem === undefined) {
    return said > 23 || said < UNSURE_BELOW ? null : said * 60 + rest;
  }
  if (said < 1 || said > 12) {
    return null;
  }
  return ((said % 12) + (meridiem.toLowerCase().startsWith('p') ? 12 : 0)) * 60 + rest;
};

export const mailAskedTimesOf = ({ words }: Params): MailAskedTimes => {
  const found = [...words.matchAll(TIME)].flatMap((match) => {
    const [, lead, hour = '', mark, minute, meridiem, endHour, endMinute, endMeridiem] = match;
    const isSaid = lead !== undefined || meridiem !== undefined || mark === ':';
    if (!isSaid) {
      return [];
    }
    const minutes = minutesOf({ hour, minute, meridiem: meridiem ?? endMeridiem });
    const endMinutes =
      endHour === undefined
        ? null
        : minutesOf({ hour: endHour, minute: endMinute, meridiem: endMeridiem });
    return [{ minutes, endMinutes }];
  });
  const times = found.flatMap(({ minutes, endMinutes }) =>
    minutes === null ? [] : [{ minutes, endMinutes }],
  );
  const unique = new Map(times.map((time) => [`${time.minutes}-${time.endMinutes}`, time]));
  return {
    times: [...unique.values()],
    isUnsure: ZONE.test(words) || found.some(({ minutes }) => minutes === null),
  };
};
