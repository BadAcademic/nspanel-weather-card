# NSPanel Climate Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a second Lovelace card `custom:nspanel-climate-card` showing indoor temperature and humidity for four configurable rooms in a 2×2 grid, with navigation between the weather and climate panels via the existing bottom buttons.

**Architecture:** Separate Lit element registered in the same bundle (`dist/nspanel-weather-card.js`). Shared rendering/editor helpers are extracted into `src/panel.ts` and `src/editor-helpers.ts` and reused by both cards. Rooms are rendered by a new `nspanel-rooms` block; clock and buttons blocks are reused unchanged. Config merging reuses `deepMerge` from `defaults.ts` via a new `climate-defaults.ts`.

**Tech Stack:** Lit 3, TypeScript strict, Vite 6, Vitest 3 (node environment), Home Assistant `ha-form` selectors.

**Design spec:** `docs/superpowers/specs/2026-11-30-nspanel-climate-card-design.md`

## Global Constraints

- Bundle artifact stays `dist/nspanel-weather-card.js` (vite.config.ts unchanged); `dist/` is gitignored and produced by CI.
- No new dependencies; `lit` is the only runtime dependency.
- TypeScript `strict: true`; explicit `any` is allowed, implicit is not.
- Every block module must register its custom element under a guard: `if (!customElements.get('tag')) customElements.define('tag', Ctor);`
- Commits must not contain `Co-Authored-By: Claude`; use the project identity:
  `git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "..."`
- New UI strings must exist in both RU and EN dictionaries in `src/localize.ts`.
- Before each task commit: `npm run typecheck` and `npm test` must pass (Task steps state which targeted test to run first).
- Version target for the release: `0.2.0` in `package.json`.
- Weather card behavior must not change, except the default button paths described in the spec.

---

### Task 1: Climate config types and defaults

**Files:**
- Modify: `src/types.ts` (append new interfaces after `BlocksConfig`)
- Modify: `src/defaults.ts` (export `deepMerge`, set navigation paths on default buttons)
- Create: `src/climate-defaults.ts`
- Test: `tests/climate-defaults.test.ts`
- Test: `tests/defaults.test.ts`

**Interfaces:**
- Consumes: `BlockBase`, `ClockConfig`, `ButtonsConfig`, `BackgroundConfig`, `FontConfig`, `LocaleSetting`, `DeepPartial` from `src/types.ts`; `DEFAULT_CONFIG`, `deepMerge` from `src/defaults.ts`.
- Produces: `RoomItem`, `RoomsConfig`, `ClimateBlocksConfig`, `ClimateCardConfig` (types), `DEFAULT_CLIMATE_CONFIG: ClimateCardConfig`, `mergeClimateConfig(config?: DeepPartial<ClimateCardConfig>): ClimateCardConfig`, `deepMerge` exported.

- [ ] **Step 1: Write the failing tests**

Create `tests/climate-defaults.test.ts`:

```ts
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
```

Add to `tests/defaults.test.ts`, inside the existing `describe('mergeConfig', ...)` block:

```ts
  it('defaults navigation paths between weather and climate panels', () => {
    const c = mergeConfig({});
    expect(c.blocks.buttons.active_path).toBe('/nspanel/weather');
    expect(c.blocks.buttons.items.map((b) => b.path)).toEqual(['/nspanel/weather', '/nspanel/climate']);
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/climate-defaults.test.ts tests/defaults.test.ts`
Expected: FAIL — `Cannot find module '../src/climate-defaults'`, and the new defaults assertion fails because paths are `''`.

- [ ] **Step 3: Add the types**

In `src/types.ts`, insert after the `BlocksConfig` interface (before `NSPanelCardConfig`):

```ts
export interface RoomItem {
  title: string;
  icon: string;
  temp_entity: string;
  humidity_entity: string;
  enabled: boolean;
}

export interface RoomsConfig extends BlockBase {
  width: number;
  columns: number;
  gap: number;
  tile_height: number;
  show_title: boolean;
  title: string;
  title_size: number;
  room_title_size: number;
  temp_size: number;
  humidity_size: number;
  show_humidity: boolean;
  show_icon: boolean;
  tile_color: string;
  items: RoomItem[];
}

export interface ClimateBlocksConfig {
  clock: ClockConfig;
  rooms: RoomsConfig;
  buttons: ButtonsConfig;
}

export interface ClimateCardConfig {
  type?: string;
  width: number;
  height: number;
  locale: LocaleSetting;
  background: BackgroundConfig;
  font: FontConfig;
  blocks: ClimateBlocksConfig;
}
```

- [ ] **Step 4: Export `deepMerge` and update weather button defaults**

In `src/defaults.ts` change the function declaration:

```ts
function deepMerge<T>(base: T, patch: unknown): T {
```
to:
```ts
export function deepMerge<T>(base: T, patch: unknown): T {
```

In the same file, update the `buttons` block of `DEFAULT_CONFIG` so it reads exactly:

```ts
    buttons: {
      enabled: true,
      x: 0,
      y: 408,
      width: 480,
      height: 72,
      active_path: '/nspanel/weather',
      items: [
        {
          icon: 'mdi:weather-partly-cloudy',
          image: '',
          label: 'Погода',
          path: '/nspanel/weather',
          enabled: true,
        },
        {
          icon: 'mdi:thermostat',
          image: '',
          label: 'Климат',
          path: '/nspanel/climate',
          enabled: true,
        },
      ],
      color: '',
    },
```

- [ ] **Step 5: Create `src/climate-defaults.ts`**

```ts
import type { ClimateCardConfig, DeepPartial } from './types';
import { DEFAULT_CONFIG, deepMerge } from './defaults';

export const DEFAULT_CLIMATE_CONFIG: ClimateCardConfig = {
  width: 480,
  height: 480,
  locale: 'auto',
  background: {
    image: '',
    color: '#101418',
    opacity: 1,
  },
  font: {
    family: 'Roboto, sans-serif',
    custom_font_url: '',
    color: '#ffffff',
  },
  blocks: {
    clock: structuredClone(DEFAULT_CONFIG.blocks.clock),
    rooms: {
      enabled: true,
      x: 24,
      y: 118,
      color: '',
      width: 432,
      columns: 2,
      gap: 12,
      tile_height: 112,
      show_title: true,
      title: '',
      title_size: 22,
      room_title_size: 16,
      temp_size: 34,
      humidity_size: 15,
      show_humidity: true,
      show_icon: true,
      tile_color: 'rgba(255,255,255,0.08)',
      items: [
        {
          title: 'Кабинет',
          icon: 'mdi:desk',
          temp_entity: 'sensor.study_temperature',
          humidity_entity: 'sensor.study_humidity',
          enabled: true,
        },
        {
          title: 'Спальня',
          icon: 'mdi:bed',
          temp_entity: '',
          humidity_entity: '',
          enabled: true,
        },
        {
          title: 'Кухня',
          icon: 'mdi:silverware-fork-knife',
          temp_entity: '',
          humidity_entity: '',
          enabled: true,
        },
        {
          title: 'Коридор',
          icon: 'mdi:door',
          temp_entity: '',
          humidity_entity: '',
          enabled: true,
        },
      ],
    },
    buttons: {
      enabled: true,
      x: 0,
      y: 408,
      width: 480,
      height: 72,
      active_path: '/nspanel/climate',
      items: [
        {
          icon: 'mdi:weather-partly-cloudy',
          image: '',
          label: 'Погода',
          path: '/nspanel/weather',
          enabled: true,
        },
        {
          icon: 'mdi:thermostat',
          image: '',
          label: 'Климат',
          path: '/nspanel/climate',
          enabled: true,
        },
      ],
      color: '',
    },
  },
};

export function mergeClimateConfig(config: DeepPartial<ClimateCardConfig> = {}): ClimateCardConfig {
  return deepMerge(structuredClone(DEFAULT_CLIMATE_CONFIG), config);
}
```

- [ ] **Step 6: Run tests and typecheck**

Run: `npm test -- tests/climate-defaults.test.ts tests/defaults.test.ts && npm run typecheck`
Expected: all tests PASS, typecheck clean.

- [ ] **Step 7: Commit**

```bash
git add src/types.ts src/defaults.ts src/climate-defaults.ts tests/climate-defaults.test.ts tests/defaults.test.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "feat: add climate config types, defaults and panel navigation paths"
```

---

### Task 2: Shared panel module and `resolveHour12`

**Files:**
- Create: `src/panel.ts`
- Modify: `src/utils.ts` (add `resolveHour12`)
- Modify: `src/card.ts` (use panel helpers and `resolveHour12`)
- Test: `tests/utils.test.ts`

**Interfaces:**
- Consumes: `Align`, `BackgroundConfig`, `FontConfig` from `src/types.ts`.
- Produces: `panelStyles(c: { width: number; height: number; background: BackgroundConfig; font: FontConfig })`, `panelBackground(image: string)`, `renderBlock(cfg: { x: number; y: number; align?: Align }, content: unknown)` from `src/panel.ts`; `resolveHour12(timeFormat?: string): boolean | undefined` from `src/utils.ts`.

- [ ] **Step 1: Write the failing test**

Add to `tests/utils.test.ts` (import `resolveHour12` in the import list at the top, then append this block at the end of the file):

```ts
describe('resolveHour12', () => {
  it('maps explicit HA time formats', () => {
    expect(resolveHour12('12')).toBe(true);
    expect(resolveHour12('am_pm')).toBe(true);
    expect(resolveHour12('AM_PM')).toBe(true);
    expect(resolveHour12('24')).toBe(false);
  });
  it('returns undefined for language-driven formats', () => {
    expect(resolveHour12('language')).toBeUndefined();
    expect(resolveHour12(undefined)).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/utils.test.ts`
Expected: FAIL — `resolveHour12` is not exported.

- [ ] **Step 3: Add `resolveHour12` to `src/utils.ts`**

Append at the end of the file:

```ts
export function resolveHour12(timeFormat?: string): boolean | undefined {
  if (timeFormat === '12' || timeFormat === 'am_pm' || timeFormat === 'AM_PM') return true;
  if (timeFormat === '24') return false;
  return undefined;
}
```

- [ ] **Step 4: Create `src/panel.ts`**

```ts
import { html, nothing } from 'lit';
import type { Align, BackgroundConfig, FontConfig } from './types';

export interface PanelLook {
  width: number;
  height: number;
  background: BackgroundConfig;
  font: FontConfig;
}

export function panelStyles(c: PanelLook) {
  const font = `${c.font.custom_font_url ? "'NSPanelCustomFont', " : ''}${c.font.family}`;
  return html`
    <style>
      :host { display: block; }
      .card {
        position: relative;
        overflow: hidden;
        border-radius: 12px;
        color: ${c.font.color};
        font-family: ${font};
        background-color: ${c.background.color};
      }
      .bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: ${c.background.opacity}; }
      .blk { position: absolute; }
    </style>
  `;
}

export function panelBackground(image: string) {
  return image ? html`<img class="bg" src=${image} alt="" />` : nothing;
}

export function renderBlock(cfg: { x: number; y: number; align?: Align }, content: unknown) {
  const transform =
    cfg.align === 'center' ? 'translateX(-50%)' : cfg.align === 'right' ? 'translateX(-100%)' : 'none';
  return html`<div class="blk" style="left:${cfg.x}px;top:${cfg.y}px;transform:${transform}">${content}</div>`;
}
```

- [ ] **Step 5: Rewrite `src/card.ts` to use the shared helpers**

Replace the whole file with:

```ts
import { LitElement, html, nothing } from 'lit';
import type { ForecastDay, HomeAssistant, NSPanelCardConfig } from './types';
import { mergeConfig } from './defaults';
import { resolveLang } from './localize';
import { buildForecast, ensureCustomFont, resolveHour12 } from './utils';
import { panelBackground, panelStyles, renderBlock } from './panel';
import './blocks/clock';
import './blocks/outdoor';
import './blocks/indoor';
import './blocks/forecast';
import './blocks/buttons';

const FORECAST_REFRESH_MS = 30 * 60 * 1000;

export class NSPanelWeatherCard extends LitElement {
  static async getConfigElement(): Promise<HTMLElement> {
    return document.createElement('nspanel-weather-card-editor');
  }

  static getStubConfig(hass: HomeAssistant) {
    const weather = Object.keys(hass?.states ?? {}).find((id) => id.startsWith('weather.'));
    return {
      type: 'custom:nspanel-weather-card',
      blocks: { outdoor: { weather_entity: weather ?? '' } },
    };
  }

  private _config: NSPanelCardConfig = mergeConfig({});
  private _hass?: HomeAssistant;
  private _forecast: ForecastDay[] = [];
  private _unsubForecast?: () => void;
  private _forecastKey = '';
  private _forecastRetryAt = 0;
  private _forecastSource: 'none' | 'sub' | 'ws' | 'attr' = 'none';
  private _forecastTimer?: number;

  setConfig(config: Partial<NSPanelCardConfig>): void {
    this._config = mergeConfig(config);
    this._ensureForecast();
    this.requestUpdate();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    if (!this._unsubForecast && this._forecastSource !== 'ws' && this._config.blocks.forecast.enabled) {
      this._forecastFromAttributes();
    }
    this._ensureForecast();
    this.requestUpdate();
  }

  connectedCallback(): void {
    super.connectedCallback();
    if (!this._forecastTimer) {
      this._forecastTimer = window.setInterval(() => {
        if (!this._unsubForecast && this._forecastSource !== 'ws' && this._config.blocks.forecast.enabled) {
          this._forecastFromAttributes();
        }
        this._forecastRetryAt = 0;
        this._ensureForecast();
        this.requestUpdate();
      }, FORECAST_REFRESH_MS);
    }
    this._ensureForecast();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearInterval(this._forecastTimer);
    this._forecastTimer = undefined;
    this._stopForecast();
  }

  private _forecastEntity(): string {
    return this._config.blocks.forecast.weather_entity || this._config.blocks.outdoor.weather_entity;
  }

  private _stopForecast(): void {
    this._unsubForecast?.();
    this._unsubForecast = undefined;
    this._forecastKey = '';
    this._forecastRetryAt = 0;
    this._forecastSource = 'none';
  }

  private _ensureForecast(): void {
    const c = this._config.blocks.forecast;
    if (!c.enabled) {
      this._stopForecast();
      this._forecast = [];
      return;
    }
    const entity = this._forecastEntity();
    if (!entity) {
      this._stopForecast();
      this._forecast = [];
      return;
    }
    if (!this._hass) return;
    const key = `${entity}|${c.days}`;
    if (key === this._forecastKey) {
      // Already subscribed, or a subscribe attempt is in flight/backing off.
      if (this._unsubForecast || Date.now() < this._forecastRetryAt) return;
    } else {
      this._stopForecast();
      this._forecastKey = key;
      this._forecastRetryAt = 0;
    }
    const connection = this._hass.connection;
    if (!connection?.subscribeMessage) {
      this._forecastFromAttributes();
      return;
    }
    // Marks the attempt as in flight; the catch handler keeps this backoff.
    this._forecastRetryAt = Date.now() + FORECAST_REFRESH_MS;
    connection
      .subscribeMessage<{ forecast?: unknown }>(
        (message) => {
          if (this._forecastKey !== key) return;
          this._forecast = buildForecast(message.forecast, c.days);
          this._forecastSource = 'sub';
          this.requestUpdate();
        },
        { type: 'weather/subscribe_forecast', entity_id: entity, forecast_type: 'daily' },
      )
      .then((unsub) => {
        const stop = () => {
          void unsub();
        };
        if (!this.isConnected || this._forecastKey !== key) {
          stop();
          this._forecastRetryAt = 0;
          return;
        }
        this._unsubForecast = stop;
        this._forecastRetryAt = 0;
      })
      .catch(() => {
        this._forecastRetryAt = Date.now() + FORECAST_REFRESH_MS;
        void this._fetchForecastOnce(entity, key);
      });
  }

  private async _fetchForecastOnce(entity: string, key: string): Promise<void> {
    const days = this._config.blocks.forecast.days;
    try {
      const result = await this._hass?.callWS<{ response?: Record<string, { forecast?: unknown }> }>({
        type: 'call_service',
        domain: 'weather',
        service: 'get_forecasts',
        service_data: { type: 'daily' },
        target: { entity_id: entity },
        return_response: true,
      });
      if (this._forecastKey !== key) return;
      const entries = result?.response?.[entity]?.forecast;
      this._forecast = buildForecast(entries, days);
      this._forecastSource = 'ws';
    } catch {
      if (this._forecastKey !== key) return;
      this._forecastFromAttributes();
    }
    this.requestUpdate();
  }

  private _forecastFromAttributes(): void {
    const entity = this._forecastEntity();
    const attributes = entity ? this._hass?.states[entity]?.attributes : undefined;
    this._forecast = buildForecast(attributes?.forecast, this._config.blocks.forecast.days);
    this._forecastSource = 'attr';
  }

  getCardSize(): number {
    return 4;
  }

  protected render() {
    const c = this._config;
    const lang = resolveLang(c.locale, this._hass?.locale?.language);
    const hour12 = resolveHour12(this._hass?.locale?.time_format);
    if (c.font.custom_font_url) ensureCustomFont(c.font.custom_font_url);
    return html`
      ${panelStyles(c)}
      <div class="card" style="width:${c.width}px;height:${c.height}px">
        ${panelBackground(c.background.image)}
        ${c.blocks.clock.enabled
          ? renderBlock(
              c.blocks.clock,
              html`<nspanel-clock .config=${c.blocks.clock} .lang=${lang} .hour12=${hour12}></nspanel-clock>`,
            )
          : nothing}
        ${c.blocks.outdoor.enabled
          ? renderBlock(
              c.blocks.outdoor,
              html`<nspanel-outdoor
                .config=${c.blocks.outdoor}
                .hass=${this._hass}
                .lang=${lang}
              ></nspanel-outdoor>`,
            )
          : nothing}
        ${c.blocks.indoor.enabled
          ? renderBlock(
              c.blocks.indoor,
              html`<nspanel-indoor
                .config=${c.blocks.indoor}
                .hass=${this._hass}
                .lang=${lang}
              ></nspanel-indoor>`,
            )
          : nothing}
        ${c.blocks.forecast.enabled
          ? renderBlock(
              c.blocks.forecast,
              html`<nspanel-forecast
                .config=${c.blocks.forecast}
                .forecast=${this._forecast}
                .lang=${lang}
                .iconOverride=${c.blocks.outdoor.icon_override}
              ></nspanel-forecast>`,
            )
          : nothing}
        ${c.blocks.buttons.enabled
          ? renderBlock(c.blocks.buttons, html`<nspanel-buttons .config=${c.blocks.buttons}></nspanel-buttons>`)
          : nothing}
      </div>
    `;
  }
}
```

- [ ] **Step 6: Run tests, typecheck and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: all tests PASS, typecheck clean, build writes `dist/nspanel-weather-card.js`.

- [ ] **Step 7: Commit**

```bash
git add src/panel.ts src/utils.ts src/card.ts tests/utils.test.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "refactor: extract shared panel rendering and resolveHour12"
```

---

### Task 3: Shared editor helpers and weather editor refactor

**Files:**
- Create: `src/editor-helpers.ts`
- Modify: `src/editor.ts` (full rewrite on top of the helpers, behavior unchanged)
- Test: `tests/editor-helpers.test.ts`

**Interfaces:**
- Consumes: `BackgroundConfig`, `ButtonItem`, `ButtonsConfig`, `ClockConfig`, `FontConfig`, `HomeAssistant` from `src/types.ts`; `StringKey` from `src/localize.ts`; `hexToRgb`, `rgbToHex` from `src/utils.ts`.
- Produces (used by both editors and the climate editor in Task 6):
  - `Translate = (key: StringKey) => string`
  - `form(hass, schema, data: object, onChange: (value: any) => void)`
  - `section(title, open, content)`
  - `editorStyles()`
  - `colorRow(hass, t: Translate, current: string, apply: (hex: string) => void)`
  - `numberField(t, name, label, min, max, step?)`
  - `flagField(t, name, label)`
  - `blockFields(t, block: { enabled: boolean; x: number; y: number })`
  - `updateItem<T>(items: T[], index, value: Partial<T>): T[]`
  - `moveItem<T>(items: T[], index, delta: number): T[]`
  - `removeItem<T>(items: T[], index: number): T[]`
  - `backgroundFontContent(hass, t, cfg: { background: BackgroundConfig; font: FontConfig }, onChange: (patch: { background?: BackgroundConfig; font?: FontConfig }) => void)`
  - `clockContent(hass, t, clock: ClockConfig, onChange: (patch: Partial<ClockConfig>) => void)`
  - `buttonsContent(hass, t, buttons: ButtonsConfig, onChange: (patch: Partial<ButtonsConfig>) => void)`

- [ ] **Step 1: Write the failing test**

Create `tests/editor-helpers.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/editor-helpers.test.ts`
Expected: FAIL — `Cannot find module '../src/editor-helpers'`.

- [ ] **Step 3: Create `src/editor-helpers.ts`**

```ts
import { html } from 'lit';
import type {
  BackgroundConfig,
  ButtonsConfig,
  ClockConfig,
  FontConfig,
  HomeAssistant,
} from './types';
import type { StringKey } from './localize';
import { hexToRgb, rgbToHex } from './utils';

export type Translate = (key: StringKey) => string;

export function fireEvent(node: EventTarget, type: string, detail?: unknown): void {
  node.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
}

export function form(
  hass: HomeAssistant | undefined,
  schema: unknown[],
  data: object,
  onChange: (value: any) => void,
) {
  return html`
    <ha-form
      .hass=${hass}
      .schema=${schema}
      .data=${data}
      .computeLabel=${(s: { label?: string; name?: string }) => s.label ?? s.name ?? ''}
      @value-changed=${(ev: CustomEvent<{ value: unknown }>) => onChange(ev.detail.value)}
    ></ha-form>
  `;
}

export function section(title: string, open: boolean, content: unknown) {
  return html`
    <details ?open=${open}>
      <summary>${title}</summary>
      <div class="body">${content}</div>
    </details>
  `;
}

export function editorStyles() {
  return html`
    <style>
      :host { display: block; }
      details {
        border: 1px solid var(--divider-color, #ccc);
        border-radius: 8px;
        margin-bottom: 8px;
        padding: 8px;
      }
      summary { cursor: pointer; font-weight: 600; }
      .body { padding-top: 8px; display: flex; flex-direction: column; gap: 8px; }
      .item {
        display: flex;
        flex-direction: column;
        gap: 4px;
        border: 1px dashed var(--divider-color, #ccc);
        border-radius: 6px;
        padding: 6px;
        margin-bottom: 6px;
      }
      .item .actions { display: flex; gap: 6px; }
      .color-row { display: flex; align-items: flex-end; gap: 6px; }
      .color-row ha-form { flex: 1; }
      button { cursor: pointer; background: var(--primary-color, #03a9f4); color: #fff; border: 0; border-radius: 4px; padding: 4px 8px; }
    </style>
  `;
}

export function colorRow(
  hass: HomeAssistant | undefined,
  t: Translate,
  current: string,
  apply: (hex: string) => void,
) {
  const schema = [{ name: 'color', label: t('color'), selector: { color_rgb: {} } }];
  const data = { color: hexToRgb(current) ?? [255, 255, 255] };
  return html`
    <div class="color-row">
      ${form(hass, schema, data, (value) => apply(rgbToHex(value.color)))}
      <button type="button" title=${t('inheritColor')} @click=${() => apply('')}>↺</button>
    </div>
  `;
}

export function numberField(t: Translate, name: string, label: StringKey, min: number, max: number, step?: number) {
  const selector = step
    ? { number: { min, max, step, mode: 'box' } }
    : { number: { min, max, mode: 'box' } };
  return { name, label: t(label), selector };
}

export function flagField(t: Translate, name: string, label: StringKey) {
  return { name, label: t(label), selector: { boolean: {} } };
}

export function blockFields(t: Translate, block: { enabled: boolean; x: number; y: number }) {
  return [
    flagField(t, 'enabled', 'enabled'),
    numberField(t, 'x', 'x', 0, 1024),
    numberField(t, 'y', 'y', 0, 1024),
  ];
}

export function updateItem<T>(items: T[], index: number, value: Partial<T>): T[] {
  return items.map((item, i) => (i === index ? { ...item, ...value } : item));
}

export function moveItem<T>(items: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function removeItem<T>(items: T[], index: number): T[] {
  return items.filter((_, i) => i !== index);
}

export function backgroundFontContent(
  hass: HomeAssistant | undefined,
  t: Translate,
  cfg: { background: BackgroundConfig; font: FontConfig },
  onChange: (patch: { background?: BackgroundConfig; font?: FontConfig }) => void,
) {
  const backgroundSchema = [
    { name: 'image', label: t('backgroundImage'), selector: { text: {} } },
    numberField(t, 'opacity', 'backgroundOpacity', 0, 1, 0.05),
  ];
  const fontSchema = [
    { name: 'family', label: t('fontFamily'), selector: { text: {} } },
    { name: 'custom_font_url', label: t('customFontUrl'), selector: { text: {} } },
  ];
  return html`
    ${form(hass, backgroundSchema, { image: cfg.background.image, opacity: cfg.background.opacity }, (value) =>
      onChange({ background: { ...cfg.background, ...value } }),
    )}
    ${colorRow(hass, t, cfg.background.color, (hex) =>
      onChange({ background: { ...cfg.background, color: hex } }),
    )}
    ${form(hass, fontSchema, { family: cfg.font.family, custom_font_url: cfg.font.custom_font_url }, (value) =>
      onChange({ font: { ...cfg.font, ...value } }),
    )}
    ${colorRow(hass, t, cfg.font.color, (hex) => onChange({ font: { ...cfg.font, color: hex } }))}
  `;
}

export function clockContent(
  hass: HomeAssistant | undefined,
  t: Translate,
  clock: ClockConfig,
  onChange: (patch: Partial<ClockConfig>) => void,
) {
  const schema = [
    ...blockFields(t, clock),
    {
      name: 'align',
      label: t('align'),
      selector: {
        select: {
          options: [
            { value: 'left', label: t('alignLeft') },
            { value: 'center', label: t('alignCenter') },
            { value: 'right', label: t('alignRight') },
          ],
        },
      },
    },
    flagField(t, 'show_time', 'showTime'),
    flagField(t, 'show_date', 'showDate'),
    flagField(t, 'show_weekday', 'showWeekday'),
    numberField(t, 'time_size', 'timeSize', 8, 200),
    numberField(t, 'date_size', 'dateSize', 8, 100),
    numberField(t, 'time_weight', 'timeWeight', 100, 900, 100),
  ];
  return html`
    ${form(hass, schema, clock, onChange)}
    ${colorRow(hass, t, clock.color, (hex) => onChange({ color: hex }))}
  `;
}

export function buttonsContent(
  hass: HomeAssistant | undefined,
  t: Translate,
  buttons: ButtonsConfig,
  onChange: (patch: Partial<ButtonsConfig>) => void,
) {
  const schema = [
    ...blockFields(t, buttons),
    numberField(t, 'width', 'width', 64, 1024),
    numberField(t, 'height', 'height', 64, 1024),
    { name: 'active_path', label: t('activePath'), selector: { text: {} } },
  ];
  const itemSchema = [
    { name: 'icon', label: t('buttonIcon'), selector: { icon: {} } },
    { name: 'image', label: t('buttonImage'), selector: { text: {} } },
    { name: 'label', label: t('buttonLabel'), selector: { text: {} } },
    { name: 'path', label: t('buttonPath'), selector: { text: {} } },
    flagField(t, 'enabled', 'enabled'),
  ];
  return html`
    ${form(hass, schema, buttons, onChange)}
    ${colorRow(hass, t, buttons.color, (hex) => onChange({ color: hex }))}
    ${buttons.items.map(
      (item, index) => html`
        <div class="item">
          ${form(hass, itemSchema, item, (value) => onChange({ items: updateItem(buttons.items, index, value) }))}
          <div class="actions">
            <button type="button" @click=${() => onChange({ items: moveItem(buttons.items, index, -1) })}>↑</button>
            <button type="button" @click=${() => onChange({ items: moveItem(buttons.items, index, 1) })}>↓</button>
            <button type="button" @click=${() => onChange({ items: removeItem(buttons.items, index) })}>✕</button>
          </div>
        </div>
      `,
    )}
    <button
      type="button"
      @click=${() =>
        onChange({
          items: [...buttons.items, { icon: 'mdi:view-dashboard', image: '', label: '', path: '', enabled: true }],
        })}
    >
      + ${t('addButton')}
    </button>
  `;
}
```

- [ ] **Step 4: Rewrite `src/editor.ts` on top of the helpers**

Replace the whole file with:

```ts
import { LitElement, html } from 'lit';
import type { BlocksConfig, HomeAssistant, NSPanelCardConfig } from './types';
import { mergeConfig } from './defaults';
import { conditionLabel, localize, resolveLang, type Lang, type StringKey } from './localize';
import {
  backgroundFontContent,
  blockFields,
  buttonsContent,
  clockContent,
  colorRow,
  editorStyles,
  fireEvent,
  flagField,
  form,
  numberField,
  section,
} from './editor-helpers';
import { CONDITION_KEYS } from './assets';

export class NSPanelWeatherCardEditor extends LitElement {
  private _config: NSPanelCardConfig = mergeConfig({});
  private _hass?: HomeAssistant;

  setConfig(config: Partial<NSPanelCardConfig>): void {
    this._config = mergeConfig(config);
    this.requestUpdate();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this.requestUpdate();
  }

  private get _lang(): Lang {
    return resolveLang(this._config.locale, this._hass?.locale?.language);
  }

  private _t = (key: StringKey): string => localize(this._lang, key);

  private _updateConfig(patch: Partial<NSPanelCardConfig>): void {
    this._config = mergeConfig({ ...this._config, ...patch });
    fireEvent(this, 'config-changed', { config: this._config });
    this.requestUpdate();
  }

  private _updateBlock<K extends keyof BlocksConfig>(key: K, value: Partial<BlocksConfig[K]>): void {
    const blocks = { ...this._config.blocks, [key]: { ...this._config.blocks[key], ...value } };
    this._updateConfig({ blocks });
  }

  private _generalForm() {
    const c = this._config;
    const schema = [
      numberField(this._t, 'width', 'width', 64, 1024),
      numberField(this._t, 'height', 'height', 64, 1024),
      {
        name: 'locale',
        label: this._t('locale'),
        selector: {
          select: {
            options: [
              { value: 'auto', label: this._t('localeAuto') },
              { value: 'ru', label: 'Русский' },
              { value: 'en', label: 'English' },
            ],
          },
        },
      },
    ];
    return form(this._hass, schema, { width: c.width, height: c.height, locale: c.locale }, (value) =>
      this._updateConfig(value),
    );
  }

  private _outdoorForm() {
    const outdoor = this._config.blocks.outdoor;
    const schema = [
      ...blockFields(this._t, outdoor),
      { name: 'weather_entity', label: this._t('weatherEntity'), selector: { entity: { domain: ['weather'] } } },
      { name: 'temp_entity', label: this._t('tempEntity'), selector: { entity: { domain: ['sensor'] } } },
      { name: 'humidity_entity', label: this._t('humidityEntity'), selector: { entity: { domain: ['sensor'] } } },
      { name: 'pressure_entity', label: this._t('pressureEntity'), selector: { entity: { domain: ['sensor'] } } },
      flagField(this._t, 'show_temp', 'showTemp'),
      flagField(this._t, 'show_humidity', 'showHumidity'),
      flagField(this._t, 'show_pressure', 'showPressure'),
      flagField(this._t, 'show_icon', 'showIcon'),
      numberField(this._t, 'temp_size', 'tempSize', 8, 200),
      numberField(this._t, 'value_size', 'valueSize', 8, 100),
      numberField(this._t, 'icon_size', 'iconSize', 8, 300),
    ];
    const iconSchema = CONDITION_KEYS.map((key) => ({
      name: key,
      label: conditionLabel(this._lang, key),
      selector: { text: {} },
    }));
    return html`
      ${form(this._hass, schema, outdoor, (value) => this._updateBlock('outdoor', value))}
      ${colorRow(this._hass, this._t, outdoor.color, (hex) => this._updateBlock('outdoor', { color: hex }))}
      <details>
        <summary>${this._t('iconOverride')}</summary>
        ${form(this._hass, iconSchema, outdoor.icon_override, (value) => {
          const clean: Record<string, string> = {};
          for (const [key, url] of Object.entries(value)) {
            if (typeof url === 'string' && url.trim()) clean[key] = url.trim();
          }
          this._updateBlock('outdoor', { icon_override: clean });
        })}
      </details>
    `;
  }

  private _forecastForm() {
    const forecast = this._config.blocks.forecast;
    const schema = [
      ...blockFields(this._t, forecast),
      { name: 'weather_entity', label: this._t('forecastEntity'), selector: { entity: { domain: ['weather'] } } },
      numberField(this._t, 'days', 'days', 1, 7),
      numberField(this._t, 'icon_size', 'iconSize', 8, 300),
      numberField(this._t, 'day_size', 'daySize', 8, 100),
      numberField(this._t, 'temp_size', 'tempSize', 8, 100),
      flagField(this._t, 'show_min', 'showMin'),
    ];
    return html`
      ${form(this._hass, schema, forecast, (value) => this._updateBlock('forecast', value))}
      ${colorRow(this._hass, this._t, forecast.color, (hex) => this._updateBlock('forecast', { color: hex }))}
    `;
  }

  private _indoorForm() {
    const indoor = this._config.blocks.indoor;
    const schema = [
      ...blockFields(this._t, indoor),
      { name: 'temp_entity', label: this._t('indoorTempEntity'), selector: { entity: { domain: ['sensor'] } } },
      {
        name: 'humidity_entity',
        label: this._t('indoorHumidityEntity'),
        selector: { entity: { domain: ['sensor'] } },
      },
      flagField(this._t, 'show_humidity', 'showHumidity'),
      numberField(this._t, 'temp_size', 'tempSize', 8, 200),
      numberField(this._t, 'value_size', 'valueSize', 8, 100),
    ];
    return html`
      ${form(this._hass, schema, indoor, (value) => this._updateBlock('indoor', value))}
      ${colorRow(this._hass, this._t, indoor.color, (hex) => this._updateBlock('indoor', { color: hex }))}
    `;
  }

  protected render() {
    return html`
      ${editorStyles()}
      ${section(this._t('general'), true, this._generalForm())}
      ${section(
        this._t('backgroundAndFont'),
        false,
        backgroundFontContent(this._hass, this._t, this._config, (patch) => this._updateConfig(patch)),
      )}
      ${section(
        this._t('clock'),
        false,
        clockContent(this._hass, this._t, this._config.blocks.clock, (patch) => this._updateBlock('clock', patch)),
      )}
      ${section(this._t('outdoor'), false, this._outdoorForm())}
      ${section(this._t('forecast'), false, this._forecastForm())}
      ${section(this._t('indoor'), false, this._indoorForm())}
      ${section(
        this._t('buttons'),
        false,
        buttonsContent(this._hass, this._t, this._config.blocks.buttons, (patch) => this._updateBlock('buttons', patch)),
      )}
    `;
  }
}
```

- [ ] **Step 5: Run tests, typecheck and build**

Run: `npm test -- tests/editor-helpers.test.ts && npm test && npm run typecheck && npm run build`
Expected: all PASS, clean typecheck, successful build.

- [ ] **Step 6: Commit**

```bash
git add src/editor-helpers.ts src/editor.ts tests/editor-helpers.test.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "refactor: extract shared editor helpers"
```

---

### Task 4: Climate localization keys and `nspanel-rooms` block

**Files:**
- Modify: `src/localize.ts`
- Create: `src/blocks/rooms.ts`
- Test: `tests/registration.test.ts` (extend)
- Test: `tests/localize.test.ts` (extend)

**Interfaces:**
- Consumes: `RoomsConfig`, `RoomItem`, `HomeAssistant` from `../types`; `localize`, `Lang` from `../localize`; `formatTemp`, `parseNumericState` from `../utils`.
- Produces: custom element `nspanel-rooms` with properties `config: RoomsConfig`, `hass?: HomeAssistant`, `lang: Lang`; new localization keys `climate`, `rooms`, `columns`, `gap`, `tileHeight`, `tileColor`, `showTitle`, `panelTitle`, `titleSize`, `roomTitleSize`, `humiditySize`, `roomTitle`, `roomIcon`, `roomTempEntity`, `roomHumidityEntity`, `addRoom`.

- [ ] **Step 1: Extend the failing tests**

In `tests/registration.test.ts`, add the rooms import inside `beforeAll` and the tag in the assertion list:

```ts
  beforeAll(async () => {
    await import('../src/blocks/clock');
    await import('../src/blocks/outdoor');
    await import('../src/blocks/indoor');
    await import('../src/blocks/forecast');
    await import('../src/blocks/buttons');
    await import('../src/blocks/rooms');
  });

  it('registers every block element', () => {
    for (const tag of [
      'nspanel-clock',
      'nspanel-outdoor',
      'nspanel-indoor',
      'nspanel-forecast',
      'nspanel-buttons',
      'nspanel-rooms',
    ]) {
      expect(defines.get(tag)).toBeTruthy();
    }
  });
```

Append to `tests/localize.test.ts`:

```ts
describe('climate strings', () => {
  it('has climate panel labels in both languages', () => {
    expect(localize('ru', 'climate')).toBe('Климат');
    expect(localize('en', 'climate')).toBe('Climate');
    expect(localize('ru', 'addRoom')).toBe('Добавить комнату');
    expect(localize('en', 'addRoom')).toBe('Add room');
    expect(localize('en', 'roomTempEntity')).toBe('Temperature sensor');
    expect(localize('ru', 'roomHumidityEntity')).toBe('Датчик влажности');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/registration.test.ts tests/localize.test.ts`
Expected: FAIL — `Cannot find module '../src/blocks/rooms'`; `climate` key missing (typecheck error and `undefined` at runtime).

- [ ] **Step 3: Add keys to `src/localize.ts`**

Add these lines to the `Dictionary` interface (after `indoorHumidityEntity: string;`):

```ts
  climate: string;
  rooms: string;
  columns: string;
  gap: string;
  tileHeight: string;
  tileColor: string;
  showTitle: string;
  panelTitle: string;
  titleSize: string;
  roomTitleSize: string;
  humiditySize: string;
  roomTitle: string;
  roomIcon: string;
  roomTempEntity: string;
  roomHumidityEntity: string;
  addRoom: string;
```

Add to the `ru` dictionary (after `indoorHumidityEntity: 'Датчик влажности',`):

```ts
    climate: 'Климат',
    rooms: 'Комнаты',
    columns: 'Колонок (1–4)',
    gap: 'Отступ между плитками (px)',
    tileHeight: 'Высота плитки (px)',
    tileColor: 'Цвет плитки (CSS)',
    showTitle: 'Показывать заголовок',
    panelTitle: 'Заголовок панели (пусто = «Климат»)',
    titleSize: 'Размер заголовка (px)',
    roomTitleSize: 'Размер названия комнаты (px)',
    humiditySize: 'Размер влажности (px)',
    roomTitle: 'Название комнаты',
    roomIcon: 'Иконка комнаты',
    roomTempEntity: 'Датчик температуры',
    roomHumidityEntity: 'Датчик влажности',
    addRoom: 'Добавить комнату',
```

Add to the `en` dictionary (after `indoorHumidityEntity: 'Humidity sensor',`):

```ts
    climate: 'Climate',
    rooms: 'Rooms',
    columns: 'Columns (1–4)',
    gap: 'Gap between tiles (px)',
    tileHeight: 'Tile height (px)',
    tileColor: 'Tile color (CSS)',
    showTitle: 'Show title',
    panelTitle: 'Panel title (empty = "Climate")',
    titleSize: 'Title size (px)',
    roomTitleSize: 'Room title size (px)',
    humiditySize: 'Humidity size (px)',
    roomTitle: 'Room name',
    roomIcon: 'Room icon',
    roomTempEntity: 'Temperature sensor',
    roomHumidityEntity: 'Humidity sensor',
    addRoom: 'Add room',
```

- [ ] **Step 4: Create `src/blocks/rooms.ts`**

```ts
import { LitElement, html, nothing } from 'lit';
import type { HomeAssistant, RoomItem, RoomsConfig } from '../types';
import type { Lang } from '../localize';
import { localize } from '../localize';
import { formatTemp, parseNumericState } from '../utils';

export class NSPanelRooms extends LitElement {
  static properties = {
    config: { attribute: false },
    hass: { attribute: false },
    lang: { attribute: false },
  };

  config!: RoomsConfig;
  hass?: HomeAssistant;
  lang: Lang = 'en';

  private _tile(room: RoomItem) {
    const c = this.config;
    const temp = parseNumericState(this.hass, room.temp_entity);
    const humidity = parseNumericState(this.hass, room.humidity_entity);
    return html`
      <div class="tile">
        <div class="head">
          ${c.show_icon && room.icon ? html`<ha-icon .icon=${room.icon}></ha-icon>` : nothing}
          <span>${room.title || '—'}</span>
        </div>
        <div class="temp">${temp !== undefined ? `${formatTemp(temp)}°` : '—'}</div>
        ${c.show_humidity
          ? html`<div class="hum">${humidity !== undefined ? `${Math.round(humidity)}%` : '—'}</div>`
          : nothing}
      </div>
    `;
  }

  protected render() {
    if (!this.config) return nothing;
    const c = this.config;
    const rooms = c.items.filter((room) => room.enabled);
    const title = c.show_title ? c.title || localize(this.lang, 'climate') : '';
    return html`
      <style>
        :host { display: block; }
        .title { font-size: ${c.title_size}px; margin-bottom: 10px; }
        .grid {
          display: grid;
          grid-template-columns: repeat(${c.columns}, 1fr);
          gap: ${c.gap}px;
          width: ${c.width}px;
        }
        .tile {
          box-sizing: border-box;
          height: ${c.tile_height}px;
          padding: 10px 12px;
          border-radius: 12px;
          background: ${c.tile_color};
          overflow: hidden;
        }
        .head {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: ${c.room_title_size}px;
          white-space: nowrap;
          overflow: hidden;
        }
        .head span { overflow: hidden; text-overflow: ellipsis; }
        .temp { font-size: ${c.temp_size}px; font-weight: 300; line-height: 1.1; margin-top: 4px; }
        .hum { font-size: ${c.humidity_size}px; }
        ha-icon { --mdc-icon-size: ${c.room_title_size + 2}px; flex: none; }
      </style>
      <div style="color:${c.color || 'inherit'}">
        ${title ? html`<div class="title">${title}</div>` : nothing}
        <div class="grid">${rooms.map((room) => this._tile(room))}</div>
      </div>
    `;
  }
}

if (!customElements.get('nspanel-rooms')) {
  customElements.define('nspanel-rooms', NSPanelRooms);
}
```

- [ ] **Step 5: Run tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: all tests PASS, typecheck clean.

- [ ] **Step 6: Commit**

```bash
git add src/localize.ts src/blocks/rooms.ts tests/registration.test.ts tests/localize.test.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "feat: add rooms block and climate localization strings"
```

---

### Task 5: Climate card element

**Files:**
- Create: `src/climate-card.ts`
- Modify: `src/main.ts` (register the climate card type only; the editor is registered in Task 6)

**Interfaces:**
- Consumes: `mergeClimateConfig` (Task 1), `panelStyles`/`panelBackground`/`renderBlock` (Task 2), `resolveHour12`/`ensureCustomFont`/`resolveLang`, `nspanel-rooms` (Task 4), `nspanel-clock`, `nspanel-buttons`.
- Produces: custom element `nspanel-climate-card`.

- [ ] **Step 1: Create `src/climate-card.ts`**

```ts
import { LitElement, html, nothing } from 'lit';
import type { ClimateCardConfig, HomeAssistant } from './types';
import { mergeClimateConfig } from './climate-defaults';
import { resolveLang } from './localize';
import { ensureCustomFont, resolveHour12 } from './utils';
import { panelBackground, panelStyles, renderBlock } from './panel';
import './blocks/clock';
import './blocks/rooms';
import './blocks/buttons';

export class NSPanelClimateCard extends LitElement {
  static async getConfigElement(): Promise<HTMLElement> {
    return document.createElement('nspanel-climate-card-editor');
  }

  static getStubConfig() {
    return { type: 'custom:nspanel-climate-card' };
  }

  private _config: ClimateCardConfig = mergeClimateConfig({});
  private _hass?: HomeAssistant;

  setConfig(config: Partial<ClimateCardConfig>): void {
    this._config = mergeClimateConfig(config);
    this.requestUpdate();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this.requestUpdate();
  }

  getCardSize(): number {
    return 4;
  }

  protected render() {
    const c = this._config;
    const lang = resolveLang(c.locale, this._hass?.locale?.language);
    const hour12 = resolveHour12(this._hass?.locale?.time_format);
    if (c.font.custom_font_url) ensureCustomFont(c.font.custom_font_url);
    return html`
      ${panelStyles(c)}
      <div class="card" style="width:${c.width}px;height:${c.height}px">
        ${panelBackground(c.background.image)}
        ${c.blocks.clock.enabled
          ? renderBlock(
              c.blocks.clock,
              html`<nspanel-clock .config=${c.blocks.clock} .lang=${lang} .hour12=${hour12}></nspanel-clock>`,
            )
          : nothing}
        ${c.blocks.rooms.enabled
          ? renderBlock(
              c.blocks.rooms,
              html`<nspanel-rooms
                .config=${c.blocks.rooms}
                .hass=${this._hass}
                .lang=${lang}
              ></nspanel-rooms>`,
            )
          : nothing}
        ${c.blocks.buttons.enabled
          ? renderBlock(c.blocks.buttons, html`<nspanel-buttons .config=${c.blocks.buttons}></nspanel-buttons>`)
          : nothing}
      </div>
    `;
  }
}
```

- [ ] **Step 2: Register the card in `src/main.ts` (editor registration comes in Task 6)**

Replace the whole file with:

```ts
import { NSPanelWeatherCard } from './card';
import { NSPanelWeatherCardEditor } from './editor';
import { NSPanelClimateCard } from './climate-card';

declare global {
  interface Window {
    customCards?: Array<{
      type: string;
      name: string;
      description: string;
      preview?: boolean;
    }>;
  }
}

if (!customElements.get('nspanel-weather-card')) {
  customElements.define('nspanel-weather-card', NSPanelWeatherCard);
}
if (!customElements.get('nspanel-weather-card-editor')) {
  customElements.define('nspanel-weather-card-editor', NSPanelWeatherCardEditor);
}
if (!customElements.get('nspanel-climate-card')) {
  customElements.define('nspanel-climate-card', NSPanelClimateCard);
}

window.customCards = window.customCards ?? [];
if (!window.customCards.some((c) => c.type === 'nspanel-weather-card')) {
  window.customCards.push({
    type: 'nspanel-weather-card',
    name: 'NSPanel Weather Card',
    description: 'Weather dashboard card for Sonoff NSPanel 480×480',
    preview: true,
  });
}
if (!window.customCards.some((c) => c.type === 'nspanel-climate-card')) {
  window.customCards.push({
    type: 'nspanel-climate-card',
    name: 'NSPanel Climate Card',
    description: 'Room temperature and humidity panel for Sonoff NSPanel 480×480',
    preview: true,
  });
}
```

- [ ] **Step 3: Run tests, typecheck and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: all PASS, clean typecheck, successful build.

- [ ] **Step 4: Commit**

```bash
git add src/climate-card.ts src/main.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "feat: add climate card element"
```

---

### Task 6: Climate visual editor

**Files:**
- Create: `src/climate-editor.ts`
- Modify: `src/main.ts` (register `nspanel-climate-card-editor`)

**Interfaces:**
- Consumes: all helpers from Task 3 (`form`, `section`, `colorRow`, `numberField`, `flagField`, `blockFields`, `editorStyles`, `fireEvent`, `updateItem`, `moveItem`, `removeItem`, `backgroundFontContent`, `clockContent`, `buttonsContent`); `mergeClimateConfig`; `ClimateBlocksConfig`, `ClimateCardConfig`, `RoomItem`.
- Produces: custom element `nspanel-climate-card-editor` (consumed by `NSPanelClimateCard.getConfigElement()`).

- [ ] **Step 1: Create `src/climate-editor.ts`**

```ts
import { LitElement, html } from 'lit';
import type { ClimateBlocksConfig, ClimateCardConfig, HomeAssistant, RoomItem } from './types';
import { mergeClimateConfig } from './climate-defaults';
import { localize, resolveLang, type Lang, type StringKey } from './localize';
import {
  backgroundFontContent,
  blockFields,
  buttonsContent,
  clockContent,
  colorRow,
  editorStyles,
  fireEvent,
  flagField,
  form,
  moveItem,
  numberField,
  removeItem,
  section,
  updateItem,
} from './editor-helpers';

export class NSPanelClimateCardEditor extends LitElement {
  private _config: ClimateCardConfig = mergeClimateConfig({});
  private _hass?: HomeAssistant;

  setConfig(config: Partial<ClimateCardConfig>): void {
    this._config = mergeClimateConfig(config);
    this.requestUpdate();
  }

  get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  set hass(hass: HomeAssistant) {
    this._hass = hass;
    this.requestUpdate();
  }

  private get _lang(): Lang {
    return resolveLang(this._config.locale, this._hass?.locale?.language);
  }

  private _t = (key: StringKey): string => localize(this._lang, key);

  private _updateConfig(patch: Partial<ClimateCardConfig>): void {
    this._config = mergeClimateConfig({ ...this._config, ...patch });
    fireEvent(this, 'config-changed', { config: this._config });
    this.requestUpdate();
  }

  private _updateBlock<K extends keyof ClimateBlocksConfig>(key: K, value: Partial<ClimateBlocksConfig[K]>): void {
    const blocks = { ...this._config.blocks, [key]: { ...this._config.blocks[key], ...value } };
    this._updateConfig({ blocks });
  }

  private _generalForm() {
    const c = this._config;
    const schema = [
      numberField(this._t, 'width', 'width', 64, 1024),
      numberField(this._t, 'height', 'height', 64, 1024),
      {
        name: 'locale',
        label: this._t('locale'),
        selector: {
          select: {
            options: [
              { value: 'auto', label: this._t('localeAuto') },
              { value: 'ru', label: 'Русский' },
              { value: 'en', label: 'English' },
            ],
          },
        },
      },
    ];
    return form(this._hass, schema, { width: c.width, height: c.height, locale: c.locale }, (value) =>
      this._updateConfig(value),
    );
  }

  private _roomsForm() {
    const rooms = this._config.blocks.rooms;
    const schema = [
      ...blockFields(this._t, rooms),
      numberField(this._t, 'width', 'width', 64, 1024),
      numberField(this._t, 'columns', 'columns', 1, 4),
      numberField(this._t, 'gap', 'gap', 0, 64),
      numberField(this._t, 'tile_height', 'tileHeight', 48, 300),
      flagField(this._t, 'show_title', 'showTitle'),
      { name: 'title', label: this._t('panelTitle'), selector: { text: {} } },
      numberField(this._t, 'title_size', 'titleSize', 8, 100),
      numberField(this._t, 'room_title_size', 'roomTitleSize', 8, 100),
      numberField(this._t, 'temp_size', 'tempSize', 8, 200),
      numberField(this._t, 'humidity_size', 'humiditySize', 8, 100),
      flagField(this._t, 'show_humidity', 'showHumidity'),
      flagField(this._t, 'show_icon', 'showIcon'),
      { name: 'tile_color', label: this._t('tileColor'), selector: { text: {} } },
    ];
    const roomSchema = [
      { name: 'title', label: this._t('roomTitle'), selector: { text: {} } },
      { name: 'icon', label: this._t('roomIcon'), selector: { icon: {} } },
      {
        name: 'temp_entity',
        label: this._t('roomTempEntity'),
        selector: { entity: { domain: ['sensor'] } },
      },
      {
        name: 'humidity_entity',
        label: this._t('roomHumidityEntity'),
        selector: { entity: { domain: ['sensor'] } },
      },
      flagField(this._t, 'enabled', 'enabled'),
    ];
    const items = rooms.items;
    return html`
      ${form(this._hass, schema, rooms, (value) => this._updateBlock('rooms', value))}
      ${colorRow(this._hass, this._t, rooms.color, (hex) => this._updateBlock('rooms', { color: hex }))}
      ${items.map(
        (item, index) => html`
          <div class="item">
            ${form(this._hass, roomSchema, item, (value) =>
              this._updateBlock('rooms', { items: updateItem(items, index, value) }),
            )}
            <div class="actions">
              <button type="button" @click=${() => this._updateBlock('rooms', { items: moveItem(items, index, -1) })}>↑</button>
              <button type="button" @click=${() => this._updateBlock('rooms', { items: moveItem(items, index, 1) })}>↓</button>
              <button type="button" @click=${() => this._updateBlock('rooms', { items: removeItem(items, index) })}>✕</button>
            </div>
          </div>
        `,
      )}
      <button
        type="button"
        @click=${() =>
          this._updateBlock('rooms', {
            items: [
              ...items,
              { title: '', icon: 'mdi:thermometer', temp_entity: '', humidity_entity: '', enabled: true },
            ],
          })}
      >
        + ${this._t('addRoom')}
      </button>
    `;
  }

  protected render() {
    return html`
      ${editorStyles()}
      ${section(this._t('general'), true, this._generalForm())}
      ${section(
        this._t('backgroundAndFont'),
        false,
        backgroundFontContent(this._hass, this._t, this._config, (patch) => this._updateConfig(patch)),
      )}
      ${section(
        this._t('clock'),
        false,
        clockContent(this._hass, this._t, this._config.blocks.clock, (patch) => this._updateBlock('clock', patch)),
      )}
      ${section(this._t('rooms'), false, this._roomsForm())}
      ${section(
        this._t('buttons'),
        false,
        buttonsContent(this._hass, this._t, this._config.blocks.buttons, (patch) => this._updateBlock('buttons', patch)),
      )}
    `;
  }
}
```

- [ ] **Step 2: Register the editor in `src/main.ts`**

Add the import:

```ts
import { NSPanelClimateCardEditor } from './climate-editor';
```

Add the registration after the climate card registration:

```ts
if (!customElements.get('nspanel-climate-card-editor')) {
  customElements.define('nspanel-climate-card-editor', NSPanelClimateCardEditor);
}
```

- [ ] **Step 3: Run tests, typecheck and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: all PASS, clean typecheck, build writes `dist/nspanel-weather-card.js`.

- [ ] **Step 4: Commit**

```bash
git add src/climate-editor.ts src/main.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "feat: add climate card visual editor"
```

---

### Task 7: Dev page for both cards and editors

**Files:**
- Modify: `dev/index.html`
- Modify: `dev/demo.ts` (full rewrite)

**Interfaces:**
- Consumes: the bundle entry `../src/main.ts`, elements `nspanel-weather-card`, `nspanel-climate-card`, `nspanel-weather-card-editor`, `nspanel-climate-card-editor`.
- Produces: runnable `npm run dev` page rendering both cards with fake hass.

- [ ] **Step 1: Update `dev/index.html`**

Replace the `<body>` content with:

```html
  <body>
    <div>
      <h2>Weather card</h2>
      <div id="root"></div>
    </div>
    <div>
      <h2>Climate card</h2>
      <div id="climate-root"></div>
    </div>
    <div>
      <h2>Weather editor</h2>
      <div id="editor-root"></div>
    </div>
    <div>
      <h2>Climate editor</h2>
      <div id="climate-editor-root"></div>
    </div>
    <script type="module" src="./demo.ts"></script>
  </body>
```

- [ ] **Step 2: Rewrite `dev/demo.ts`**

```ts
import '../src/main.ts';

type FormValue = Record<string, unknown>;

class HaIconStub extends HTMLElement {
  private _icon = '';
  set icon(value: string) {
    this._icon = value;
    this.textContent = '◉';
    this.title = value;
  }
  get icon(): string {
    return this._icon;
  }
}

if (!customElements.get('ha-icon')) {
  customElements.define('ha-icon', HaIconStub);
}

const tomorrow = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};

const demoForecast = [
  { datetime: tomorrow(0), condition: 'partlycloudy', temperature: 9, templow: 3 },
  { datetime: tomorrow(1), condition: 'rainy', temperature: 7, templow: 2 },
  { datetime: tomorrow(2), condition: 'sunny', temperature: 12, templow: 4 },
  { datetime: tomorrow(3), condition: 'snowy', temperature: 1, templow: -4 },
];

const sensor = (entityId: string, state: string, unit: string) => ({
  entity_id: entityId,
  state,
  attributes: { unit_of_measurement: unit },
});

const hass: Record<string, unknown> = {
  locale: { language: 'ru', time_format: '24' },
  states: {
    'weather.home': {
      entity_id: 'weather.home',
      state: 'partlycloudy',
      attributes: { temperature: 8.3, humidity: 72, pressure: 1012 },
    },
    'sensor.indoor_temperature': sensor('sensor.indoor_temperature', '21.4', '°C'),
    'sensor.indoor_humidity': sensor('sensor.indoor_humidity', '45', '%'),
    'sensor.study_temperature': sensor('sensor.study_temperature', '21.4', '°C'),
    'sensor.study_humidity': sensor('sensor.study_humidity', '45', '%'),
    'sensor.bedroom_temperature': sensor('sensor.bedroom_temperature', '20.8', '°C'),
    'sensor.bedroom_humidity': sensor('sensor.bedroom_humidity', '52', '%'),
    'sensor.kitchen_temperature': sensor('sensor.kitchen_temperature', '22.1', '°C'),
    'sensor.kitchen_humidity': sensor('sensor.kitchen_humidity', '48', '%'),
    'sensor.hallway_temperature': sensor('sensor.hallway_temperature', '19.6', '°C'),
    'sensor.hallway_humidity': sensor('sensor.hallway_humidity', '41', '%'),
  },
  connection: {
    subscribeMessage: async (callback: (message: unknown) => void) => {
      callback({ forecast: demoForecast });
      return async () => {};
    },
  },
  callWS: async () => ({ forecast: demoForecast }),
};

type CardElement = HTMLElement & { setConfig: (config: unknown) => void; hass: unknown };

const weatherCard = document.createElement('nspanel-weather-card') as CardElement;
weatherCard.setConfig({});
weatherCard.hass = hass;
document.getElementById('root')!.append(weatherCard);

const climateConfig = {
  blocks: {
    rooms: {
      items: [
        {
          title: 'Кабинет',
          icon: 'mdi:desk',
          temp_entity: 'sensor.study_temperature',
          humidity_entity: 'sensor.study_humidity',
          enabled: true,
        },
        {
          title: 'Спальня',
          icon: 'mdi:bed',
          temp_entity: 'sensor.bedroom_temperature',
          humidity_entity: 'sensor.bedroom_humidity',
          enabled: true,
        },
        {
          title: 'Кухня',
          icon: 'mdi:silverware-fork-knife',
          temp_entity: 'sensor.kitchen_temperature',
          humidity_entity: 'sensor.kitchen_humidity',
          enabled: true,
        },
        {
          title: 'Коридор',
          icon: 'mdi:door',
          temp_entity: 'sensor.hallway_temperature',
          humidity_entity: 'sensor.hallway_humidity',
          enabled: true,
        },
      ],
    },
  },
};

const climateCard = document.createElement('nspanel-climate-card') as CardElement;
climateCard.setConfig(climateConfig);
climateCard.hass = hass;
document.getElementById('climate-root')!.append(climateCard);

class HaFormStub extends HTMLElement {
  private _data: FormValue = {};
  private _schema: Array<{ name?: string; label?: string; selector?: Record<string, unknown> }> = [];
  private _label?: (schema: unknown) => string;

  set data(value: FormValue) {
    this._data = value ?? {};
    this._render();
  }
  get data(): FormValue {
    return this._data;
  }
  set schema(value: typeof this._schema) {
    this._schema = value ?? [];
    this._render();
  }
  set computeLabel(fn: (schema: unknown) => string) {
    this._label = fn;
  }

  private _render(): void {
    this.innerHTML = '';
    for (const field of this._schema) {
      if (!field?.name) continue;
      const label = document.createElement('label');
      label.style.display = 'block';
      label.style.marginBottom = '4px';
      label.textContent = this._label?.(field) ?? field.name;
      const selector = field.selector ?? {};
      let input: HTMLInputElement;
      if ('boolean' in selector) {
        input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!this._data[field.name];
        input.onchange = () => this._emit(field.name!, input.checked);
      } else if ('number' in selector) {
        input = document.createElement('input');
        input.type = 'number';
        input.value = String(this._data[field.name] ?? '');
        input.oninput = () => this._emit(field.name!, Number(input.value));
      } else {
        input = document.createElement('input');
        const value = this._data[field.name];
        input.value = Array.isArray(value) ? value.join(',') : String(value ?? '');
        input.oninput = () => this._emit(field.name!, input.value);
      }
      label.appendChild(input);
      this.appendChild(label);
    }
  }

  private _emit(name: string, value: unknown): void {
    const next = { ...this._data, [name]: value };
    this.dispatchEvent(new CustomEvent('value-changed', { detail: { value: next }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('ha-form')) {
  customElements.define('ha-form', HaFormStub);
}

const weatherEditor = document.createElement('nspanel-weather-card-editor') as CardElement;
weatherEditor.setConfig({});
weatherEditor.hass = hass;
weatherEditor.addEventListener('config-changed', (ev) => {
  weatherCard.setConfig((ev as CustomEvent<{ config: unknown }>).detail.config);
});
document.getElementById('editor-root')!.append(weatherEditor);

const climateEditor = document.createElement('nspanel-climate-card-editor') as CardElement;
climateEditor.setConfig(climateConfig);
climateEditor.hass = hass;
climateEditor.addEventListener('config-changed', (ev) => {
  climateCard.setConfig((ev as CustomEvent<{ config: unknown }>).detail.config);
});
document.getElementById('climate-editor-root')!.append(climateEditor);
```

- [ ] **Step 3: Run typecheck and build**

Run: `npm run typecheck && npm run build`
Expected: clean typecheck and successful build.

- [ ] **Step 4: Manual visual check**

Run: `npm run dev`
Open `http://localhost:5173` in a browser. Verify:
- Climate card shows a 2×2 grid with four rooms, temperatures and humidity values from fake sensors.
- Room tiles show icons and titles; clock top-left; buttons bottom.
- Weather card renders unchanged compared to before this change.
- Climate editor renders sections; changing «Колонок» or a room title updates the card immediately.
- Buttons: clicking «Климат» on the weather card changes the URL to `/nspanel/climate` (the dev page has no router, so nothing else happens visually — that is expected).

- [ ] **Step 5: Commit**

```bash
git add dev/index.html dev/demo.ts
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "chore: render both cards and editors on the dev page"
```

---

### Task 8: Documentation, version and release metadata

**Files:**
- Modify: `README.md`
- Modify: `info.md`
- Modify: `package.json`

**Interfaces:**
- Consumes: nothing from code.
- Produces: docs and version metadata for the `0.2.0` release.

- [ ] **Step 1: Update `package.json` version**

Change `"version": "0.1.0"` to `"version": "0.2.0"`.

- [ ] **Step 2: Update `README.md`**

In the Features list, after the `Indoor:` bullet add:

```markdown
- Climate panel: separate card `custom:nspanel-climate-card` with a 2×2 grid of
  rooms (temperature, humidity, icon), configurable columns and room list
```

After the existing `## Configuration` section (before `### Notes`), add a new section:

```markdown
### Climate panel

The climate panel is a separate card registered by the same resource:

```yaml
type: custom:nspanel-climate-card
width: 480
height: 480
blocks:
  clock:
    enabled: true
    x: 24
    y: 16
  rooms:
    enabled: true
    x: 24
    y: 118
    width: 432
    columns: 2
    gap: 12
    tile_height: 112
    show_title: true
    title: ""
    items:
      - title: Кабинет
        icon: mdi:desk
        temp_entity: sensor.study_temperature
        humidity_entity: sensor.study_humidity
        enabled: true
      - title: Спальня
        icon: mdi:bed
        temp_entity: sensor.bedroom_temperature
        humidity_entity: sensor.bedroom_humidity
        enabled: true
      - title: Кухня
        icon: mdi:silverware-fork-knife
        temp_entity: sensor.kitchen_temperature
        humidity_entity: sensor.kitchen_humidity
        enabled: true
      - title: Коридор
        icon: mdi:door
        temp_entity: sensor.hallway_temperature
        humidity_entity: sensor.hallway_humidity
        enabled: true
  buttons:
    enabled: true
    x: 0
    y: 408
    width: 480
    height: 72
    active_path: /nspanel/climate
    items:
      - icon: mdi:weather-partly-cloudy
        label: Погода
        path: /nspanel/weather
      - icon: mdi:thermostat
        label: Климат
        path: /nspanel/climate
```

Rooms are a free-form list: add, remove and reorder them in the visual editor.
Empty or missing sensors show «—». Two views (`/nspanel/weather` and
`/nspanel/climate`) plus these button paths give panel-to-panel navigation.
```

Update the `### Notes` bullets by adding:

```markdown
- Default button paths are `/nspanel/weather` and `/nspanel/climate`. If your
  saved YAML sets `path: ""` explicitly, update it manually — defaults do not
  override explicit values.
```

- [ ] **Step 3: Update `info.md`**

Add after the indoor bullet:

```markdown
- Separate climate panel card with a configurable room grid (temperature and humidity)
```

- [ ] **Step 4: Run full verification**

Run: `npm run typecheck && npm test && npm run build`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add README.md info.md package.json
git -c user.name="BadAcademic" -c user.email="315805410+BadAcademic@users.noreply.github.com" commit -m "docs: document climate panel and bump version to 0.2.0"
```

---

## Self-Review Notes

- Spec coverage: architecture (Tasks 1–6), config schema (Tasks 1, 5, 6), rooms block (Task 4), editor sections (Tasks 3, 6), localization (Task 4), errors via `parseNumericState` placeholders (Task 4), tests (Tasks 1–4), dev page (Task 7), docs/metadata (Task 8).
- Weather card behavior preserved except default button paths (Task 1); editor refactor is a pure move into helpers (Task 3).
- Names used consistently: `mergeClimateConfig`, `DEFAULT_CLIMATE_CONFIG`, `nspanel-rooms`, `nspanel-climate-card`, `nspanel-climate-card-editor`, `panelStyles`, `panelBackground`, `renderBlock`, `resolveHour12`, helper names above.
- Interim state in Task 5 (climate card registered before its editor exists) is intentional and resolved in Task 6.
