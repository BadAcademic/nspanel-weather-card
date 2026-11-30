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
