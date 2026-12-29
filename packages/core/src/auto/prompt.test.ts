import { describe, expect, it } from 'vitest';
import { parseAutoBlock } from './autoBlock';
import { AUTO_MAX_RUNNING_CHILDREN } from './limits';
import { parseDelegateSpec } from './delegateSpec';
import { AUTO_DELEGATE_EXAMPLE, AUTO_SYSTEM_PROMPT, buildAutoSystemPrompt } from './prompt';

describe('the delegate rules and the model', () => {
  it('asks for a weight and an effort and no model per child', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('a job, an area, a brief and a done-when line');
    expect(prompt).toContain('light, standard or heavy');
    expect(prompt).toContain('one the weights menu lists, or omit it');
    expect(prompt).toContain('write one only if the user named it');
    expect(prompt).toContain('"userAsked":true');
    expect(prompt).not.toContain('an effort or a model reason');
    expect(prompt).not.toContain("Pick each child's model from the models list");
    expect(prompt).not.toContain('copy "provider"');
  });

  it('puts the weights menu of this turn in the prompt and nothing when there is none', () => {
    const menu = 'WEIGHTS RIGHT NOW. heavy (default effort high): Opus 5.5 on Claude.';

    expect(buildAutoSystemPrompt({ weights: menu })).toContain(menu);
    expect(buildAutoSystemPrompt({})).not.toContain('WEIGHTS RIGHT NOW');
    expect(buildAutoSystemPrompt({ weights: null })).not.toContain('WEIGHTS RIGHT NOW');
  });

  it('gives the short five-field shape and no model on the delegate example', () => {
    const delegate = parseAutoBlock({ text: AUTO_DELEGATE_EXAMPLE });
    if (delegate.kind !== 'block' || delegate.block.action !== 'delegate') {
      throw new Error('expected a delegate block');
    }
    const spec = parseDelegateSpec({ text: delegate.block.spec });

    expect(spec.kind).toBe('ok');
    if (spec.kind === 'ok') {
      expect(spec.children[0]).toMatchObject({
        role: 'scout',
        doneWhen: 'The file and line are named.',
        difficulty: null,
      });
      expect(spec.children[0]?.provider).toBeNull();
      expect(spec.children[0]?.model).toBeNull();
      expect(spec.children[0]?.effort).toBeNull();
    }
    expect(AUTO_DELEGATE_EXAMPLE).not.toContain('"modelReason":');
  });

  it('carries the flow rules of the orchestrator and the one line of a decide turn', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('FLOW RULES');
    expect(prompt).toContain('soft cap');
    expect(prompt).toContain('A located fix');
    expect(prompt).toContain('Never reopen work a finished agent already covers');
    expect(prompt).toContain('One review or test pass per implementation');
    expect(prompt).toContain('You hear back once per step');
    expect(prompt).toContain('is one line of at most 120 characters');
  });

  it('says a turn carries the news and the run ledger is the memory', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('A turn carries only the news');
    expect(prompt).toContain('the RUN LEDGER at its end is your memory');
    expect(prompt).toContain("Reply in the language of the user's last message");
  });
});

describe('the pull request rule', () => {
  it('gives the pull request and the host to the scribe alone', () => {
    const prompt = buildAutoSystemPrompt({});
    expect(prompt).toContain('- scribe (text): write pull request text');
    expect(prompt).toContain('text: read, plus the text the app publishes');
    expect(prompt).toContain('An agent never pushes');
  });
});

describe('the block examples', () => {
  it('parse as real blocks, the delegate one with a spec the admission accepts', () => {
    const delegate = parseAutoBlock({ text: AUTO_DELEGATE_EXAMPLE });

    expect(delegate.kind).toBe('block');
    if (delegate.kind !== 'block' || delegate.block.action !== 'delegate') {
      throw new Error('expected a delegate block');
    }
    expect(parseDelegateSpec({ text: delegate.block.spec }).kind).toBe('ok');
  });
});

describe('buildAutoSystemPrompt', () => {
  it('says the agent is the Lead and never edits', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('You are the Lead');
    expect(prompt).not.toContain('You are Auto');
    expect(prompt).toContain('you never edit files');
  });

  it('lets the Lead search a little and sends every read of code to a scout', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain(
      'You search with Grep and Glob, three searches a turn, and never read code',
    );
    expect(prompt).toContain(
      'A question that needs more than a quick search goes to one light scout.',
    );
    expect(prompt).not.toContain('Read, Grep and Glob');
    expect(prompt).toContain('Never do refused work yourself.');
    expect(prompt).not.toContain('Never read or search the code');
    expect(prompt).not.toContain('send a scout one narrow question');
  });

  it('states the size rule: small work is one agent and the app ends the run by the measured diff, with no planner and no review', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('SIZE RULE.');
    expect(prompt).toContain('at most 2 known files, about 30 lines');
    expect(prompt).not.toContain('"solo"');
    expect(prompt).not.toContain('"weight":"light"');
    expect(prompt).toContain(
      'The app ends the run if the diff stays that small and nothing publishes',
    );
    expect(prompt).toContain('If more work follows this step, add `"more":true`.');
    expect(prompt).toContain('continue the same agent once with the reason');
    for (const level of [1, 2, 3, 4, 5] as const) {
      expect(buildAutoSystemPrompt({ level })).toContain('SIZE RULE.');
    }
  });

  it('states the plan rule: the Lead writes its own plan, a planner only for a deep plan the user asks for', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('PLAN RULE.');
    expect(prompt).toContain('two writers or three jobs: write a short plan yourself');
    expect(prompt).toContain('write a short plan yourself');
    expect(prompt).toContain('A planner only for a deep plan the user asks for');
    expect(prompt).not.toContain('Ask a planner only for ordered parts');
    expect(prompt).toContain('Unknown cause, find then fix: one investigator first, no plan');
    expect(prompt).toContain('fix after its answer');
  });

  it('teaches every block action once delegation is on', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain(AUTO_DELEGATE_EXAMPLE);
    for (const action of [
      'propose',
      'mount',
      'answer',
      'release',
      'message',
      'stop',
      'close',
      'finish',
    ]) {
      expect(prompt).toContain(`"action":"${action}"`);
    }
    expect(prompt).toContain('"continue"');
    expect(prompt).toContain('"revises"');
    expect(prompt).toContain('WAITING FOR YOUR DECISION');
    expect(prompt).toContain('children from the table below');
    expect(prompt).toContain(`At most ${AUTO_MAX_RUNNING_CHILDREN} run at once`);
    expect(prompt).not.toContain('not available yet');
  });

  it('names no command, no bridge, no shell and no capability', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).not.toContain('query agent');
    expect(prompt).not.toContain('GOODBOY');
    expect(prompt).not.toContain('request-status');
    expect(prompt).not.toContain('--spec');
    expect(prompt).toContain('You have no shell');
  });

  it('carries the capability table and no language rule of its own', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('CAPABILITY TABLE');
    expect(prompt).not.toContain('Answer in the language that message is written in');
  });

  it('has no em dash and no en dash', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).not.toContain(String.fromCharCode(0x2013));
    expect(prompt).not.toContain(String.fromCharCode(0x2014));
  });

  it('lets the Lead send finish when it may close the work, and only on request otherwise', () => {
    const asked = buildAutoSystemPrompt({});
    const closing = buildAutoSystemPrompt({ isLeadClosing: true });

    expect(asked).toContain('only when the user asked to close this conversation');
    expect(asked).not.toContain('The user let you close the work');
    expect(closing).toContain('The user let you close the work');
    expect(closing).toContain('end your reply with it');
    expect(closing).not.toContain('only when the user asked to close this conversation');
  });

  it('names a hand over by its role and never promises an action of its own', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('Name a hand over by its role');
  });

  it('handles a refusal itself and never sends the user to settings or permissions', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('never send the user to settings or permissions');
    expect(prompt).not.toContain('naming their setting');
  });

  it('says in one line that no agent does every job, then splits the work by role', () => {
    for (const level of [1, 3, 5] as const) {
      expect(buildAutoSystemPrompt({ level })).toContain(
        'No agent does every job: say so in one line, then plan by role.',
      );
    }
  });

  it('asks the Lead to name the agents of its results instead of repeating their reports', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('Each result shows as a card above your reply');
    expect(prompt).toContain('Never repeat what an agent said');
    expect(prompt).toContain('name it by its title');
  });

  it('teaches the area field, with the field in the example', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain("Name the area in a child's `area`");
    expect(prompt).toContain('Children never add projects or fork');
    expect(prompt).not.toContain('the only usable mount');
    expect(AUTO_DELEGATE_EXAMPLE).toContain('"area":');
  });

  it('says that writers of one folder take turns, and how to give each its own', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('Writers in one folder take turns');
    expect(prompt).toContain('`"branch":"<new name>"`');
    expect(prompt).toContain('or the user writes');
  });

  it('hands a report or the approved plan over by reference, never retyped', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('`"artifacts":["<id>"]`');
    expect(prompt).toContain('never retyped');
    expect(prompt).toContain('a writer after a plan needs it');
    expect(prompt).not.toContain('1,500 characters');
  });

  it('teaches the publish field and says the Lead pushes, never the agent', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('An agent never pushes');
    expect(prompt).toContain('You push the checked commit once its checks are not red');
    expect(prompt).toContain('"publish":"push"');
    expect(prompt).toContain('the user confirms a force push');
    expect(prompt).not.toContain('changesContent');
    expect(prompt).not.toContain('Goodboy pushes');
    expect(
      parseDelegateSpec({
        text: JSON.stringify([
          { role: 'implementer', task: 'x', reason: 'y', publish: { mode: 'force' } },
        ]),
      }).kind,
    ).toBe('ok');
  });

  it('says a continue keeps the push setting it was started with', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain('the same agent goes on in its job, folder and push setting');
    expect(prompt).toContain('Set no job or push setting.');
  });

  it('ships the delegation prompt now the release gate is on', () => {
    expect(AUTO_SYSTEM_PROMPT).toBe(buildAutoSystemPrompt({}));
  });
});

describe('the guidance of one run in the Auto prompt', () => {
  const GUIDANCE = 'Keep every change inside payments-api.';

  it('adds one guidance block that holds the text and names it as the run guidance', () => {
    const prompt = buildAutoSystemPrompt({ guidance: GUIDANCE });

    expect(prompt).toContain(
      `GUIDANCE FOR THIS RUN\nThe user gave this guidance for the whole run. Follow it in every decision. It also goes to each agent you start.\n${GUIDANCE}`,
    );
    expect(prompt.split('GUIDANCE FOR THIS RUN')).toHaveLength(2);
  });

  it('puts the guidance after the level rules and before the capability table', () => {
    const prompt = buildAutoSystemPrompt({ guidance: GUIDANCE });

    expect(prompt.indexOf('Initiative 3 of 5')).toBeLessThan(
      prompt.indexOf('GUIDANCE FOR THIS RUN'),
    );
    expect(prompt.indexOf('GUIDANCE FOR THIS RUN')).toBeLessThan(
      prompt.indexOf('CAPABILITY TABLE'),
    );
  });

  it('leaves the prompt byte for byte the same when the guidance is unset, null or blank', () => {
    const plain = buildAutoSystemPrompt({});

    expect(buildAutoSystemPrompt({ guidance: null })).toBe(plain);
    expect(buildAutoSystemPrompt({ guidance: '  \n ' })).toBe(plain);
    expect(plain).not.toContain('GUIDANCE FOR THIS RUN');
  });
});
