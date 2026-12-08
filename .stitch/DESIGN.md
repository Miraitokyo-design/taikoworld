---
name: Taiko World — Translucent Washi · Sumi · Shu
colors:
  surface: '#fcf9f2'
  surface-bright: '#fcf9f2'
  surface-dim: '#dcdad3'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3ec'
  surface-container: '#f0eee7'
  surface-container-high: '#ebe8e1'
  surface-container-highest: '#e5e2db'
  surface-variant: '#e5e2db'
  background: '#fcf9f2'
  on-surface: '#1c1c18'
  on-surface-variant: '#59413d'
  on-background: '#1c1c18'
  inverse-surface: '#31312c'
  inverse-on-surface: '#f3f0ea'
  outline: '#8d706b'
  outline-variant: '#e1bfb9'
  stone-utility: '#d0cac0'
  surface-tint: '#b02d1c'
  primary: '#a62515'
  on-primary: '#ffffff'
  primary-container: '#c83e2b'
  on-primary-container: '#fff0ee'
  primary-fixed: '#ffdad4'
  primary-fixed-dim: '#ffb4a7'
  on-primary-fixed: '#400200'
  on-primary-fixed-variant: '#8e1306'
  secondary: '#056a61'
  on-secondary: '#ffffff'
  secondary-container: '#9eefe2'
  on-secondary-container: '#106f65'
  secondary-fixed: '#a0f1e5'
  secondary-fixed-dim: '#85d5c9'
  on-secondary-fixed: '#00201c'
  on-secondary-fixed-variant: '#005049'
  tertiary: '#81481b'
  on-tertiary: '#ffffff'
  tertiary-container: '#9e6031'
  on-tertiary-container: '#fff1e9'
  tertiary-fixed: '#ffdcc6'
  tertiary-fixed-dim: '#ffb784'
  on-tertiary-fixed: '#301400'
  on-tertiary-fixed-variant: '#6d390c'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
typography:
  display-xl:
    fontFamily: Noto Sans, Noto Sans JP, Noto Sans KR, Apple SD Gothic Neo, Pretendard, sans-serif
    fontSize: 24px
    fontWeight: '800'
    lineHeight: 30px
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Noto Sans, Noto Sans JP, Noto Sans KR, Apple SD Gothic Neo, Pretendard, sans-serif
    fontSize: 18px
    fontWeight: '800'
    lineHeight: 24px
    letterSpacing: -0.015em
  title-md:
    fontFamily: Noto Sans, Noto Sans JP, Noto Sans KR, Apple SD Gothic Neo, Pretendard, sans-serif
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 22px
    letterSpacing: -0.01em
  body-base:
    fontFamily: Noto Sans, Noto Sans JP, Noto Sans KR, Apple SD Gothic Neo, Pretendard, sans-serif
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 22px
    letterSpacing: '0'
  label-sm:
    fontFamily: Noto Sans, Noto Sans JP, Noto Sans KR, Apple SD Gothic Neo, Pretendard, sans-serif
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: '0'
  caption-mono:
    fontFamily: JetBrains Mono, SFMono-Regular, ui-monospace, Menlo, Monaco, monospace
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 20px
  xl: 24px
  margin-mobile: 12px
  margin-desktop: 16px
---

# Design System: Taiko World — Translucent Washi · Sumi · Shu
**Project ID:** `16721762659476191886`  
**Design System Asset:** `assets/7290383213697930064`

## 1. Visual Theme & Atmosphere
Taiko World's refined interface uses an **Airy Translucent Frosted Washi Glass ("Washi · Sumi · Shu" / 和紙 · 墨 · 朱)** visual language floating gently over a sunlit, diorama-like 3D floating island plaza. Because the 3D taiko park—where stylized animal drummers stroll, gather into circles, and play traditional drums—remains the living centerpiece, the 2D UI stays light, breathable, and translucent rather than opaque or boxed-in.

Compared to earlier solid cream paper cards with rigid borders, the finalized Stitch system softens every surface layer:
- **Frosted Translucent Washi Shells**: Outer modals, compact entry cards, and world-edge HUD pills sit on warm washi cream (`#fcf9f2`) at **60%–65% opacity** paired with `12px` backdrop blur (`backdrop-blur-md`) and **no harsh outer borders**, letting ambient sky and greenery glow softly behind every panel.
- **Borderless Diffused Elevation**: Inner content cards use translucent crisp ivory (`#ffffff` at **65%–75% opacity**) separated by whisper-soft drop shadows rather than dark 1.5px outlines.
- **Ultra-Soft Pillowy Geometry & Stone Pebble Utility Controls**: Modals and nested cards adopt generous `24px` (`rounded-3xl`) corners, rows and primary actions take full pill shapes (`9999px`), and every modal header anchors tactile **Stone Pebble (`#d0cac0`)** circular `←` and `✕` utility buttons.

## 2. Color Palette & Roles

### Frosted Surfaces & Layered Canvas
- **Warm Washi Canvas (`#fcf9f2`)**: Base warm paper hue used across all overlays, fallbacks, and text-contrast pairing (`--stitch-surface`).
- **Frosted Washi Modal Glass (`rgba(252, 249, 242, 0.60)` – `0.65`)**: Primary translucent backdrop for Landing (`60%`), Exploration HUD pills (`60%`), Integrated Menu (`60%`), and Content Modals (`65%`) with `12px` blur (`--stitch-surface-glass`).
- **Elevated Sticky Header & Bottom-Sheet Washi (`rgba(252, 249, 242, 0.80)` – `0.95`)**: Higher-opacity frosted rice-paper for Solo Taiko Play controls (`80%`), Schedule Detail Sheet (`95%`), and Character Customizer drawer (`80%–95%`).
- **Translucent Ivory Card (`rgba(255, 255, 255, 0.65)` – `0.75`)**: Nested list items, schedule cards, circle links, member directory tiles, and detail wells lifted lightly above frosted modal shells.
- **Soft Washi Track (`#f6f3ec`)**: Recessed pill-switch tracks (Language Switcher, Taiko Guide tabs, Song Book tabs, Quote Bubble, QR preview wells) (`--stitch-surface-low`).
- **Warm Parchment Well (`#f0eee7` – `#ebe8e1`)**: Score matrix headers, secondary pill backgrounds, and subtle pressed states (`--stitch-surface-container`, `--stitch-surface-high`).
- **Stone Pebble Utility (`#d0cac0`)**: Signature muted warm-stone fill for circular header back (`←`), close (`✕`), and modal dismiss buttons across Menu, Directory, Song Book, Circle Info, Guide, Schedule, and Member Profile.
- **Warm Sunlit Backdrop Scrim**: Soft warm veil (`rgba(252, 249, 242, 0.30)`) behind the Entry Landing card; warm charcoal veil (`rgba(28, 28, 24, 0.35)` with `2px–3px` blur) behind full modals so center cards stay crisp over sunlit 3D scenery.

### Accents & Semantic Tints
- **Deep Lacquer Vermilion Primary (`#a62515`)**: Primary CTA fill (Landing "ワールドに入る", Active Tab Indicators, Character Selector active chips, Calendar selected day emphasis, Menu active borders) (`--stitch-primary`).
- **Taiko Vermilion Container (`#c83e2b`)**: Active segmented pill fills (Language Toggle, Song Book & Guide tabs), primary hover states, Join Ensemble `[E]` button, Vermilion range slider thumbs, and Strong Hit `"ドン"` highlights (`--stitch-primary-container`).
- **Blushed Shu Wash (`#ffdad4`, `60%–70%` wash, ink `#8e1306`)**: Soft tinted icon tiles, Landing Taiko Emblem well, `転太鼓舞` badge pills, round `[i]` info trigger, and Strong Hit `"ド"` matrix cells (`--stitch-primary-fixed`).
- **Tsurukame Verdigris Teal (`#056a61`)**: Secondary circle identity (`鶴亀会`), Rim Hit `"カッ"` accent labels, and harmonious cool contrast (`--stitch-secondary`).
- **Mint Jade Container (`#9eefe2` / `#a0f1e5`, ink `#106f65`)**: Audio `ON` pills, `"中級"` difficulty badges, `"● クリスマス"` theme badge, Rim Hit `"カ"` matrix cells, `"沖"` favorite instrument chip, and `鶴亀会` member card accents (`--stitch-secondary-container`, `--stitch-secondary-fixed`).
- **Warm Cedar Ochre (`#81481b`)**: Heritage wood warmth for Song Book icon tiles and secondary links (`--stitch-tertiary`).
- **Apricot Wood Wash (`#ffdcc6`, `60%–70%` wash, ink `#6d390c`)**: Instrument tags (`沖`, `尺4`, `締`, `チャッパ`), song skill chips on Member Profile cards, and `"ツ"` kakegoe/roll matrix beats (`--stitch-tertiary-fixed`).

### Ink, Outlines & Functional Contrast
- **Deep Sumi Ink (`#1c1c18`)**: Primary headings, modal titles, member nicknames, primary button text on neutral surfaces, and active tab typography (`--stitch-on-surface`).
- **Warm Espresso Ink (`#59413d`)**: Subtitles, schedule locations, descriptions, inactive tab labels, and helper hints (`--stitch-on-surface-variant`).
- **Soft Clay Outline (`#8d706b`)**: Subtle secondary strokes, scrollbar thumbs (`rgba(141, 112, 107, 0.28)`), and structural accents (`--stitch-outline`).
- **Rose Parchment Hairline (`#e1bfb9`)**: Used sparingly (`50%–80%` opacity) for QR frame outlines, inner matrix grid dividers, and group-ring borders (`--stitch-outline-variant`).
- **Inverse Toast Surface (`#31312c` fill / `#f3f0ea` text)**: Floating confirmation pill toasts (`"メニューに戻ります"`, `"@tentaikomai のQRコード"`).

## 3. Typography Rules

### Font Families & Web-Safe Performance
The system pairs **Noto Sans / Noto Sans JP** (with system CJK fallbacks `Apple SD Gothic Neo`, `Pretendard`, `Noto Sans KR` to preserve mobile first-load performance) for Japanese (`ja`) and Korean (`ko`) UI clarity, alongside **JetBrains Mono** (`SFMono-Regular`, `ui-monospace` fallback) for numeric stats and keyboard caps:
- **Display Hero (`24px`, Weight `800`, Line-height `1.25`, Tracking `-0.025em`)**: Landing welcome title (`"太鼓を叩いてみよう！"`), Solo `"ドン！"` feedback, Member Profile nickname (`"どん"`).
- **Modal Headline (`18px`, Weight `800`, Line-height `1.3`, Tracking `-0.015em`)**: Sticky modal titles (`"メニュー"`, `"サークルメンバー"`, `"楽曲紹介・パート譜"`, `"演奏スケジュール"`, `"転太鼓舞 · Taiko"`, `"和太鼓の種類 · 地域団体"`).
- **Card / Section Title (`15px–16px`, Weight `700`–`800`, Line-height `1.35`)**: Menu row labels, Song titles (`"響宴"`), Instrument names (`"長胴太鼓"`), Customizer drawer title (`"キャラクターきせかえ"`).
- **Body Copy (`13px–14px`, Weight `500`, Line-height `1.55–1.6`)**: Intro copy, event descriptions, profile traits, and instrument notes.
- **Compact Tags & Tabs (`11px–12px`, Weight `600`–`700`)**: Pill switch tabs, instrument chips, badge labels, calendar month headers.
- **Monospace Keycaps & Metrics (`10px–11px`, `JetBrains Mono`, `tabular-nums`)**: `[E]`, `Space`, `(F/J)`, `(D/K)`, `90%`, `85%`, `62`, `50`, `BPM 128`, calendar day cells (`1–31`), and event shortcut dates (`12/20`).

### Over-3D Readability Halo (`.text-halo-washi`)
Floating hit prompts or labels positioned directly above bright 3D terrain use a multi-directional soft cream halo shadow (`0 0 8px rgba(252, 249, 242, 0.9), 0 1px 3px rgba(28, 28, 24, 0.25)`) so ink text remains crisp over grass, wood, or sky.

## 4. Component Stylings

### Modal Shells & Floating Sticky Headers
- **Borderless Frosted Shell**: Centered `24px`-rounded (`rounded-3xl`) frosted container (`bg-surface/65`, `backdrop-blur-md`, `shadow-lg` or `shadow-2xl`), capped at `max-h-[88vh–92vh]` with a slender `.washi-scroll` body (`5px` scrollbar width).
- **Rounded Sticky Header (`header.sticky`)**: Docked cleanly at top with matching `24px` corners and soft drop shadow (`shadow-md`). Features an optional vermilion accent pill/dot beside the title on left and **circular Stone Pebble (`#d0cac0`) `←` and `✕` utility buttons** on right (`32px–36px` hit target, tactile `active:scale-95`).

### Buttons & Interactive Pills
- **Primary Vermilion Pill CTA**: Full pill (`9999px`), Deep Vermilion (`#a62515` -> hover `#c83e2b`), crisp `#ffffff` bold text (`14px`), warm colored drop shadow, `scale(0.95)` active press feedback.
- **Menu Action Pill Row**: Full-width rounded pill or `24px` translucent ivory row (`bg-white/75` / `rounded-full` or `rounded-3xl`), `36px` soft-tinted `10px–12px` rounded square icon badge on left, bold Sumi label, and subtle chevron `>` or external arrow `↗` on right.
- **Segmented Pill Switcher**: Two-option capsule inside a recessed `#f6f3ec` pill well (`padding: 4px`); active tab takes `#c83e2b` fill with `#fff0ee` bold text and `shadow-sm` (used in Landing `日本語 / 한국어`, Song Book `収録曲スコア (9) / オリジナル作曲`, Taiko Guide `和太鼓の種類 / 地域団体`).
- **Floating World-Edge HUD Pills**: Translucent `60%` washi capsules (`rounded-full`, `backdrop-blur-md`, `shadow-md`) pinned tightly to viewport corners (`メニュー`, `12/20 冬フェス太鼓演奏`, Sound button, Bottom `きせかえ` vermilion pill & `サークル案内` washi pill).

### Visual & Tactile Form Controls
- **Circular Flag & Environment Selectors (Menu Modal)**: Circular `36px–44px` visual badges (Country flags for `言語`, illustrated circular sky/snow/festival thumbnails for `背景`) highlighted by a `2px solid #a62515` active ring, paired inline with a compact mint-teal status pill (`● クリスマス`).
- **Dual-Channel Audio Controls (Menu Modal)**: Recessed translucent cards (`bg-surface-container-low/75`) pairing `"自分の演奏音"` / `"NPCの合奏音"` labels with Mint Jade (`#9eefe2`) `ON` status pills, `#c83e2b` range thumbs, and right-aligned monospace percentage values (`90%`, `85%`).
- **Compact Bottom-Sheet Sliders (Character Customizer)**: Label on left, native range track with vermilion thumb in center, tabular numeric value (`62`, `50`) on right inside recessed `rounded-2xl` wells.

### Cards, Accent Stripes & Grids
- **Accent-Stripe Instrument Cards (Taiko Guide)**: Translucent ivory `24px` cards featuring a `4px` vertical colored left accent bar matching each instrument's voice (`#a62515` 長胴, `#056a61` 担ぎ桶, `#81481b` 締, `#c83e2b` チャッパ), compact `"🔊 音を聴く"` blush-shu pill button, and `構え` + musical role chips.
- **3-Column Member Directory Grid & Privacy Rule**: `3 × N` responsive grid of `24px` translucent ivory cards centered around circular framed portraits. **Strict Privacy Rule**: Portraits MUST always be stylized 3D/2D animal mascot illustrations (rabbit for `転太鼓舞`, turtle for `鶴亀会`) with nicknames only—never real human names or photos. Cards show group-colored avatar rings and compact group badges (`転太鼓舞` blush / `鶴亀会` mint).
- **Member Profile Card (`max-width: 390px`)**: Large circular animal portrait top-center, `"🐰 転太鼓舞 · 沖"` pill badge, bold nickname (`"どん"`), metadata (`"太鼓歴3年 / 造形大3年"`), inset `#f6f3ec` quote bubble with subtle quotation marks, 4 clean key-value rows (`性格`, `特徴`, `好きな太鼓`, `演奏できる曲` with wrapping apricot song chips), and subtle footer `E / ESC で閉じる` + Stone Pebble `閉じる` button.

### Domain-Specific Interactive Patterns
- **Ensemble Join Bar & Song Info Popover (`Mobile Exploration HUD`)**: Floating bottom-center frosted washi capsule showing `"♪ 響宴"`, `"● 合奏中！"` blush badge, circular `[i]` toggle, and vermilion `"参加 [E]"` pill. Expanding `[i]` floats a matching `rounded-3xl` song card directly above with song summary, `BPM 128 · 中級` metadata, and 4 apricot instrument chips (`沖`, `尺4`, `締`, `チャッパ`).
- **Unobstructed Solo Taiko Semicircle Overlay**: Minimalist HUD that strips away top title bars and heavy boxes so the upper **65%–70%** of the 3D drum scene stays completely open. Two compact floating pills (`"ドン (F/J) · カッ (D/K)"` and `"戻る Space"`) hover cleanly just above a rich bottom-docked wooden/parchment semicircular drum pad (`カッ` outer rim & large center `"ドン！"` strike zone).
- **Multi-Layer 4-Part Beat Score Matrix (`Song Book`)**: Compact 8-beat grid divided cleanly into `1·2·3·4 | 5·6·7·8` inside a `#f6f3ec` container. Instrument labels (`沖`, `尺4`, `締`, `チャッパ`) include compact volume toggles on left; square/rounded beat tiles color-code syllables (`ド` in `#ffdad4`, `カ` in `#9eefe2`, `ツ` in `#ffdcc6`, rests `"·"` muted) with a crisp `#c83e2b` border highlight on the active playback column.
- **Split 3D Preview + Bottom-Sheet Drawer (`Character Customizer`)**: Top transparent stage keeps `"↺ 左 / 正面 / 右 ↻"` and `"演奏ポーズ"` floating pills at the top edge, reserving the middle viewport for the live 3D character while docking a translucent `rounded-t-3xl` customization drawer below with drag handle, `"ランダム"` pill, 5 category pills (`団体 / 顔 / ヘア / 装飾 / 太鼓`), and 4-column option chips.

## 5. Layout Principles

### Viewport & Layer Hierarchy
- **Layer 0 (`z-index: 0`)**: Full-bleed `100vw × 100dvh` WebGL 3D `<Canvas>` (`overflow: hidden`).
- **Layer 1 (`z-index: 20–35`)**: Translucent edge HUD pills, schedule banner, ensemble bar, and virtual joystick (`data-ui-interactive="true"` + `stopPropagation()` so HUD taps never trigger unintended 3D movement).
- **Layer 2 (`z-index: 40+`)**: Warm scrim + centered frosted modals or docked bottom sheets with `touch-action: pan-y` inside `.washi-scroll` containers.

### Container Widths & Spacing Rhythm
- Built on a `4px` spatial unit (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`):
  - **Entry Landing Card**: Compact `max-width: 300px`, `24px` padding (`max(20px)` outer margin).
  - **Member Profile Card**: Focused `max-width: 390px`, `20px` padding.
  - **Standard Modals (Menu, Guide, Circle Info, Schedule, Directory, Song Book)**: `max-width: 420px–448px` (`max-w-md`), `16px` mobile screen margin, `12px–16px` vertical card gaps.
  - **Touch Ergonomics**: Interactive pills, close circles, and drum zones maintain `32px–48px+` touch targets with `12px` mobile viewport edge clearances.

## 6. Screen-by-Screen Implementation Reference (All 11 Synced Screens)

| # | Screen Title | Synced Stitch Design | Target React Component | Key User-Edited Visual Signature |
|---|---|---|---|---|
| 1 | Mobile Entry Landing | [mobile-landing-overlay.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-landing-overlay.html) | `LandingOverlay.tsx` (**Applied**) | Compact `300px` `60%` frosted card, `日本語/한국어` pill switch, Taiko SVG emblem, single title `"太鼓を叩いてみよう！"`, full-pill CTA, speaker icon note |
| 2 | Mobile Exploration HUD | [mobile-exploration-hud.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-exploration-hud.html) | `App.tsx`, `SoundControl.tsx`, `ScheduleBanner.tsx` | Corner `60%` glass pills, bottom-center Song Info Popover (`♪ 響宴`, 4 instrument chips) stacked above Ensemble Join Pill, vermilion `"きせかえ"` & glass `"サークル案内"` edge pills |
| 3 | Mobile Integrated Menu Modal | [mobile-menu-modal.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-menu-modal.html) | `MenuModal.tsx` | Frosted `60%` `rounded-3xl` shell, vermilion title dot + `#d0cac0` `✕`, 5 pill-row links, circular flag & background theme selectors + `"● クリスマス"` pill, dual `ON` audio sliders |
| 4 | Mobile Solo Taiko Practice | [mobile-taiko-play-overlay.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-taiko-play-overlay.html) | `TaikoPlayOverlay.tsx` | Top UI stripped completely for clear 3D view; floating `ドン (F/J) · カッ (D/K)` and `戻る [Space]` pills above bottom semicircle drum pad |
| 5 | Mobile Character Customization | [mobile-character-customizer.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-character-customizer.html) | `CharacterCustomizerPanel.tsx` | Transparent 3D top viewport with `↺ 左 / 正面 / 右 ↻` & `演奏ポーズ` pills; bottom sheet drawer with `"ランダム"`, `#d0cac0` `✕`, 5 tabs, 4-col chips, sliders |
| 6 | Mobile Circle Member Directory | [mobile-member-directory.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-member-directory.html) | `MemberDirectoryModal.tsx` | Sticky header with `#d0cac0` `←` / `✕`; 3-column grid of translucent ivory cards, animal mascot portraits + group ring & badge (`転太鼓舞` / `鶴亀会`) |
| 7 | Mobile Song Book & Multi-Layer Score | [mobile-song-book.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-song-book.html) | `SongBookModal.tsx` | `収録曲スコア (9) / オリジナル作曲` pill tabs, song chips, `"▶ パート譜を再生"` full-pill CTA, 4-track (`沖/尺4/締/チャッパ`) 8-beat colored matrix |
| 8 | Mobile Performance Schedule Calendar | [mobile-schedule-calendar.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-schedule-calendar.html) | `ScheduleCalendarModal.tsx` | Monthly grid (`日` red, `土` teal, active `#a62515` circle), selected event detail card (`開催予定`, time/location icons), shortcut pill list with date badges |
| 9 | Mobile Circle Introduction & QR | [mobile-circle-info.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-circle-info.html) | `CircleInfoModal.tsx` | Vermilion dot title + `#d0cac0` `←` / `✕`, intro card, `"定期練習"` schedule pill, 2-col QR card grid (`Instagram` / `Taiko World`), 3 tinted-icon `rounded-3xl` action links |
| 10 | Mobile Taiko Encyclopedia & Local Groups | [mobile-taiko-guide.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-taiko-guide.html) | `TaikoGuideModal.tsx` | `和太鼓の種類 / 地域団体` pill switch; `24px` ivory instrument cards with `4px` colored left bar, `"🔊 音を聴く"` pill button, stance & role tags |
| 11 | Mobile Member Profile Card | [mobile-member-profile.html](file:///Users/jin/Desktop/PROJECTs/03TAIKO/taikoworld/.stitch/designs/mobile-member-profile.html) | `MemberProfileModal.tsx` | `390px` frosted modal, `#d0cac0` `✕`, circular animal portrait + `"🐰 転太鼓舞 · 沖"` badge, quote bubble, 4 clean rows (`性格/特徴/好きな太鼓/演奏できる曲`), `E / ESC` hint + `#d0cac0` `閉じる` pill |

## 7. Design System Notes for Future Prompts & Code Sync

### Prompting Stitch for Consistent Extensions
When generating desktop variants or new sub-tabs (such as the `地域団体` tab in Taiko Guide or `オリジナル作曲` tab in Song Book), attach `designSystem: "assets/7290383213697930064"` and describe only **layout, content, and interaction**—avoiding raw hex codes in the generation prompt itself while relying on the `Translucent Washi · Sumi · Shu` system:
- Frosted `60%–65%` translucent warm rice-paper shells with backdrop blur and borderless diffused shadows
- Nested `65%–75%` translucent ivory cards with `24px` soft corners and full-pill actions
- Stone Pebble circular utility buttons (`←` and `✕`) anchored cleanly in sticky headers
- Bilingual Japanese (`ja`) / Korean (`ko`) label roominess inside narrow mobile capsules

### Mapping Tokens in Codebase (`src/styles/tokens.css`)
React components in `src/components/ui/` avoid Tailwind runtime bloat by mapping these Stitch tokens directly to semantic `--stitch-*` CSS custom properties in `src/styles/tokens.css`:
- `--stitch-surface-glass` (`rgba(252, 249, 242, 0.6)`) / `--stitch-surface-glass-strong` (`rgba(252, 249, 242, 0.92)`)
- `--stitch-primary` (`#a62515`) / `--stitch-primary-container` (`#c83e2b`) / `--stitch-primary-fixed` (`#ffdad4`)
- `--stitch-secondary` (`#056a61`) / `--stitch-secondary-container` (`#9eefe2`)
- `--stitch-tertiary` (`#81481b`) / `--stitch-tertiary-fixed` (`#ffdcc6`)
- Stone Pebble utility button tone `#d0cac0` for consistent `←` / `✕` / `閉じる` controls across every upcoming modal update.
