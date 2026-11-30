import { beforeAll, describe, expect, it } from 'vitest';

(globalThis as Record<string, unknown>).HTMLElement = class {};

type Helpers = typeof import('../src/editor-helpers');
let helpers: Helpers;

beforeAll(async () => {
  helpers = await import('../src/editor-helpers');
});

describe('item list helpers', () => {
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('updateItem replaces one item immutably', () => {
    const next = helpers.updateItem(items, 1, { id: 'x' });
    expect(next.map((i) => i.id)).toEqual(['a', 'x', 'c']);
    expect(items[1].id).toBe('b');
  });

  it('moveItem swaps neighbours', () => {
    expect(helpers.moveItem(items, 0, 1).map((i) => i.id)).toEqual(['b', 'a', 'c']);
    expect(helpers.moveItem(items, 2, -1).map((i) => i.id)).toEqual(['a', 'c', 'b']);
  });

  it('moveItem keeps order at the bounds', () => {
    expect(helpers.moveItem(items, 0, -1).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(helpers.moveItem(items, 2, 1).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('removeItem drops by index', () => {
    expect(helpers.removeItem(items, 1).map((i) => i.id)).toEqual(['a', 'c']);
  });
});
