type Work = () => unknown;

type Params = {
  readonly subject: Work;
  readonly reference: Work;
  readonly samples?: number;
};

type Ratio = Readonly<{
  ratio: number;
  detail: string;
}>;

type TimeParams = {
  readonly work: Work;
};

const SAMPLES = 25;

const timeOf = async ({ work }: TimeParams): Promise<number> => {
  const startedAt = performance.now();
  await work();
  return performance.now() - startedAt;
};

export const ratioToReference = async ({
  subject,
  reference,
  samples = SAMPLES,
}: Params): Promise<Ratio> => {
  await subject();
  await reference();
  let subjectMs = Number.POSITIVE_INFINITY;
  let referenceMs = Number.POSITIVE_INFINITY;
  for (let sample = 0; sample < samples; sample += 1) {
    referenceMs = Math.min(referenceMs, await timeOf({ work: reference }));
    subjectMs = Math.min(subjectMs, await timeOf({ work: subject }));
  }
  return {
    ratio: subjectMs / referenceMs,
    detail: `${subjectMs} ms against ${referenceMs} ms`,
  };
};
