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
