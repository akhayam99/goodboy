// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isEnglishGoal } from './isEnglishGoal';

const check = (text: string) => isEnglishGoal({ text });

describe('isEnglishGoal', () => {
  it('reads a long English goal as English', () => {
    expect(check('Fix the layout of the member pages and check that the build still passes')).toBe(
      true,
    );
  });

  it('reads a short English goal with a function word as English', () => {
    expect(check('Split the big pull request')).toBe(true);
  });

  it('reads an Italian goal as not English', () => {
    expect(check('Togliere percorso offline dalle campagne psi')).toBe(false);
    expect(check('Sistemare la tabella degli ordini di Northwind')).toBe(false);
  });

  it('reads a goal with no function word as not English, so the model decides', () => {
    expect(check('Aggiungere pagina impostazioni')).toBe(false);
  });
});
