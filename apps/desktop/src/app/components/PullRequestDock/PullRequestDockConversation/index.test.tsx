// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PullRequestDockConversation } from '.';

afterEach(() => {
  cleanup();
});

describe('PullRequestDockConversation', () => {
  it('sends the reader to the full page when the dock does not read this host', () => {
    render(<PullRequestDockConversation comments={[]} isHostRead={false} />);

    screen.getByText('Open the full page to read the conversation.');
    expect(screen.queryByText('No comments yet.')).toBeNull();
  });

  it('says there are no comments only on a host it reads', () => {
    render(<PullRequestDockConversation comments={[]} isHostRead />);

    screen.getByText('No comments yet.');
  });
});
