import { expect, test } from 'vitest';
import { smoke, smokeThree, smokeTwo } from './smoke';

test('smoke returns ok', () => {
  expect(smoke()).toBe('ok');
});

test('smokeTwo returns two', () => {
  expect(smokeTwo()).toBe('two');
});

test('smokeThree returns three', () => {
  expect(smokeThree()).toBe('three');
});
