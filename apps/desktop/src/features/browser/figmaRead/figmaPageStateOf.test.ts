// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { figmaPageStateOf } from './figmaPageStateOf';

const page = ({ url, title, text }: { url: string; title: string; text: string }) => ({
  url,
  title,
  text,
  isCut: false,
});

describe('figmaPageStateOf', () => {
  it('sees the sign-in page of figma.com as login', () => {
    expect(
      figmaPageStateOf({
        page: page({
          url: 'https://www.figma.com/login?redirect_url=%2Fdesign%2FAcmeFileKey123',
          title: 'Log in to Figma',
          text: 'Log in to Figma',
        }),
      }),
    ).toBe('login');
  });

  it('sees a file the account cannot open as no_access', () => {
    expect(
      figmaPageStateOf({
        page: page({
          url: 'https://www.figma.com/design/AcmeFileKey123/Harborline',
          title: 'Harborline',
          text: "You don't have access to this file. Request access",
        }),
      }),
    ).toBe('no_access');
  });

  it('keeps waiting while the title is the bare product name or the text is empty', () => {
    const url = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
    expect(figmaPageStateOf({ page: page({ url, title: 'Figma', text: 'Loading' }) })).toBe(
      'loading',
    );
    expect(figmaPageStateOf({ page: page({ url, title: 'Harborline', text: '  ' }) })).toBe(
      'loading',
    );
    expect(figmaPageStateOf({ page: page({ url: 'about:blank', title: '', text: '' }) })).toBe(
      'loading',
    );
  });

  it('calls a titled file page with text ready', () => {
    expect(
      figmaPageStateOf({
        page: page({
          url: 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34',
          title: 'Harborline - Figma',
          text: 'Checkout\nPay now',
        }),
      }),
    ).toBe('ready');
  });
});
