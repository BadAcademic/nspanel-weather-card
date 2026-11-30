import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/defaults';
import { mergeClimateConfig } from '../src/climate-defaults';

describe('mergeClimateConfig', () => {
  it('returns working defaults for empty config', () => {
    const c = mergeClimateConfig({});
    expect(c.width).toBe(480);
    expect(c.height).toBe(480);
    expect(c.locale).toBe('auto');
    expect(c.blocks.clock.enabled).toBe(true);
    expect(c.blocks.rooms.enabled).toBe(true);
    expect(c.blocks.rooms.columns).toBe(2);
    expect(c.blocks.rooms.items).toHaveLength(4);
    expect(c.blocks.rooms.items.map((r) => r.title)).toEqual(['Кабинет', 'Спальня', 'Кухня', 'Коридор']);
    expect(c.blocks.buttons.active_path).toBe('/nspanel/climate');
    expect(c.blocks.buttons.items.map((b) => b.path)).toEqual(['/nspanel/weather', '/nspanel/climate']);
  });

  it('merges nested room settings without losing defaults', () => {
    const c = mergeClimateConfig({ blocks: { rooms: { columns: 3, gap: 8 } } });
    expect(c.blocks.rooms.columns).toBe(3);
    expect(c.blocks.rooms.gap).toBe(8);
    expect(c.blocks.rooms.show_humidity).toBe(true);
    expect(c.blocks.rooms.title_size).toBe(22);
    expect(c.blocks.rooms.items).toHaveLength(4);
  });

  it('replaces room items array instead of merging', () => {
    const c = mergeClimateConfig({
      blocks: {
        rooms: {
          items: [
            { title: 'A', icon: '', temp_entity: 'sensor.a', humidity_entity: '', enabled: true },
          ],
        },
      },
    });
    expect(c.blocks.rooms.items).toHaveLength(1);
    expect(c.blocks.rooms.items[0].title).toBe('A');
  });

  it('keeps unknown keys harmless', () => {
    const c = mergeClimateConfig({ foo: 'bar' } as never);
    expect((c as unknown as Record<string, unknown>).foo).toBe('bar');
    expect(c.width).toBe(480);
  });

  it('does not mutate defaults across calls', () => {
    const a = mergeClimateConfig({ blocks: { rooms: { items: [] } } });
    const b = mergeClimateConfig({});
    expect(a.blocks.rooms.items).toHaveLength(0);
    expect(b.blocks.rooms.items).toHaveLength(4);
  });

  it('shares clock values with the weather card but not the same object', () => {
    const climate = mergeClimateConfig({});
    expect(climate.blocks.clock).toEqual(DEFAULT_CONFIG.blocks.clock);
    expect(climate.blocks.clock).not.toBe(DEFAULT_CONFIG.blocks.clock);
  });
});
