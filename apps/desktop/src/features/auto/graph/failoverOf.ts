type Params = {
  readonly line: string;
};

export type Failover = Readonly<{
  from: string | null;
  to: string | null;
  reason: string | null;
}>;

const FROM = ' from ';
const TO = ' to ';
const REASON = ': ';

export const failoverOf = ({ line }: Params): Failover => {
  const fromAt = line.indexOf(FROM);
  if (fromAt < 0) {
    return { from: null, to: null, reason: line };
  }
  const afterFrom = line.slice(fromAt + FROM.length);
  const toAt = afterFrom.indexOf(TO);
  if (toAt < 0) {
    return { from: null, to: null, reason: line };
  }
  const afterTo = afterFrom.slice(toAt + TO.length);
  const reasonAt = afterTo.indexOf(REASON);
  return {
    from: afterFrom.slice(0, toAt).trim(),
    to: (reasonAt < 0 ? afterTo : afterTo.slice(0, reasonAt)).trim(),
    reason: reasonAt < 0 ? null : afterTo.slice(reasonAt + REASON.length).trim(),
  };
};
