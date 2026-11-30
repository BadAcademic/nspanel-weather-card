# NSPanel Climate Card — дизайн

Дата: 2026-11-30
Статус: утверждён

## Задача

Вторая панель для Sonoff NSPanel 480×480: температура и влажность внутри дома по комнатам (кабинет, спальня, кухня, коридор). Формат и стиль — как у существующей `nspanel-weather-card`: тот же холст, фон, шрифт, часы и нижние кнопки. Переключение между панелями — по нижним кнопкам «Погода» / «Климат» (навигация по `path`, как уже реализовано в блоке кнопок).

## Принятые решения

| Вопрос | Решение |
|---|---|
| Архитектура | Отдельная карточка `custom:nspanel-climate-card` в том же бандле |
| Раскладка комнат | Сетка 2×2 (плитки), число колонок настраивается |
| Состав комнат | Свободный список `items` (добавить/удалить/переставить в редакторе) |
| Заголовок панели | «Климат» над сеткой, под часами; пустой `title` = локализованный |
| Навигация | Погода: `active_path: /nspanel/weather`, кнопка «Климат» → `/nspanel/climate`; Климат: `active_path: /nspanel/climate`, кнопка «Погода» → `/nspanel/weather` |
| Часы на климат-панели | Есть, тот же блок `ClockConfig` |
| Кнопки на климат-панели | Есть, тот же блок `ButtonsConfig` |
| Источник данных | Отдельные сенсоры температуры и влажности на каждую комнату |
| Название файла бандла | Не меняется: `dist/nspanel-weather-card.js` |

## Архитектура

Оба типа карточек регистрируются в `main.ts` из одного модуля. Общие части выносятся в отдельные модули, специфичные для климата — в свои файлы.

```
src/
├─ main.ts                # регистрация nspanel-weather-card + nspanel-climate-card (и редакторов), customCards
├─ card.ts                # погодная карточка (поведение не меняется; использует panel.ts/editor-helpers.ts)
├─ editor.ts              # погодный редактор (переводится на editor-helpers.ts)
├─ defaults.ts            # + экспорт deepMerge для обоих типов конфигов
├─ panel.ts          NEW  # общие canvas-стили и позиционирование блоков
├─ editor-helpers.ts NEW  # fireEvent, form, colorRow, section, numberField, flagField
├─ climate-card.ts   NEW  # NSPanelClimateCard: холст, часы, сетка комнат, кнопки
├─ climate-editor.ts NEW  # редактор климат-панели
├─ climate-defaults.ts NEW# DEFAULT_CLIMATE_CONFIG, mergeClimateConfig
├─ blocks/
│  ├─ clock.ts            # переиспользуется как есть
│  ├─ buttons.ts          # переиспользуется как есть
│  └─ rooms.ts       NEW  # nspanel-rooms: сетка плиток комнат
├─ types.ts               # + ClimateCardConfig, ClimateBlocksConfig, RoomsConfig, RoomItem
└─ localize.ts            # + ключи RU/EN
```

Принципы:
- `NSPanelClimateCard` не наследует погодную карточку; это отдельный Lit-элемент со своим `setConfig`/`mergeClimateConfig`. Никакого общего глобального состояния.
- `panel.ts` экспортирует `panelStyles(config)` (CSS для `.card`, `.bg`, `.blk`) и `renderBlock(cfg, content)` (позиционирование `left/top/transform`). Погодная карточка переводится на них без изменения внешнего вида.
- `editor-helpers.ts` экспортирует чистые функции рендера, чтобы оба редактора не дублировали `ha-form`-обвязку.
- Каждый модуль блока регистрирует свой custom element под guard, как сейчас (`nspanel-rooms`).
- Состояние данных: `config` + `hass` через свойства; часы тикают сами; websocket-логики у климата нет.

## Схема конфига

Пустой конфиг даёт рабочую вёрстку 2×2 с четырьмя комнатами и полями «—».

```yaml
type: custom:nspanel-climate-card
width: 480
height: 480
locale: auto                 # auto | ru | en
background:
  image: ""
  color: "#101418"
  opacity: 1
font:
  family: "Roboto, sans-serif"
  custom_font_url: ""
  color: "#ffffff"
blocks:
  clock:                     # ClockConfig, поля и дефолты как у погодной карточки
    enabled: true
    x: 24
    y: 16
    show_time: true
    show_date: true
    show_weekday: true
    time_size: 72
    date_size: 18
    time_weight: 300
    align: left
    color: ""
  rooms:
    enabled: true
    x: 24
    y: 118
    width: 432               # ширина сетки
    columns: 2               # 1–4
    gap: 12                  # отступ между плитками, px
    tile_height: 112
    show_title: true
    title: ""                # пусто = локализованное «Климат»
    title_size: 22
    room_title_size: 16
    temp_size: 34
    humidity_size: 15
    show_humidity: true
    show_icon: true
    tile_color: "rgba(255,255,255,0.08)"
    color: ""                # цвет текста, пусто = font.color
    items:
      - title: Кабинет
        icon: mdi:desk
        temp_entity: sensor.study_temperature
        humidity_entity: sensor.study_humidity
        enabled: true
      - title: Спальня
        icon: mdi:bed
        temp_entity: ""
        humidity_entity: ""
        enabled: true
      - title: Кухня
        icon: mdi:silverware-fork-knife
        temp_entity: ""
        humidity_entity: ""
        enabled: true
      - title: Коридор
        icon: mdi:door
        temp_entity: ""
        humidity_entity: ""
        enabled: true
  buttons:                   # ButtonsConfig, блок переиспользуется как есть
    enabled: true
    x: 0
    y: 408
    width: 480
    height: 72
    active_path: /nspanel/climate
    color: ""
    items:
      - icon: mdi:weather-partly-cloudy
        image: ""
        label: Погода
        path: /nspanel/weather
        enabled: true
      - icon: mdi:thermostat
        image: ""
        label: Климат
        path: /nspanel/climate
        enabled: true
```

Правила:
- Неизвестные ключи игнорируются; merge глубокий, массивы `items` заменяются целиком (как у кнопок).
- Дефолтные названия комнат и кнопок — русские, как в существующих дефолтах («Погода», «Климат»); пользователь переименовывает в редакторе/YAML.
- `rooms.items` — включённые комнаты идут в сетку по порядку; `columns` задаёт число колонок, строки — по количеству.
- `rooms.title: ""` → `localize(lang, 'climate')`.
- Цвет плитки — произвольная CSS-строка (по умолчанию полупрозрачный белый), необязательный текстовый параметр.
- В погодной карточке меняются только дефолты кнопок: `active_path: /nspanel/weather`, «Климат» → `/nspanel/climate`, «Погода» → `/nspanel/weather`. Если в сохранённом YAML пути явно `""`, их нужно поправить — deep merge не перетирает явные значения.

## Компоненты

### `nspanel-rooms`
- Свойства: `config: RoomsConfig`, `hass`, `lang`.
- Разметка: необязательный заголовок, затем CSS-grid `repeat(columns, 1fr)` c `gap`.
- Плитка: строка «иконка + название», крупная температура `formatTemp(t)°`, влажность `Math.round(h)%`.
- Иконка — `<ha-icon>`; при `show_icon: false` или пустой иконке не рендерится.
- `hass`/сенсор отсутствует, state `unavailable`/`unknown`, нечисловой state → «—» в соответствующем значении (через существующий `parseNumericState`).
- Высота плитки фиксирована `tile_height`; текст не переносится на несколько строк (длинные названия обрезаются ellipsis).

### `NSPanelClimateCard` (`climate-card.ts`)
- `static getConfigElement()` → `nspanel-climate-card-editor`; `getStubConfig()` → `{ type: 'custom:nspanel-climate-card' }` — дефолты уже дают 4 комнаты.
- `setConfig` → `mergeClimateConfig` + `requestUpdate`; сеттер `hass` как у погодной карточки.
- `render`: `resolveLang`, `resolveHour12` (общий хелпер для обеих карточек), `ensureCustomFont`, `panelStyles`; блоки `clock`, `rooms`, `buttons`.
- `getCardSize(): 4`.

### Редактор (`climate-editor.ts`)
- Секции на `<details>`: «Общие» (width/height/locale), «Фон и шрифт», «Часы», «Климат», «Кнопки».
- «Климат»: enabled, X/Y, width, columns, gap, tile_height, show_title, title (text), title_size, room_title_size, temp_size, humidity_size, show_humidity, show_icon, tile_color (text), цвет блока; список комнат — на каждую `ha-form` (title, icon, temp_entity, humidity_entity, enabled) + кнопки ↑ ↓ ✕; «Добавить комнату».
- «Кнопки»: как в погодной — параметры блока, цвет, expandable-список элементов с ↑ ↓ ✕ и добавлением.
- Изменения сразу пишут в конфиг через `config-changed` (живой предпросмотр), собственного состояния нет.
- Подписи полей — новые ключи `localize.ts` (RU/EN).

## Локализация

Новые ключи в `STRINGS` (RU/EN): `climate`, `rooms`, `columns`, `gap`, `tileHeight`, `tileColor`, `showTitle`, `panelTitle`, `titleSize`, `roomTitleSize`, `humiditySize`, `roomTitle`, `roomIcon`, `roomTempEntity`, `roomHumidityEntity`, `addRoom`.
Правила выбора языка — существующие (`locale` → `hass.locale.language`, `ru*` → RU).

## Обработка ошибок

- Нет `hass` или сущности → «—» только в этом значении, остальная панель работает.
- Пустой список комнат → заголовок (если включён) и пустая сетка; ошибок нет.
- Некорректная картинка фона → цвет фона (существующий паттерн).
- Навигация по `path` — существующий механизм блока кнопок; пустой `path` = неактивная кнопка.

## Тестирование

- `tests/climate-defaults.test.ts`: дефолты пустого конфига (480×480, 4 комнаты, columns=2), глубокий merge, замена массива `items` целиком, отсутствие мутации дефолтов, неизвестные ключи.
- `tests/registration.test.ts`: `nspanel-rooms` зарегистрирован.
- `tests/localize.test.ts`: новые ключи присутствуют в обоих языках.
- DOM-рендер Lit юнит-тестами не покрываем (как раньше); проверка — dev-страница с обеими карточками и живой HA.
- Обязательные проверки: `npm run typecheck`, `npm test`, `npm run build`.

## Метаданные и документация

- `window.customCards`: вторая запись `{ type: 'nspanel-climate-card', name: 'NSPanel Climate Card', description: ..., preview: true }`.
- `hacs.json` и имя артефакта не меняются.
- README: раздел про климат-панель, пример конфига, навигация и виды дашборда; info.md — упоминание второй панели.
- `package.json` → версия 0.2.0.
- Dev: `dev/demo.ts` рендерит погодную и климат-карточку рядом, фейковые сенсоры четырёх комнат; `dev/index.html` — отдельные контейнеры для карточек и редакторов.

## Риски

- Явные `path: ""` в сохранённом конфиге пользователя не обновятся дефолтами — в README отдельная пометка.
- Фиксированные размеры плиток могут не вместить длинные названия комнат в узких колонках — ellipsis и настраиваемые размеры шрифта.
- HACS-пользователи увидят новую карточку после обновления версии — это ожидаемо и описано в README.
