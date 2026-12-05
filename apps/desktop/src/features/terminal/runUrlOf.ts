import type { MonitorListener } from '@goodboy/core/monitoring';

type Params = {
  readonly listener: MonitorListener;
  readonly printed: ReadonlyArray<string>;
};

type HostParams = {
  readonly address: string;
};

type PortParams = {
  readonly url: string;
};

const WILDCARDS = new Set(['*', '0.0.0.0', '::', '']);
const LOOPBACK_V4 = /^127(?:\.\d{1,3}){3}$/;

const hostOfListener = ({ address }: HostParams): string | null => {
  if (WILDCARDS.has(address)) {
    return 'localhost';
  }
  if (address === '::1') {
    return '[::1]';
  }
  if (address === 'localhost' || LOOPBACK_V4.test(address)) {
    return address;
  }
  return null;
};

const portOfUrl = ({ url }: PortParams): number | null => {
  try {
    const port = Number(new URL(url).port);
    return Number.isInteger(port) && port > 0 ? port : null;
  } catch {
    return null;
  }
};

export const runUrlOf = ({ listener, printed }: Params): string | null => {
  const line = printed.find((url) => portOfUrl({ url }) === listener.port);
  const host = hostOfListener({ address: listener.address });
  if (host === null) {
    return line ?? null;
  }
  if (line === undefined) {
    return `http://${host}:${listener.port}`;
  }
  const parsed = new URL(line);
  return `${parsed.protocol}//${host}:${listener.port}${parsed.pathname}${parsed.search}`;
};
