const DIRECTION_MARKS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

type Params = {
  readonly text: string;
};

export const withoutDirectionMarks = ({ text }: Params): string =>
  text.replace(DIRECTION_MARKS, '');
