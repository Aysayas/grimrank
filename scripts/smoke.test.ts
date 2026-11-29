import { expect, test } from 'vitest';
import { smoke } from './smoke';

test('smoke returns ok', () => {
  expect(smoke()).toBe('ok');
});
