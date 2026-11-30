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
