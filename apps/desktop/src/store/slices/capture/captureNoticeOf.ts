type Params = {
  readonly title: string;
  readonly text: string;
};

type Notice = Readonly<{
  title: string;
  message: string;
}>;

const MAX_LENGTH = 120;

export const captureNoticeOf = ({ title, text }: Params): Notice => {
  const letters = [...text];
  return {
    title,
    message:
      letters.length <= MAX_LENGTH ? text : `${letters.slice(0, MAX_LENGTH).join('').trimEnd()}...`,
  };
};
