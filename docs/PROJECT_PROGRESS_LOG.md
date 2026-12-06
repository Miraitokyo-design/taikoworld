# Taiko World (`P.Taiko`) 프로젝트 진행 현황 & 날짜별 개발 로그

> 최종 정리일: `2026-12-06`
> 이 문서는 Google Gemini 등 AI 분석 도구에 프로젝트 전체 맥락과 개발 진행 상태를 전달하기 위해 날짜별 이력, 현재 코드/데이터/에셋 현황, 남은 과제를 구조화한 요약 문서입니다.

---

## 1. 프로젝트 개요
- **프로젝트명**: Taiko World (`P.Taiko`)
- **목적**: 타이코(和太鼓) 서클(`転太鼓舞` · `鶴亀会`)을 3D 가상 광장에서 체험·소개하는 모바일 친화적 웹 애플리케이션
- **기술 스택**:
  - **프론트엔드 / 3D**: Vite + TypeScript + React / Three.js + `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing`
  - **오디오**: Web Audio API (`src/systems/audioManager.ts`, 사전 디코딩 + 합성음 폴백)
  - **배포**: Vercel (GitHub 연동 자동 배포, `vercel.json`)
- **핵심 아키텍처 원칙**:
  1. **데이터와 코드 분리**: 공간·악기·멤버·곡·테마·다국어를 `src/data/*.json` 및 `src/locales/*.json`에 정의하고, Google Sheets CSV 실시간 로더(`scheduleSheetLoader.ts`, `memberSheetLoader.ts`)와 연동
  2. **5-레이어 모듈식 캐릭터**: 단체별 종족 바디 + 공통 하피 + 2D `CanvasTexture` 얼굴 + 헤어 + 장착 악기
  3. **모바일 경량 최적화**: 2D 원형 경계·장애물 충돌 처리(`collision.ts`), 첫 로딩 10MB 이하 예산, Draco + WebP GLB, 실시간 Shadow Map 대신 블롭 그림자 + GPU 프레넬 림라이트(`rimLight.ts`)
  4. **이중 언어(일본어/한국어) 지원**: `I18nContext.tsx` + `localizeData.ts` + `npm run i18n:review` 자동 검수 (`docs/TRANSLATION_REVIEW.md`)

---

## 2. 날짜별 주요 작업 이력 (`2026-11-20` ~ `2026-12-06`)

### `2026-11-20` (Day 1) — 프로젝트 초기 세팅 & 3D 프로토타입
- `bc94c3d` `feat: 프로젝트 초기 세팅 및 잔디 광장 3D 프로토타입 구성`
  - Vite + React + Three.js(R3F) 초기 환경 구축, 원형 잔디 광장 프로토타입 구성
  - 기획서(`TAIKO_WORLD_PLAN.md`) 및 AI 협업 규칙(`AGENTS.md`) 작성

### `2026-11-21` (Day 2) — 이동·연주·일정·NPC·악보·배포 파이프라인 완성
- `7a851ab` `feat: 게스트 이동(모바일 플로팅 조이스틱, PC WASD/클릭) 및 2D 충돌 처리 구현`
  - 모바일 가상 조이스틱(`VirtualJoystick.tsx`), PC WASD/바닥 클릭 이동(`DestinationMarker.tsx`), 2D 충돌 처리(`collision.ts`) 구현
- `e70176e` `feat: 입장 화면 오디오 활성화 및 타이코 연주 모드(돈/카) 구현`
  - 첫 터치 오디오 언락(`LandingOverlay.tsx`, `audioManager.ts`) 및 수동 연주 UI(`TaikoPlayOverlay.tsx`) 구현
- `d8655c7` `chore: Cloudflare Pages 배포 준비(청크 분리, OG 태그, 파비콘, README)`
- `111b55f` `chore: 배포 환경을 Cloudflare Pages에서 Vercel로 변경` (`vercel.json` 추가)
- `9bcf94a`, `4064211`: 상단 연주 일정 배너(`ScheduleBanner.tsx`), 월간 캘린더(`ScheduleCalendarModal.tsx`), Google Sheets 실시간 CSV 연동(`scheduleSheetLoader.ts`), 서클 소개 모달(`CircleInfoModal.tsx`) 구현
- `f98d599`: 로드맵 2단계 핵심 시스템 완성 — 모듈식 NPC 상태머신(`npcStateMachine.ts`), `!` 말풍선, 추임새, 멤버 프로필 카드(`MemberProfileModal.tsx`)
- `0d3bc0d`, `e1aab6c`: 멀티 레이어 타이코 악보·직접 작곡 스튜디오(`SongBookModal.tsx`), 지역 단체 아지트(`GroupHideout`, `E`키 연동), 레이어 볼륨·강약 작곡, 소리 세분화 및 연주 시 배경음 자동 덕킹(20%) 구현
- `6183d3b`: 에셋 모듈화 가이드(`docs/ASSET_MODULAR_GUIDE.md`) 및 최적화 설계 문서 추가

### `2026-11-22` (Day 3) — 캐릭터 커스터마이징·스킨드 GLB 로더·시즌 테마 엔진
- `ebf5035`: 캐릭터 5-레이어 모듈화, Google Sheets 멤버 연동(`memberSheetLoader.ts`), `[🎨 꾸미기]` 패널(`CharacterCustomizerPanel.tsx`), 운영자 일괄 시즌 테마 엔진 구현
- `71ca664`: 스킨드 GLB 캐릭터 로더 완성 (`SkinnedCharacterGlb.tsx` — `SkeletonUtils.clone` + 애니메이션 크로스페이드 + 소켓/얼굴 자동 연결)
- `cf0d8c4`: 기본 배경 테마 4종(잔디 공원·연습실·눈오는 들판·노을 광장), 멤버 도감 그리드, 피리 11음계(`ド~ソ↑`), 볼륨 슬라이더, NPC 근접 고개돌림/감속 구현
- `db37ed6`, `d9673d9`: NPC 합주 난입 참가(`E`키)·즉석 연주/추임새, 인스타/사이트 QR 2열 배치, 16마디 크리스마스 캐롤 6중주 편곡(`song_carol_taiko`), 문구 통합(`siteTexts.json`)

### `2026-11-23` (Day 4) — 첫 실제 Blender 3D 에셋 연동
- `03fcd31` `feat: 토끼 3D 캐릭터 GLB(바디·하피·하치마키) 및 걷기 모션 연동`
- `ebae13e` `feat: 나가도 타이코 3D(2배 확대)·하피 텍스처 적용 및 기획서·에셋가이드 정비`

### `2026-11-26` (Day 5) — 일본어/한국어 다국어 전환 & 경량 림라이트
- `48e2669` `feat: 일본어/한국어 다국어 전환, NPC 속도 0.8배, 머리띠 경량화 및 경량 림라이트 적용`
  - 실시간 한/일 언어 전환(`I18nContext.tsx`, `localizeData.ts`, `src/locales/*.json`) 및 번역 검수 스크립트(`scripts/export-i18n-review.mjs`) 추가
  - `hair_hachimaki.glb` 용량 경량화(`368KB → 100KB`), GPU 셰이더 기반 프레넬 림라이트(`src/utils/rimLight.ts`) 적용
- `191ebc1` `docs: Taiko World 발전 과정 v1~v7 비교 스크린샷 및 변천사 기록 추가` (`docs/history/README.md`)

### `2026-11-30` (Day 6) — 플로팅 아일랜드 개편·후처리·멤버/곡 시트 동기화
- `a35aebe` `feat: 플로팅 아일랜드 월드 개편, 존 합주·크리스마스 조명/트리·후처리 및 멤버·곡 시트 동기화`
  - 플로팅 아일랜드형 월드 공간 개편 및 존(Zone) 기반 합주 배치
  - 크리스마스 트리 3D(`prop_xmas_tree.glb`), 포인트 조명 3종, 볼륨 빛기둥(`VolumetricLightBeams.tsx`), 후처리(`WorldPostProcessing.tsx` — DoF/Bloom/Vignette/ACES ToneMapping) 추가
  - Google Sheets 기반 멤버(초기 10명) 및 연주 가능 곡 데이터베이스 동기화

### `2026-12-05` ~ `2026-12-06` (현재 미커밋 작업) — UI 리디자인·신규 악기 GLB·체험존/재질 정비
- **NPC 확장 & 다국어 보완**:
  - 월드 NPC를 12명으로 확대 반영 및 `members.json` 멤버 소개 한/일 다국어 분리, `memberSheetLoader.ts` 개선
- **UI 디자인 시스템 개선**:
  - `src/styles/` 기반 디자인 토큰 도입, 불필요한 알약 배지·이모지 정리 및 모달·패널·오버레이 전반 UI 리디자인 (기존 폰트 유지)
- **신규 악기 GLB 5종 반영 (`public/models/instruments/`)**:
  - `inst_shaku_2.glb`, `inst_shaku_4.glb`, `inst_oki.glb`, `inst_shime.glb`, `stand_shime.glb` 추가 반영
- **악기 체계 정리 & 장착형 vs 체험존 거치형 분리**:
  - 캐릭터 장착 가능 악기(`EquippedInstrumentId`)를 `shaku_2`, `shaku_4`, `shaku_6`, `oki`, `paranku`, `chappa`, `none`으로 제한
  - 받침대 거치형 타이코(`大`, `中`, `締め`, `平`)는 왼편 체험존(`instruments.json`)에 배치해 직접 다가가 연주할 수 있도록 분리 (기존 임시 큐브 `zonePlaceholders` 제거, `樽太鼓`는 체험존 배치에서 임시 제외)
  - `shaku_5`, 별도 악기명 `担ぎ(katsugi)` 제거 및 `エイサー`는 도감 설명 문구에만 남겨 모델/트랙/상호작용을 `oki`로 통일 (지원 트랙 `18종 → 15종`)
- **오키(`沖`) · 시메(`締め`) 과발광(하얗게 타는 현상) 수정**:
  - `GlbModel.tsx`에서 `metalnessMap`을 가진 재질에 `RoomEnvironment` 반사맵이 잘못 붙어 `Bloom` 임계값(`0.95`)을 넘기던 현상 해결 (단색 금속 오너먼트는 반사맵 유지, `metalnessMap` 재질은 `envMap` 제외 및 `metalness` 상한 `0.45` 적용)

---

## 3. 현재 에셋 & 데이터 파일 현황

### 3D 모델 (`public/models/`)
- **캐릭터 (`public/models/characters/`)**:
  - `char_body_rabbit.glb`, `char_happi_base.glb`, `char_rabbit_walk_full.glb`, `hair_hachimaki.glb`
- **악기 & 받침대 (`public/models/instruments/`)**:
  - `inst_shaku_2.glb`, `inst_shaku_4.glb`, `inst_shaku_6.glb`, `inst_oki.glb`
  - `inst_shime.glb`, `stand_shime.glb`, `inst_taiko_nagado.glb`, `stand_oosueashi.glb`
- **테마 소품 (`public/models/themes/`)**:
  - `prop_xmas_tree.glb`

### 데이터 & 다국어 (`src/data/`, `src/locales/`)
- **데이터 JSON**: `circle.json`, `groups.json`, `instruments.json`, `members.json`, `schedule.json`, `siteTexts.json`, `songs.json`, `spaces.json`, `taikoGuide.json`, `taikoTracks.json`, `themes.json`, `worldEnvironments.json`
- **다국어 JSON**: `content.json`, `taikoGuide.json`, `ui.json` (총 `426`개 항목, `npm run i18n:review` 기준 누락 `0`건)

---

## 4. 현재 남은 주요 과제 (Next Roadmap)
1. **미커밋 작업 검수 & 배포**: 현재 로컬 수정 내역 실기 확인 후 Git 커밋 및 Vercel 프로덕션 배포
2. **체험존 및 손 악기 3D 에셋 추가 제작/교체**:
   - 체험존 거치형: `inst_chu.glb` (`中太鼓`), `inst_odaiko.glb` (`大太鼓` 전용), `inst_hira.glb` (`平太鼓`)
   - 캐릭터 장착용: `inst_paranku.glb`, `inst_chappa.glb` 등
   - 캐릭터 바디·모션: 토끼 연주 모션(`play_strong`, `play_weak`), `鶴亀会` 거북이 바디(`char_body_turtle.glb`), 추가 헤어 파츠
   - 공간·랜드마크: 원형 잔디 공원(`space_park_grass.glb`), 단체 아지트 2종(`hideout_tentaikomai.glb`, `hideout_tsurukamekai.glb`)
3. **실제 콘텐츠 마감**: 실제 타이코 타격음 MP3 녹음본(`public/audio/taiko/`) 교체, 멤버 일러스트·QR·실제 URL 반영, 모바일 10MB 로딩 및 프레임 최종 점검
