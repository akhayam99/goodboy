import { describe, expect, it } from 'vitest';
import { lastLinesOf } from './lastLinesOf';
import { printedUrlsOf } from './printedUrlsOf';
import { runUrlOf } from './runUrlOf';

const listenerOf = ({ address, port }: { readonly address: string; readonly port: number }) => ({
  address,
  port,
  protocol: 'tcp' as const,
  pid: 4100,
});

describe('the page of a run', () => {
  it('builds the url from the listener address', () => {
    expect(
      runUrlOf({ listener: listenerOf({ address: '127.0.0.1', port: 5173 }), printed: [] }),
    ).toBe('http://127.0.0.1:5173');
    expect(runUrlOf({ listener: listenerOf({ address: '::1', port: 5173 }), printed: [] })).toBe(
      'http://[::1]:5173',
    );
    expect(runUrlOf({ listener: listenerOf({ address: '*', port: 3000 }), printed: [] })).toBe(
      'http://localhost:3000',
    );
  });

  it('takes the scheme and path base the server printed for that port', () => {
    const printed = printedUrlsOf({
      text: '\u001b[32m  Local:\u001b[0m https://localhost:5173/app/  Other: http://localhost:3000/',
    });

    expect(printed).toEqual(['https://localhost:5173/app/', 'http://localhost:3000/']);
    expect(runUrlOf({ listener: listenerOf({ address: '127.0.0.1', port: 5173 }), printed })).toBe(
      'https://127.0.0.1:5173/app/',
    );
  });

  it('falls back to the printed line when the listener address is not a local one', () => {
    const printed = ['http://localhost:8080/'];

    expect(
      runUrlOf({ listener: listenerOf({ address: '192.168.1.20', port: 8080 }), printed }),
    ).toBe('http://localhost:8080/');
    expect(
      runUrlOf({ listener: listenerOf({ address: '192.168.1.20', port: 9000 }), printed }),
    ).toBeNull();
  });

  it('keeps the last lines of the output without colour codes', () => {
    expect(lastLinesOf({ text: 'one\r\n\u001b[31mtwo\u001b[0m\n\nthree\n', count: 2 })).toEqual([
      'two',
      'three',
    ]);
  });

  it('strips a link escape that ends in ESC backslash, so the printed url stays clean', () => {
    const text =
      'Local: \u001b]8;;http://localhost:5173/\u001b\\http://localhost:5173/\u001b]8;;\u001b\\\n';

    expect(printedUrlsOf({ text })).toEqual(['http://localhost:5173/']);
  });

  it('reads output full of unterminated escapes in linear time', () => {
    const text = `${'\u001b]'.repeat(200_000)}http://localhost:3000/`;
    const startedAt = performance.now();

    expect(printedUrlsOf({ text })).toEqual(['http://localhost:3000/']);
    expect(performance.now() - startedAt).toBeLessThan(1000);
  });
});
