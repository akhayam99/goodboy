type Params = {
  readonly message: string;
};

const LABELED_STATUS =
  /(?:\b(?:http[ _]?)?status(?:[ _]?code)?|\bhttps?(?:\/\d(?:\.\d)?)?|error(?: code)?|\bcode|\breturned(?: an?)?|\brejected|\bfailed(?: with)?|\bresponded with(?: an?)?)["']?(?:\s?[:=(]\s?|\s)["']?(\d{3})\b(?!\.\w)/gi;

const LEADING_STATUS = /^(\d{3})(?=:?\s["{A-Z]|\s(?:invalid|status code)\b|$)/gm;

export const httpStatusesOf = ({ message }: Params): ReadonlySet<number> =>
  new Set(
    [LABELED_STATUS, LEADING_STATUS].flatMap((pattern) =>
      [...message.matchAll(pattern)].map((match) => Number(match[1])),
    ),
  );
