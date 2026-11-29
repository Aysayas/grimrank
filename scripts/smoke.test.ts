import { expect, test } from 'vitest';
import { smoke, smokeTwo } from './smoke';

test('smoke returns ok', () => {
  expect(smoke()).toBe('ok');
});

test('smokeTwo returns two', () => {
  expect(smokeTwo()).toBe('two');
});
