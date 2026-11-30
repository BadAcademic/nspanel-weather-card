import { NSPanelWeatherCard } from './card';
import { NSPanelWeatherCardEditor } from './editor';
import { NSPanelClimateCard } from './climate-card';
import { NSPanelClimateCardEditor } from './climate-editor';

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
if (!customElements.get('nspanel-climate-card-editor')) {
  customElements.define('nspanel-climate-card-editor', NSPanelClimateCardEditor);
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
