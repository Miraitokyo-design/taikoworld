# Taiko World — 3D 에셋 제작 & 모듈화 구조 가이드 (Blender → Web)

이 문서는 **Blender로 3D 모델·애니메이션·텍스처를 제작할 때 바로 옆에 띄워두고 참고하는 실전 규격서**입니다.
정해진 **파일명 · Rigify 40본 이름 · 소켓 이름 · 크기(m) · UV 규칙**만 맞추면, 완성된 `.glb` / `.png` / `.mp3` 파일을 폴더에 넣는 것만으로 웹 코드(`GlbModel.tsx`, `SkinnedCharacterGlb.tsx`)가 자동으로 임시 모델을 실제 에셋으로 교체합니다.

> 전체 서비스 기획·기능·데이터 스키마·일정 로드맵은 [`../TAIKO_WORLD_PLAN.md`](../TAIKO_WORLD_PLAN.md)를, 문구·시트 수정 방법은 [`./CONTENT_EDIT_GUIDE.md`](./CONTENT_EDIT_GUIDE.md)를 참고하세요.

---

## 0. 왜 이렇게 모듈화하나요? (핵심 용어 1줄 풀이)

- **왜(Why) 5개 레이어로 나누나요?**
  NPC가 15~20명으로 늘어나고 게스트 커스터마이징과 새 단체가 추가될 때, 캐릭터를 통째로 20개 모델링하면 제작 시간도 길고 모바일 로딩 용량(10MB 예산)도 초과합니다. **공통 뼈대(Armature) + 공통 의상(法被) + 2D 얼굴 캔버스 + 소켓 부착 파츠**로 쪼개두면, 적은 에셋으로 수백 가지 조합을 10MB 안에서 부드럽게 돌릴 수 있습니다.

| 전문 용어 | 쉬운 한 줄 설명 |
| --- | --- |
| **Rigify `DEF-*` 본** | Blender의 Rigify 애드온이 생성하는 실제 변형(Deform) 뼈대(토끼 40본 · 거북이 35본). 웹으로 내보낼 때 제어용 본을 제외한 `DEF-*` 본과 6개 소켓만 깔끔하게 포함됩니다. |
| **Socket (소켓)** | 머리 위(`Socket_Head`), 가슴 앞(`Socket_Instrument_Chest`), 왼쪽 허리(`Socket_Instrument_Hip_L`), 양손(`Socket_Hand_L/R`)처럼 헤어·악기·북채를 딱 끼워 넣는 빈 오브젝트(Empty) 부착점입니다. |
| **CanvasTexture (2D 캔버스 텍스처)** | 웹 브라우저가 `256×256px` 그림판에 눈·코·입·볼터치를 실시간 합성해 `Mat_Face` 머티리얼에 투영하는 기술. 폴리곤 0개 증가로 깜빡임과 표정 변화가 가능합니다. |
| **Crossfade (크로스페이드)** | `idle` ↔ `walk` ↔ `play` 전환 시 `0.2초` 동안 두 동작을 부드럽게 섞어 뚝 끊기지 않게 만드는 애니메이션 블렌딩 기법입니다. |
| **Draco (드라코 압축)** | `.glb` 정점 데이터를 압축해 파일 용량을 50~80% 줄여주는 glTF 표준 기술 (예: 토끼 바디 `83.5KB`, 하피 `81.8KB`). |
| **SkeletonUtils.clone** | 뼈대가 포함된 캐릭터 GLB를 여러 NPC로 복제할 때 뼈대 참조가 서로 꼬이지 않게 안전 복사해 주는 Three.js 유틸리티입니다. |

---

## 1. 전체 모듈화 아키텍처 한눈에 보기

```mermaid
flowchart LR
  subgraph Data["1. 설정 데이터 (src/data/*.json + Google Sheets)"]
    G["groups.json<br/>(단체별 종족·피부색·하피)"]
    M["Google Sheet 멤버 / members.json<br/>(NPC 얼굴·헤어·악기·곡)"]
    S["spaces.json · themes.json<br/>(공원·아지트·시즌 소품)"]
    TR["taikoTracks.json<br/>(18개 악기 트랙·오디오)"]
  end

  subgraph Assets["2. 제작 에셋 (public/)"]
    GLB_C["models/characters/<br/>토끼·거북이·하피·헤어 GLB"]
    TEX["textures/happi/<br/>외부 512px 하피 (선택)"]
    FACE["images/faces/<br/>2D 눈·코·입 PNG (선택)"]
    GLB_W["models/spaces, props, themes/<br/>공원·아지트·시즌 소품 GLB"]
    GLB_I["models/instruments/<br/>타이코·피리·차파 GLB"]
    AUD["audio/taiko/<br/>악기별 타격음·피리 MP3"]
  end

  subgraph Engine["3. 웹 3D 엔진 (src/components/)"]
    CHAR["Character.tsx + SkinnedCharacterGlb.tsx<br/>5-레이어 조립 + 스켈레톤 결합 + 모션"]
    WORLD["Space / GroupHideout / ThemeProps<br/>GlbModel.tsx 자동 감지 교체"]
    AUDIO["audioManager.ts<br/>직접연주/NPC 슬라이더 + 덕킹"]
  end

  G --> CHAR
  M --> CHAR
  GLB_C --> CHAR
  TEX --> CHAR
  FACE --> CHAR
  GLB_I --> CHAR

  S --> WORLD
  GLB_W --> WORLD

  TR --> AUDIO
  AUD --> AUDIO
```

---

## 2. 캐릭터 5-레이어 모듈화 규격 (토끼 · 거북이 공통 설계)

### 기본 치수 & 단체-종족 매핑 규칙
- **스케일**: Blender `1 unit = 1m` (미터법), 내보내기 전 `Ctrl+A → All Transforms` 필수
- **실제 확정 치수 (`char_body_rabbit.glb` 기준)**:
  - 발바닥 원점 **`Y = 0.000m`** (양발 사이 바닥 중심 `(0, 0, 0)`)
  - 골반 `Y ≈ 0.30m`, 허리 `Y ≈ 0.40m`, 가슴/어깨 `Y ≈ 0.63m`, 머리(`Socket_Head`) **`Y = 1.15m`**, 토끼 귀 끝 **`Y = 1.519m`**
- **정면 방향**: Blender 작업 화면에서 **`-Y` 방향(Front View `Numpad 1`)**을 바라보게 제작 → glTF 내보내기(`+Y Up`) 시 웹에서는 자동으로 **`+Z` 정면**이 됨
- **단체별 고정 종족 & 피부색 규칙 (`groups.json`)**:
  - `group_tentaikomai` (**転太鼓舞**, 조형대학) → **토끼 (`rabbit`)**, 피부 기본색 **`#f6f5f1`**
  - `group_tsurukamekai` (**鶴亀会**, 기술대학) → **거북이 (`turtle`)**, 피부 기본색 `#93c572`

```text
[캐릭터 1명 = 5개 레이어 자동 조립]
 ├─ Layer 1: 종족 바디 + Rigify 본 (char_body_rabbit.glb 40본 ✅ / char_body_turtle.glb 35본 ✅)
 ├─ Layer 2: 종족별 전용 法被(하피) (char_happi_base.glb 40본 ✅ / char_happi_turtle.glb 35본 ✅ — 본 이름 매칭 결합)
 ├─ Layer 3: 2D CanvasTexture 얼굴 (Mat_Face 머티리얼에 피부색 배경 + 눈·코·입·볼터치 투영)
 ├─ Layer 4: 헤어 / 머리 장식 (hair_*.glb → Socket_Head에 부착)
 └─ Layer 5: 장비 타이코 / 북채 (한손 沖·尺2·尺4 → Hip_L, 양손 尺6 → 평소 Hip_L ↔ 연주 Chest, 북채 → Socket_Hand_L·R)
```

---

### Layer 1: 종족 바디 & 실제 Rigify `DEF-*` 본 (`Armature`) 규격

| 상태 | 파일 경로 (`public/` 기준) | 대상 | 실제 사양 (Draco L6 + WebP Q85) | 비고 |
| --- | --- | --- | --- | --- |
| ✅ 완료 | `/models/characters/char_body_rabbit.glb` | 転太鼓舞 토끼 바디 | `321.8 KB` / `Mat_Skin` · `Mat_Face` | Rigify `DEF-*` **40본** + **6개 소켓** + **모션 5종** (`walk`, `idle`, `play_onehand`, `play_twohand`, `happy`) |
| ✅ 완료 | `/models/characters/char_body_turtle.glb` | 鶴亀会 거북이 바디 + 등껍질(`turtle_shell`) | `277.4 KB` / `Mat_Turtle_Skin` · `Mat_Face` · 등껍질 2종 | Rigify `DEF-*` **35본** (`DEF-ear.*` 없음 / `DEF-shell`, `DEF-tail.001/.002` 포함) + **6개 소켓** + **모션 5종** |

> 💡 **내보내기 추천 팁 (바디 + 하피)**:
> 현재 웹 코드(`SkinnedCharacterGlb.tsx`)는 바디와 `char_happi_base.glb`가 따로 있어도 40개 `DEF-*` 본 이름이 같으면 자동으로 합쳐 주지만, 추후 뼈대 중복 용량(약 80KB)을 아끼고 싶을 때는 **한 파일 안에 바디 메쉬 + 하피 메쉬를 함께 넣어 내보내셔도** 동일하게 동작합니다.

#### 확정된 공통 뼈대(Rigify `DEF-*`) 40본 계층 트리
토끼와 거북이가 아래 본 이름을 그대로 쓰면(`DEF-ear.*`는 토끼 전용) 애니메이션을 서로 공유할 수 있습니다.

```text
Rabbit_Control_Rig (Armature 루트)
├─ DEF-spine (0, 0.300, -0.005) → DEF-spine.001 → DEF-spine.002 → DEF-spine.003 → DEF-spine.004 → DEF-spine.005 → DEF-spine.006 (머리 본, 시선 회전 제어)
├─ DEF-ear.L → DEF-ear.L.001 → DEF-ear.L.002 → DEF-ear.L.003        # 토끼 왼쪽 귀 (거북이 생략 가능)
├─ DEF-ear.R → DEF-ear.R.001 → DEF-ear.R.002 → DEF-ear.R.003        # 토끼 오른쪽 귀 (거북이 생략 가능)
├─ DEF-tail                                                          # 꼬리 (거북이 짧은 꼬리 공용)
├─ DEF-shoulder.L / DEF-upper_arm.L → .001 → DEF-forearm.L → .001 → DEF-hand.L
├─ DEF-shoulder.R / DEF-upper_arm.R → .001 → DEF-forearm.R → .001 → DEF-hand.R
├─ DEF-thigh.L → .001 → DEF-shin.L → .001 → DEF-foot.L → DEF-toe.L
└─ DEF-thigh.R → .001 → DEF-shin.R → .001 → DEF-foot.R → DEF-toe.R
```

#### 확정된 6개 소켓(Socket) 구조 & 부모 본 (`BONE` 페어런팅)
토끼(40본)와 거북이(35본) 모두 아래 **6개 소켓**이 `DEF-*` 본에 직접 부모 연결되어 있으며, 본 이름(`bone.name`) 기준 매칭으로 결합됩니다.

| 소켓 이름 (정확히 일치) | 실제 부모 본 | 용도 (무엇이 붙나요?) |
| --- | --- | --- |
| `Socket_Head` | `DEF-spine.006` | 헤어, 하치마키, 모자 (`hair_*.glb`) |
| `Socket_Instrument_Chest` | `DEF-spine.003` (가슴 앞 중앙, 회전 `0°`) | **양손 연주(`play_twohand`)** 시 어깨북 (`inst_shaku_6.glb` — 연주/대기 시 자동 이동) |
| `Socket_Instrument_Hip_L` | `DEF-spine.003` (왼쪽 허리/겨드랑이, 사선 기울기 내장) | **한손 연주(`play_onehand`)** 어깨북 (`inst_oki`, `inst_shaku_2`, `inst_shaku_4`) & `shaku_6` 평소 이동/대기 시 매는 위치 |
| `Socket_Hand_L` | `DEF-hand.L` | 왼손 북채(`inst_bachi.glb` · `shaku_6` `play_twohand` 시 표시), `パーランクー`, `チキ`, `チャッパ`(좌) |
| `Socket_Hand_R` | `DEF-hand.R` | 오른손 북채(`inst_bachi.glb` · `oki`/`shaku_2`/`shaku_4`/`shaku_6` 연주 시 및 `paranku` 상시 표시), `笛`, `鈴`, `うちわ`, `チャッパ`(우) |
| `Socket_Back` | `DEF-spine.002` *(거북이는 등껍질 뒤로 오프셋)* | 등 장식, 시즌 등짐 소품 |

---

### Layer 2: 종족별 전용 `法被(하피)` 의상 규격

| 항목 | 실제 규격 |
| --- | --- |
| **토끼 전용 (`rabbit`)** | ✅ **`/models/characters/char_happi_base.glb`** (`27.5 KB` / 40본 스키닝 · Solidify 적용 · `Mat_Happi`) |
| **거북이 전용 (`turtle`)** | ✅ **`/models/characters/char_happi_turtle.glb`** (`24.5 KB` / 35본 스키닝 · 넓은 체형 핏 & 등껍질 관통 방지 · 남청색+적/백 체크무늬 WebP 내장 `Mat_Happi`) |
| **외부 텍스처 교체(선택)** | `/textures/happi/happi_tentaikomai.png`(✅ 완료 `11KB`) 등 파일이 있으면 자동 덮어쓰고, 없으면 GLB 내장 `Mat_Happi` 텍스처(`char_happi_turtle.glb` 등)를 그대로 보존 |

---

### Layer 3: 2D `CanvasTexture` 얼굴 시스템 (`Mat_Face`)

1. 머리 메쉬의 앞면 얼굴 폴리곤에만 별도 머티리얼 **`Mat_Face`**를 할당하고 UV를 `(0, 0) ~ (1, 1)` 정사각형에 맞춥니다. (`roughness` 등 원본 재질 값을 코드에서 덮어쓰지 않고 그대로 유지해 피부와 광택 이질감 방지)
2. **피부 배경색 일치 규칙 (중요)**: Blender에서 `Mat_Face`가 머리 피부 폴리곤 자체를 대체하는 구조이므로, 웹 코드(`faceCanvasRenderer.ts`)는 캔버스 배경을 투명이 아니라 **`groups.json`의 `bodyColor`**(토끼 `#f6f5f1` · 거북이 `#93c572` — 각 `Mat_Skin` 텍스처 RGB와 100% 동일)로 채운 뒤 눈·코·입을 그려 얼굴 경계선이 전혀 티 나지 않습니다.
3. **2D 눈·코·입 커스터마이징 기준 (`256×256px`)**:
   - 눈 중심 `Y ≈ 108px`, 볼터치 `Y ≈ 148px`, 코 `Y ≈ 144px`, 입 `Y ≈ 176px`
   - 기본은 Canvas 벡터 드로잉으로 폴리곤·용량 부담 0으로 그려지며, 필요 시 `public/images/faces/*.png` 손그림 파츠로도 확장 가능합니다.

---

### Layer 4: 헤어 / 머리 장식 파츠 (`public/models/characters/`)

- **부착 기준**: `Socket_Head` (`[0, 1.150, 0]`) 원점에 부착 (권장 ≤ `400 tris`)
- **소형 액세서리 노멀맵 생략 원칙**: 쿼터뷰 화면에서는 작은 헤어·장식 파츠의 미세 요철(노멀맵)이 거의 보이지 않고 용량만 크게 늘립니다(`hair_hachimaki.glb`도 노멀맵 제거 후 `359.2 KB → 97.8 KB`로 경량화). 추가 헤어·장식은 **노멀맵 없이 컬러 텍스처(256~512px WebP/JPEG)나 단색/팔레트 재질만 사용**해 개당 `20~98 KB` 수준으로 가볍게 유지합니다.

| 상태 | 파츠 ID | 파일 경로 | 디자인 예시 |
| --- | --- | --- | --- |
| *(없음)* | `hair_none` | — | 민머리 / 동물 본연의 모습 |
| ✅ 완료 | `hair_hachimaki` | `/models/characters/hair_hachimaki.glb` | `97.8 KB` / `384 tris` — 전통 타이코 머리띠(하치마키, 노멀맵 제거·경량화 완료) |
| ⬜ 예정 | `hair_bun` | `/models/characters/hair_bun.glb` | 뒤쪽 만두머리 + 리본 (토끼 귀와 겹치지 않게 뒤 배치) |
| ⬜ 예정 | `hair_cap` | `/models/characters/hair_cap.glb` | 귀 사이/앞쪽에 쓰는 미니 캡·베레 |
| ⬜ 예정 | `hair_spiky` | `/models/characters/hair_spiky.glb` | 앞머리 뾰족 헤어 + 이마 밴드 |
| ⬜ 예정 | `hair_bob` | `/models/characters/hair_bob.glb` | 단발 앞·옆머리 (정수리 귀 자리는 비워둠) |

---

### Layer 4.5: 모듈식 캐릭터 장식 (`public/models/accessories/`)

`src/data/accessories.json`에 등록하면 캐릭터의 귀·하피 소매·눈 앞·등·머리 전체에 여러 장식을 겹쳐 붙일 수 있으며, GLB 파일이 추가되기 전에는 임시 3D 도형이 자동 표시됩니다.

| 슬롯 (`slot`) | 부착 본 / 소켓 (`attachTo`) | 기본 파일명 예시 (`public/models/accessories/`) | 제작 규격 & 비고 |
| --- | --- | --- | --- |
| `eyewear` | `Socket_Head` (`head`) | `acc_eye_sunglasses.glb`, `acc_eye_glasses.glb` | 원점 `[0,0,0]` 중심 (`accessories.json` 오프셋 `[0,-0.17,0.21]`), ≤ `300 tris` |
| `ear` | `DEF-ear.L.002` / `DEF-ear.R.002` (`earL` / `earR`) | `acc_ear_butterfly.glb`, `acc_ear_ribbon.glb` | 귀 움직임을 따라 흔들리는 소형 장식, 노멀맵 생략 (`20~50 KB`) |
| `sleeve` | `DEF-forearm.L.001` / `DEF-forearm.R.001` (`sleeveL` / `sleeveR`) | `acc_sleeve_goods_star.glb` | 하피 소매에 붙이는 굿즈·키링 참 (`20~50 KB`) |
| `back` | `Socket_Back` (`back`) | `acc_back_ribbon.glb` | 등 뒤 장식 (어깨북과 겹치지 않는 위치 권장) |
| `fullHead` | `Socket_Head` (`head`) | `acc_head_helmet.glb` | 풀헬멧류 — `hidesHair: true`, `hidesEars: true` 설정 시 헤어·토끼 귀 자동 숨김 |

---

### Layer 5: 실제 보유 타이코 · 악기 · 받침대 제작 리스트 (중복 통합 정리)

`taiko_list`와 Google Drive 실제 악기 사진(17장)을 대조해 **이름만 다르고 같은 악기인 항목은 1개 모델로 통합**했습니다. 중복 모델링 없이 아래 순서대로 제작하면 됩니다.

#### 1) 통합 · 우선 제작 리스트 (`public/models/instruments/` — 転太鼓舞 우선 + 공용)

| 상태 | 제작 파일명 (`public/models/instruments/`) | 연결 악기 / 통합 대상 | 크기 · 형태 & 실제 사진 레퍼런스 기준 배치 |
| --- | --- | --- | --- |
| ✅ 완료 | `inst_shaku_2.glb` | **尺2** (1척 2촌 桶胴太鼓 · 캐릭터 장착용) | `33.1 KB` (Draco+WebP), 중심 원점 `[0,0,0]`, 지름 `0.266m`. 빨강 통북, 왼쪽 허리 메기 / `2据台` |
| ✅ 완료 | `inst_shaku_4.glb` | **尺4** (1척 4촌 桶胴太鼓 · 캐릭터 장착용) | `33.6 KB` (Draco+WebP), 중심 원점 `[0,0,0]`, 지름 `0.328m`. 노랑 통북, 표준 어깨북 |
| ✅ 완료 | `inst_shaku_6.glb` | **尺6** (1척 6촌 桶胴太鼓 · 캐릭터 장착용) | `30.8 KB` (Draco+WebP), 중심 원점 `[0,0,0]`, 대형 오케도 다이코(지름 `0.389m`). 어깨북 또는 `stand_shaku_6`의 `Socket_Drum` 거치 겸용 |
| ✅ 완료 | `inst_oki.glb` | **沖** (오키나와 에이사 대북 · 캐릭터 장착용) | `40.8 KB` (Draco+WebP), 중심 원점 `[0,0,0]`, 크기 `0.36×0.40×0.44m`. *(문헌상의 エイサー 호칭도 沖 모델로 통일)* |
| ✅ 완료 | `inst_shime.glb` | **〆 · 締め** (받침대 체험존 전용) | `179.6 KB` (Draco+WebP), 바닥 원점(`y=0`), 높이 `0.706m`. **받침대 포함 거치형이므로 캐릭터 장착에서 제외하고 왼편 체험존(`taiko_shime_01`)에 배치** |
| ⬜ 예정 | `inst_strap_katsugi.glb` | **어깨북 띠** *(단색/문양 커스텀용)* | 어깨북(`尺2·4·6`, `沖`)용 천 스트랩 전용 모델(임시 도넛 메쉬 대체). 머티리얼 슬롯 **`Mat_Strap`** + **`0~1` 직사각형 UV**로 제작하면 웹 코드에서 단색·문양 자동 교체 지원 예정 |
| ⬜ 예정 | `inst_hira.glb` | **平** (평태고 · 받침대 체험존 전용) | 바닥 원점(`y=0`), 징 박기 방식의 얇고 넓은 북 + 낮은 받침대 (`taiko_hira_01` 체험존 배치) |
| ⬜ 예정 | `inst_paranku.glb` | **パーランクー** (파란쿠 · 캐릭터 장착용) | `Socket_Hand_L` (지름 `~0.21m` 붉은 테두리 + 검은 징의 얇은 **한 면** 오키나와 손북) |
| ⬜ 예정 | `inst_fue.glb` | **笛** (시노부에 가로피리 · 추후 추가) | `Socket_Hand_R` (길이 `~0.40m`, 대나무 가로피리) |
| ⬜ 예정 | `inst_chappa.glb` | **チャッパ** (공통 미니 심벌즈 · 캐릭터 장착용) | `Socket_Hand_L` & `R` (지름 `~0.14m` 놋쇠 미니 심벌즈) |
| ⬜ 예정 | `inst_jangara.glb` | **ジャンガラ** (공통 대형 심벌즈/징) | `Socket_Hand_L` & `R` (지름 `~0.20m` 두꺼운 대형 놋쇠 징) |
| ⬜ 예정 | `inst_chiki.glb` | **チキ** (공통 아타리가네 꽹과리) | `Socket_Hand_L` (지름 `~0.12m` 작은 놋쇠 꽹과리) |
| ⬜ 예정 | `inst_suzu.glb` | **鈴** (방울 · 転太鼓舞) | `Socket_Hand_R` (길이 `~0.20m` 손잡이 + 금색 방울) |
| ⬜ 예정 | `inst_uchiwa.glb` | **うちわ** (부채 · 転太鼓舞) | `Socket_Hand_R` (지름 `~0.24m` 둥근 축제 부채) |
| ✅ 완료 | `inst_bachi.glb` | **공통 나무 북채 (바치)** | `7.1 KB`, `Mat_Bachi`, 길이 `~0.34m`, 그립 중심 원점 `(0,0,0)` (`play_onehand` → `Socket_Hand_R` 1개, `play_twohand` → `Socket_Hand_L/R` 2개) |

#### 2) 2순위 제작 — 鶴亀会 추가 보유 악기 & 무대용 받침대

| 상태 | 제작 파일명 | 악기 / 받침대 이름 | 구조 & 크기 · 배치 참고 |
| --- | --- | --- | --- |
| ✅ 완료 | `inst_taiko_nagado.glb` | **체험존 메인 오다이코 (`taiko_nagado_01`)** | `58.1 KB` / `2,736 tris`, 높이 `1.156m`, `Y=0` 원점 (`Odaiko_Drum` + `Odaiko_Stand`, WebP `tex_nagado_atlas` 내장). **받침대 거치형 체험존 전용이며 `taiko_chu_01` 보조 모델로도 공유** |
| ✅ 완료 | `stand_oosueashi.glb` | **大据足 (거치용 X형 받침대)** | `44.1 KB`, 높이 `0.695m`, `Y=0` 원점 (`Odaiko_Stand`). 추후 공간/무대 단독 배치용 |
| ✅ 완료 | `stand_shime.glb` | **시메다이코 전용 받침대** | `62.4 KB` (Draco+WebP), 높이 `0.638m`, `Y=0` 원점 (`stand_shime`). 무대/공간 단독 받침대 배치용 |
| ✅ 완료 | `stand_shaku_2.glb` | **尺2 据台 (桶立台 2据台)** | `26.9 KB`, `1,024 tris` (Draco L6 + WebP Q85), `Y_min = 0.0000`, 정면 `-Y`(웹 `+Z`), Drive ID: `1hytK5ieIAjWok9udvNpnDUeDojshvkka` · 자식 소켓 **`Socket_Drum`** 포함 |
| ✅ 완료 | `stand_shaku_4.glb` | **尺4 据台 (桶立台 4据台)** | `26.8 KB`, `1,024 tris` (Draco L6 + WebP Q85), `Y_min = 0.0000`, 정면 `-Y`(웹 `+Z`), Drive ID: `1zGILgy16kLN-0cnPu-8dSn4WapzEZNNm` · 자식 소켓 **`Socket_Drum`** 포함 |
| ✅ 완료 | `stand_shaku_6.glb` | **尺6 据台 (桶立台 6据台)** | `26.8 KB`, `1,024 tris` (Draco L6 + WebP Q85), `Y_min = 0.0000`, 정면 `-Y`(웹 `+Z`), Drive ID: `1frufKZrFs-Gbzwf7_C6VvdlmH4Vu7tRn` · 자식 소켓 **`Socket_Drum`** 포함 |
| ⬜ 예정 | `inst_chu.glb` | **中 (중태고 · 체험존 `taiko_chu_01`)** | 바닥 원점(`y=0`), `中足` 받침대 포함 높이 `~0.95m`. 통나무 징북 + 측면 링 고리(`カン`) |
| ⬜ 예정 | `inst_odaiko.glb` | **大 (대태고 · 長胴太鼓)** | 바닥 원점(`y=0`), 대형 X형 받침대(`大据足` / `斜め置台`) 또는 `三宅台` 포함 높이 `~1.25m` |
| ⬜ 예정 | `inst_taru.glb` | **たる (樽太鼓)** | 바닥 원점(`y=0`), 일본 술통(대나무 띠) 형태의 통북 + 받침대 *(현재 체험존에서는 임시 제외, 도감·악보 트랙 유지)* |
| ⬜ 예정 | `stand_*.glb` *(선택)* | **추가 받침대 계열** | ① **저상·삼각 (`中足·大足·乙足·〆座足`)**: 앉거나 낮게 치는 받침대 / ② **三宅台**: 북을 낮게 눕혀 놓고 양쪽에서 치는 대 |

> ※ **장착 vs 체험존 기준**: 캐릭터가 메거나 손에 드는 악기만 캐릭터 장착 가능(`EquippedInstrumentId`: 현재 `shaku_2`, `shaku_4`, `shaku_6`, `oki`, `paranku`, `chappa` 6종 + `none`, 추후 추가 예정)으로 제한하고, 받침대 거치형 타이코(`大`, `中`, `締め`, `平`) 4종은 왼편 **타이코 체험존(`instruments.json`)**에 배치해 직접 다가가 연주할 수 있도록 분리했습니다. (`たる`는 체험존 배치에서 임시 제외, `エイサー`는 `沖` 설명 텍스트 안에만 유지)

#### 3) 받침대 소켓(`Socket_Drum`) 규격 & Three.js/R3F 조립 패턴

`inst_shaku_2.glb`, `inst_shaku_4.glb`, `inst_shaku_6.glb`는 캐릭터 가슴 소켓(`Socket_Instrument_Chest`) 장착 겸용이므로 **북 정중앙 원점 `(0, 0, 0)`** 을 그대로 유지합니다. 대신 `stand_shaku_2/4/6.glb` 내부에 북 거치 위치와 기울기를 담은 자식 노드 **`Socket_Drum`** 을 포함해 내보냈습니다.

- **공통 규격**: 바닥 중심 `(0, 0, 0)` (`Y_min = 0.0000`), 정면 `-Y`(웹 `+Z`), `Ctrl+A → All Transforms` (`Scale = 1,1,1`), 각 `1,024 tris`, `Draco Level 6 + WebP Q85`, 애니메이션 없음

| 받침대 파일명 (`/models/instruments/`) | Drive ID | 용량 | `Socket_Drum` 위치 `[X, Y, Z]` | `Socket_Drum` 회전 쿼터니언 `[x, y, z, w]` |
| --- | --- | --- | --- | --- |
| `stand_shaku_2.glb` | `1hytK5ieIAjWok9udvNpnDUeDojshvkka` | `26.9 KB` | `[0.0009, 0.2672, 0.0075]` | `[0.092829, 0.092473, -0.699665, 0.702354]` |
| `stand_shaku_4.glb` | `1zGILgy16kLN-0cnPu-8dSn4WapzEZNNm` | `26.8 KB` | `[0.0011, 0.3288, 0.0092]` | `[0.092829, 0.092473, -0.699665, 0.702354]` |
| `stand_shaku_6.glb` | `1frufKZrFs-Gbzwf7_C6VvdlmH4Vu7tRn` | `26.8 KB` | `[0.0013, 0.3905, 0.0109]` | `[0.092829, 0.092473, -0.699665, 0.702354]` |

* **웹 로더 패턴 (캐릭터 `Socket_Head` 등 5개 소켓과 동일한 포털 방식)**:
  - **순수 Three.js**:
    ```ts
    const stand = standGltf.scene.clone();
    const drum = drumGltf.scene.clone();
    stand.getObjectByName('Socket_Drum')?.add(drum);
    ```
  - **Taiko World R3F 컴포넌트 (`src/components/GlbModel.tsx` → `SocketMountedGlb`)**:
    `InstrumentConfig`(`src/data/instruments.json`)에 `standModelPath`(받침대 GLB)와 `modelPath`(북 GLB)를 함께 지정하면 [`src/components/Taiko.tsx`](../src/components/Taiko.tsx)가 자동으로 `SocketMountedGlb`를 사용해 `stand.getObjectByName(drumSocketName ?? 'Socket_Drum')`에 북 모델을 `createPortal`로 부착합니다. (`Mat_Stand_Suedai`의 `metalnessMap`도 `prepareStaticGlbScene`에서 자동 보정됨)

---

## 3. 귀엽고 부드러운 로우폴리 애니메이션 규격 (Blender Action)

### 애니메이션 클립 이름표 & 현재 상태
Blender **Action Editor → Push Down (NLA Track)**에 아래 이름으로 등록해 `.glb`로 내보냅니다.

| 클립 이름 | 현재 상태 | 기준 | 루프 | 동작 포인트 |
| --- | --- | --- | --- | --- |
| `walk` | ✅ 제작 완료 | 30fps (t=0 시작) | 루프 | **제자리 걸음(In-Place)** — 귀·꼬리 흔들림과 팔·다리 스윙 포함 |
| `idle` | ✅ 제작 완료 | 30fps (t=0 시작) | 루프 | 기본 대기 호흡 자세 |
| `play_onehand` | ✅ 제작 완료 | 30fps (t=0 시작) | 루프 | **한손 연주** — 왼팔로 북(`Socket_Instrument_Hip_L`의 `inst_oki/shaku_2/shaku_4` 또는 왼손 `paranku`)을 잡고 오른손 바치 1개로 타격 |
| `play_twohand` | ✅ 제작 완료 | 30fps (t=0 시작) | 루프 | **양손 연주** — 북(`inst_shaku_6`)을 연주 시 `Socket_Instrument_Chest`로 옮겨 양손 바치로 번갈아 타격 |
| `happy` | ✅ 제작 완료 | 30fps (t=0 시작) | 단발/루프 | 기쁨/추임새 점프 |
| `ready_1` ~ `ready_3` | 🔄 코드 보완중 *(선택)* | 60프레임 (2.0s) | 루프 | 합주 시작 전 곡별 대기자세 ①~③ (`songs.json` `readyPose`, 미포함 시 자동 합성 폴백) |

### 제작 팁 (현재 구현 기준)
1. **제자리(In-Place) 원칙**: `walk`에서 `DEF-spine`이 전진하지 않도록 제자리에서만 걷게 만들어야 웹 좌표와 겹치지 않습니다.
2. **어깨북 & 바치 분기**: `SkinnedCharacterGlb.tsx`가 장착 악기와 행동 상태에 따라 자동 전환합니다:
   - `oki` / `shaku_2` / `shaku_4`: 항상 `Socket_Instrument_Hip_L` 고정, 연주 시 `play_onehand` + 오른손 바치 1개 표시
   - `shaku_6`: 평소(`idle`/`walk`/`happy`)에는 `Socket_Instrument_Hip_L`에 매고 다니다가, 대기자세(`ready_1~3`)·연주(`play`) 시 `Socket_Instrument_Chest`로 이동 + `play_twohand` + 양손 바치 2개 표시
   - `paranku`: 왼손에 파랭크를 들고 있으므로 이동/대기/연주 내내 오른손(`Socket_Hand_R`)에 바치 1개 상시 표시, 연주 시 `play_onehand` 실행
3. **전환 동작 불필요**: `idle ↔ walk ↔ play_onehand / play_twohand ↔ happy` 전환은 `SkinnedCharacterGlb.tsx`가 **`0.2초` 크로스페이드**로 자동 블렌딩합니다.

---

## 4. 공간 · 아지트 · 시즌 소품 & 오디오 규격

### 현재 `spaces.json` 기준 좌표 & 크기 (15m 하늘섬 레이아웃 · Blender 배치 참고)

| 상태 | 오브젝트 | 월드 좌표 `[x, y, z]` | 충돌 반경 / 크기 | GLB 파일 경로 (`public/` 기준) |
| --- | --- | --- | --- | --- |
| ⬜ 예정 | **원형 잔디 하늘섬** | 중심 `[0, 0, 0]` | 이동 가능 반지름 **`15.0m`** (지름 30m) | `/models/spaces/space_park_grass.glb` |
| — | **외곽 구름 경계** | 반지름 `16.9~19.2m` | 360° 이동 불가 경계 표현 *(앞쪽은 시야 확보용 낮춤)* | *(코드 저폴리 기본 구름)* |
| — | **플레이어 스폰 위치** | `[0, 0, 5.2]` | *(비워둘 것)* | — |
| ✅ 완료 | **왼편 체험 존 · 중앙 나가도 타이코** | `[-6.0, 0, 0.5]` | 장애물 반경 `1.15m` (상호작용 `2.2m`, 코드 `scale: 2.1`) | `/models/instruments/inst_taiko_nagado.glb` (`58.1 KB`) |
| ✅ 완료 | **왼편 체험 존 · 시메다이코 (`taiko_shime_01`)** | `[-8.1, 0, 5.0]` | 장애물 반경 `0.65m` (상호작용 `1.9m`, 코드 `scale: 1.5`) | `/models/instruments/inst_shime.glb` (`179.6 KB`) |
| ⬜ 예정 | **왼편 받침대형 타이코 자리 4개** | `[-8.4,-4.0]`, `[-3.8,-2.6]`, `[-11.0,0.4]`, `[-2.8,3.0]` | 장애물 반경 `0.72m` *(임시 파스텔 큐브)* | *(추후 `instruments.json`으로 교체)* |
| ⬜ 예정 | **오른편 이벤트 시즌 존 · 파티 가구** | `[5.8, 0, 0.2]` | 메인 오브제(`~1.25m`) + 파티 의자 6·테이블 4(`r: 0.45m`) | `themes.json` 시즌 소품 GLB |
| ⬜ 예정 | **鶴亀会 아지트 (좌뒤 · 학 조형물)** | `[-8.2, 0, -10.8]` | 장애물 반경 `2.2m` (상호작용 `3.4m`) | `/models/props/hideout_tsurukamekai.glb` |
| ⬜ 예정 | **転太鼓舞 아지트 (중앙뒤 · 토끼 돔)** | `[3.2, 0, -11.8]` | 장애물 반경 `2.6m` (상호작용 `3.8m`) | `/models/props/hideout_tentaikomai.glb` |
| ⬜ 예정 | **코알라 아지트 (우측 · 3번째 단체 예약)** | `[12.4, 0, -3.2]` | 장애물 반경 `2.1m` (`comingSoon: true`) | `/models/props/hideout_koala_upcoming.glb` |
| ⬜ 예정 | **광장 전역 나무 8그루 & 꽃 26송이** | 좌/우/뒤/앞 외곽 분산 배치 | 나무 장애물 반경 `0.85m` | *(공원 GLB 안에 포함 가능)* |

> **중요**: `space_park_grass.glb` 바닥 높이는 **`Y = 0.000`**에 맞춰 주세요.

### 시즌 · 이벤트 테마 소품 (`themes.json` — 운영자 일괄 배포용)

| 시즌 ID | 상태 | 기간 (`dateRange`) | GLB 파일 경로 (`public/models/themes/`) | 크기·배치 포인트 |
| --- | --- | --- | --- | --- |
| `christmas` | ✅ 완료 | `12-01 ~ 12-26` | `prop_xmas_tree.glb` (`109.6 KB` / `19,660 tris`) | `[5.8, 0, 0.2]`, 장애물 반경 `1.65m`, 실제 높이 `5.45m` (오리가미 트리 + 펭귄·산타·종·전구 가랜드 포함) |
| `graduation` / `entrance` | ⬜ 예정 | `02-20 ~ 04-20` | `prop_event_arch.glb` | `[5.8, 0, 0.2]`, 장애물 반경 `0.95m`, 현수막 앞면 머티리얼 `Mat_Banner` |
| `obon` | ⬜ 예정 | `08-01 ~ 08-20` | `prop_obon_yagura.glb` | `[5.8, 0, 0.2]`, 여름 축제 목조 야구라 + 붉은 제등 |
| `summer` | ⬜ 예정 | `07-01 ~ 07-31` | `prop_summer_decor.glb` | `[5.8, 0, 0.2]`, 해바라기 화단 · 파라솔 소품 |

### 오디오 파일 경로표 (`src/data/taikoTracks.json` 15개 트랙 일치)
> **MP3 (128kbps, 모노 권장, 앞쪽 무음 0ms 트림)**로 저장해 `public/audio/taiko/`에 넣으면 합성음 대신 실제 녹음 소리가 즉시 재생됩니다.

| 악기 (트랙 ID) | 파일 경로 (`public/audio/taiko/`) |
| --- | --- |
| **체험존 메인 나가도** (`instruments.json`) | `nagado_don.mp3`, `nagado_ka.mp3` |
| **笛 · 피리 전체 11음계** (`fue`) | `fue_do.mp3`, `fue_re.mp3`, `fue_mi.mp3`, `fue_fa.mp3`, `fue_so.mp3`, `fue_ra.mp3`, `fue_si.mp3`, `fue_do_hi.mp3`, `fue_re_hi.mp3`, `fue_mi_hi.mp3`, `fue_so_hi.mp3` |
| **〆 · 시메다이코** (`shime`) | `shime_u.mp3`, `shime_sa.mp3` |
| **尺 2 · 4 · 6** (`shaku_2/4/6`) | `shaku2_u.mp3`, `shaku2_sa.mp3`, `shaku2_ka.mp3` *(4·6도 동일: `shaku4_*`, `shaku6_*`)* |
| **沖 · 오키나와 에이사 대북** (`oki`) | `oki_don.mp3`, `oki_ka.mp3` |
| **平 / 中 / 大 / たる** | `hira_don/ka.mp3`, `chu_don/ka.mp3`, `odaiko_don/ka.mp3`, `taru_don/ton/ka.mp3` |
| **パーランクー** (`paranku`) | `paranku_ton.mp3`, `paranku_ka.mp3` |
| **チャッパ / ジャンガラ / チキ / 鈴** | `chappa_chan/chi.mp3`, `jangara_jan/chi.mp3`, `chiki_chiki/kon.mp3`, `suzu_shan.mp3` |

---

## 5. Blender glTF 2.0 (`.glb`) 내보내기 체크리스트 & 용량 예산

### 내보내기 전 6단계 필수 체크
- [ ] **1. Apply All Transforms**: `Ctrl + A → All Transforms` (Scale `1, 1, 1`, Rotation `0, 0, 0`)
- [ ] **2. 원점(Origin) 확인**: 바닥이 있는 모델(캐릭터·건물·거치북)은 **`(0, 0, 0)` 바닥 중심**, 어깨에 메는 북(`尺`·`沖`)은 **북 정중앙 원점 `(0, 0, 0)`**
- [ ] **3. 정면 방향 확인**: Blender `Numpad 1`(Front View)에서 앞모습이 정면 (`-Y`가 정면)
- [ ] **4. 불필요한 요소 제거**: 카메라, 라이트, Control Rig 보조 도형 제외 (`Selected Objects` 사용 권장)
- [ ] **5. 머티리얼 정리**: Principled BSDF 사용, 특수 슬롯 이름(`Mat_Face`, `Mat_Happi`, `Mat_Strap`, `Mat_Banner`) 확인
- [ ] **6. 애니메이션 확인**: 캐릭터 GLB는 모든 Action이 NLA 트랙에 등록되었는지 확인

### 빛 · 그림자 & 텍스처 최적화 규칙 (표준 룩앤필 가이드)
- **실시간 그림자(`Shadow Map`) 미사용 원칙**: 실시간 그림자를 켜면 초기 다운로드 용량은 거의 늘지 않지만(`~0KB`), 모바일 GPU가 매 프레임 3D 장면을 **2번 렌더링**해야 해서 발열·프레임 드랍의 주원인이 됩니다.
- **권장 대체 조합 (용량·부하 최소화)**:
  1. **블렌더 텍스처 베이크 (AO · 부드러운 그라데이션 음영)**: 꺾인 틈새 그림자(Ambient Occlusion)와 위아래 명암을 컬러 텍스처 자체에 미리 구워두면 실시간 그림자 없이도 3D 입체감이 살아납니다.
  2. **웹 코드 경량 림라이트 (`src/utils/rimLight.ts`)**: Three.js 셰이더에서 시선 외곽선만 살짝 밝히는 프레넬 림라이트를 자동 적용해, **추가 이미지 용량 `0KB`**로 어느 각도에서 보든 캐릭터와 북 윤곽선이 또렷하게 빛납니다.
  3. **바닥 블롭 그림자 + 반구/보조 조명**: 캐릭터·북 바닥 아래에 얇은 원형 블롭 그림자를 깔고, 반구광 + 태양광 + 반대편 보조광으로 가볍게 밝기를 맞춥니다.
- **소형 액세서리 노멀맵 생략**: 머리띠·손 악기·어깨 띠처럼 화면에서 작게 보이는 파츠는 **노멀맵을 빼고 컬러 텍스처(256~512px WebP/JPEG)만 내보내** 초기 로딩 10MB 예산을 여유 있게 지킵니다.

### Blender Export 설정 (`File → Export → glTF 2.0`)
| 항목 | 권장 설정 | 이유 |
| --- | --- | --- |
| **Format** | `glTF Binary (.glb)` | 메쉬·텍스처·애니메이션을 단일 파일로 관리 |
| **Include** | `Selected Objects` 체크 | 불필요한 카메라/라이트 유입 방지 |
| **Transform** | **`+Y Up` 체크** | Blender(Z-Up) → Three.js(Y-Up) 자동 변환 |
| **Data → Mesh** | `Apply Modifiers`, `UVs`, `Normals` 체크 | 모디파이어 적용 상태로 내보내기 |
| **Data → Compression** | **`Compression (Draco)` 체크** (Level 6) | 모바일 파일 용량 50~80% 절감 |
| **Data → Material → Images** | `WebP` (또는 압축 JPEG/PNG) | 텍스처 용량 절감 (소형 파츠는 노멀맵 생략) |
| **Animation** | 캐릭터만 체크 (`NLA Tracks`, `Sampling Rate: 30`) | 정적 모델(공원·아지트·타이코)은 꺼서 용량 절약 |

### 모바일 10MB 총 용량 & 폴리곤 예산표
| 카테고리 | 폴리곤 상한 | 텍스처 해상도 | 파일 용량 목표 (실측 포함) |
| --- | --- | --- | --- |
| 원형 잔디 공원 (`space_park_grass.glb`) | ≤ 30,000 tris | 최대 1024px | ~ 2.0 MB |
| 지역 단체 아지트 2종 (`hideout_*.glb`) | 각 ≤ 3,000 tris | 512px | 합계 ~ 0.8 MB |
| 중앙 나가도 타이코 (`inst_taiko_nagado.glb`) | ≤ 5,000 tris | 512~1024px | 실측 **`0.06 MB`** (`58.1 KB`) |
| 캐릭터 2종 + 하피 + 헤어 + 악기 | 캐릭터 합계 ≤ 3,000 tris | 하피 512px / 얼굴 256px | 현재 토끼+하피+하치마키 실측 **`0.26 MB`** |
| 2D 일러스트 + QR 이미지 + OG 이미지 | — | 256~512px WebP/PNG | 합계 ~ 1.2 MB |
| 타이코 오디오 파일 (MP3) | — | 128kbps 모노 | 합계 ~ 1.5 MB |
| **기본 첫 로딩 총합** | **≤ 50,000 tris** | — | **10MB 이하 여유 확보** |

---

## 6. 단계별 교체 테스트 워크플로우 (현재 진행 현황)

1. ✅ **캐릭터 토끼 · 거북이 + 전용 하피 + 바치 + 모션 5종 (`char_body_rabbit.glb` `321.8KB`, `char_happi_base.glb` `27.5KB`, `char_body_turtle.glb` `277.4KB`, `char_happi_turtle.glb` `24.5KB`, `inst_bachi.glb` `7.1KB`, `hair_hachimaki.glb` `97.8KB`)** — 40본/35본 스켈레톤 이름 매칭, 6소켓(`Hip_L`/`Chest` 2-소켓 분기), 5종 클립(`walk`, `idle`, `play_onehand`, `play_twohand`, `happy`), 2D 얼굴 커스터마이징 실기 연동 완료
2. ✅ **어깨북 · 시메 · 체험존 나가도 타이코 · 받침대 11종 (`inst_shaku_2/4/6.glb`, `stand_shaku_2/4/6.glb`, `inst_oki.glb`, `inst_shime.glb`, `stand_shime.glb`, `inst_taiko_nagado.glb`, `stand_oosueashi.glb`)** — 캐릭터 장착 어깨북, `Socket_Drum` 받침대 결합 로더(`SocketMountedGlb`), 체험존 거치형 타이코 연동 완료
3. ⬜ **다음 추천 A — 단체 아지트 2종(`hideout_tentaikomai.glb`, `hideout_tsurukamekai.glb`) & 원형 잔디 공원(`space_park_grass.glb`)**: 광장 배경 랜드마크 완성
4. ⬜ **다음 추천 B — 잔여 체험존/소형 악기(`chu`, `taru`, `hira`, `paranku`, `fue`, `chappa`, `jangara`, `chiki`, `suzu`, `uchiwa`) & 시즌 소품 + 추가 헤어 + 실제 녹음 MP3**

> **문제 해결 팁**: `.glb`를 넣었는데 모델이 안 보이거나 크기가 이상하면 ① `Apply Scale (Ctrl+A)` 누락, ② 원점 `(0, 0, 0)` 이탈, ③ `char_body_rabbit.glb`와 본 이름이 불일치할 가능성이 가장 높습니다.
