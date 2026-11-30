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
