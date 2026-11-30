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
