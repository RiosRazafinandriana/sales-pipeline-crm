import { qualificationFromScore } from './lead-qualification';

describe('qualificationFromScore', () => {
  it.each([
    [0, 'froid'],
    [30, 'froid'],
    [31, 'tiede'],
    [60, 'tiede'],
    [61, 'chaud'],
    [100, 'chaud'],
  ] as const)('qualifie le score %i comme %s', (score, expected) => {
    expect(qualificationFromScore(score)).toBe(expected);
  });
});
