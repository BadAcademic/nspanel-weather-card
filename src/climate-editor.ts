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
