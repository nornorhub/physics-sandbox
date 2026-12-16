import { expect, test } from 'vitest';

// The engine must work without a browser (design §1). Tests run in plain Node.js, which
// has no `document`, so this fails if loading the engine ever starts to need a web page.
test('the engine loads without a browser', async () => {
  expect(typeof document).toBe('undefined');

  await expect(import('../../src/engine/index.js')).resolves.toBeDefined();
});
