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
