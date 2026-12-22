import type {
  CharacterAccessoriesConfig,
  CharacterFaceConfig,
  CharacterHairStyle,
  CharacterSpecies,
  EquippedInstrumentId,
  FaceCheekStyle,
  FaceEyeStyle,
  FaceEyebrowStyle,
  FaceMouthStyle,
  FaceNoseStyle,
  MemberConfig,
  SongConfig,
} from '../types/content';
import {
  ACCESSORY_SLOTS,
  CHARACTER_ACCESSORIES,
  FACE_CHEEK_OPTIONS,
  FACE_EYEBROW_OPTIONS,
  FACE_EYE_OPTIONS,
  FACE_MOUTH_OPTIONS,
  FACE_NOSE_OPTIONS,
  TAIKO_GROUPS,
  getAccessoryById,
  getTaikoGroupById,
} from './characterAppearance';
import { parseCsvRows } from './scheduleSheetLoader';

/** 멤버 데이터를 어디서 불러왔는지 나타내는 출처 타입 */
export type MembersSource = 'local' | 'sheet';

/** 숫자를 [min, max] 범위로 안전하게 제한하는 보조 함수 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 구글 시트나 JSON에서 전달된 멤버 일러스트 URL이 안전한 경로/스킴인지 검증하는 함수
 * - `/images/` 내부 상대 경로(상위 이동 `..`·이중 슬래시 제외) 또는 `https://` URL만 허용하고
 *   `javascript:`, `data:image/svg+xml` 등 위험한 스킴은 빈 문자열로 차단합니다.
 */
export function sanitizeIllustrationUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return '';
  if (trimmed.startsWith('/images/')) {
    if (trimmed.includes('..') || trimmed.startsWith('//')) return '';
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

/**
 * 닉네임 문자열로 일관된 해시 숫자를 만드는 보조 함수
 * - 시트에서 얼굴코드를 비워 둔 멤버라도 접속할 때마다 얼굴이 바뀌지 않고
 *   항상 같은 귀여운 기본 얼굴을 유지할 수 있게 해줍니다.
 */
function hashNickname(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * 시트의 소속단체 입력값(한국어·일본어·ID 모두 허용)을 groups.json의 groupId로 변환하는 함수
 */
function resolveGroupId(rawGroup: string): string {
  const normalized = rawGroup.trim().toLowerCase().replace(/\s+/g, '');
  if (!normalized) return TAIKO_GROUPS[0].id;

  // 1) groups.json의 id, name, reading과 직접 일치 확인
  for (const group of TAIKO_GROUPS) {
    if (
      normalized === group.id.toLowerCase() ||
      normalized === group.name.toLowerCase() ||
      normalized === group.reading.toLowerCase() ||
      normalized === group.speciesLabel.toLowerCase() ||
      normalized === group.species.toLowerCase()
    ) {
      return group.id;
    }
  }

  // 2) 부분 키워드 매칭 (조형대학/토끼/転太鼓舞 vs 기술대학/거북이/鶴亀会)
  if (
    normalized.includes('鶴亀') ||
    normalized.includes('츠루카메') ||
    normalized.includes('tsurukame') ||
    normalized.includes('기술') ||
    normalized.includes('거북')
  ) {
    return 'group_tsurukamekai';
  }

  return TAIKO_GROUPS[0].id;
}

/**
 * 시트의 헤어 입력값(한국어 드롭다운 라벨 또는 영문 ID)을 CharacterHairStyle로 변환하는 함수
 */
function resolveHairStyle(rawHair: string): CharacterHairStyle {
  const normalized = rawHair.trim().toLowerCase().replace(/\s+/g, '');
  const hairMap: Record<string, CharacterHairStyle> = {
    없음: 'hair_none',
    민머리: 'hair_none',
    none: 'hair_none',
    hair_none: 'hair_none',
    머리띠: 'hair_hachimaki',
    하치마키: 'hair_hachimaki',
    hachimaki: 'hair_hachimaki',
    hair_hachimaki: 'hair_hachimaki',
    만두머리: 'hair_bun',
    상투: 'hair_bun',
    bun: 'hair_bun',
    hair_bun: 'hair_bun',
    모자: 'hair_cap',
    캡: 'hair_cap',
    cap: 'hair_cap',
    hair_cap: 'hair_cap',
    뾰족헤어: 'hair_spiky',
    뾰족: 'hair_spiky',
    spiky: 'hair_spiky',
    hair_spiky: 'hair_spiky',
    단발: 'hair_bob',
    단발머리: 'hair_bob',
    bob: 'hair_bob',
    hair_bob: 'hair_bob',
  };

  return hairMap[normalized] ?? 'hair_hachimaki';
}

/**
 * 시트의 장비악기 입력값(드롭다운 라벨 또는 트랙 ID)을 EquippedInstrumentId로 변환하는 함수
 * - 현재 캐릭터 장착 가능 악기: shaku_2, shaku_4, shaku_6, oki, paranku, chappa, none
 * - 받침대형 북(締め·平·中·大·たる)과 추후 추가 예정 악기는 장착 목록에서 제외되어 'none'으로 변환됩니다.
 */
function resolveEquippedInstrument(rawInstrument: string): EquippedInstrumentId {
  const normalized = rawInstrument.trim().toLowerCase().replace(/\s+/g, '');
  if (!normalized || normalized === '없음' || normalized === 'none' || normalized === 'なし') {
    return 'none';
  }
  if (normalized.includes('shaku_2') || normalized.includes('尺(2)') || normalized.includes('샤쿠2') || normalized === '尺2') {
    return 'shaku_2';
  }
  if (normalized.includes('shaku_6') || normalized.includes('尺(6)') || normalized.includes('샤쿠6') || normalized === '尺6') {
    return 'shaku_6';
  }
  if (
    normalized.includes('shaku_4') ||
    normalized.includes('尺(4)') ||
    normalized.includes('샤쿠4') ||
    normalized === '尺4' ||
    normalized.includes('shaku_5') ||
    normalized.includes('尺(5)') ||
    normalized.includes('샤쿠5') ||
    normalized === '尺5' ||
    normalized.includes('katsugi') ||
    normalized.includes('担ぎ') ||
    normalized.includes('카츠기') ||
    normalized.includes('尺') ||
    normalized.includes('샤쿠')
  ) {
    return 'shaku_4';
  }
  if (
    normalized.includes('oki') ||
    normalized.includes('沖') ||
    normalized.includes('오키') ||
    normalized.includes('eisa') ||
    normalized.includes('エイサー') ||
    normalized.includes('에이사')
  ) {
    return 'oki';
  }
  if (normalized.includes('paranku') || normalized.includes('パーランクー') || normalized.includes('파란쿠')) {
    return 'paranku';
  }
  if (normalized.includes('chappa') || normalized.includes('チャッパ') || normalized.includes('차파')) {
    return 'chappa';
  }
  if (normalized.includes('jangara') || normalized.includes('ジャンガラ') || normalized.includes('장가라') || normalized.includes('쟝가라')) {
    return 'jangara';
  }
  if (normalized.includes('fue') || normalized.includes('笛') || normalized.includes('시노부에') || normalized.includes('피리')) {
    return 'fue';
  }
  if (normalized.includes('chiki') || normalized.includes('チキ') || normalized.includes('치키')) {
    return 'chiki';
  }
  if (normalized.includes('suzu') || normalized.includes('鈴') || normalized.includes('스즈') || normalized.includes('방울')) {
    return 'suzu';
  }
  if (normalized.includes('uchiwa') || normalized.includes('うちわ') || normalized.includes('우치와')) {
    return 'uchiwa';
  }
  // 받침대형 타이코(締め·平·中·大·たる)는 캐릭터 미장착('none') 처리
  return 'none';
}

/**
 * 시트의 연주가능곡 셀("響宴、千秋" 또는 "song_kyoen, song_senshu")을
 * songs.json의 곡 ID 목록으로 변환하는 함수
 */
function resolvePlayableSongs(rawSongs: string, songs: SongConfig[]): string[] {
  // 일본어 쉼표(、)와 영문 쉼표(,), 슬래시(/), 구분 기호(|, ·)를 모두 분리자로 인식
  const tokens = rawSongs
    .split(/[,、/|·]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);

  const matchedIds: string[] = [];

  for (const token of tokens) {
    const lowerToken = token.toLowerCase();
    // 1차: ID 또는 제목과 정확히 일치하는 곡 우선 탐색 (예: "駆" 같은 1글자 곡명의 오매칭 방지)
    let found = songs.find((song) => {
      const lowerId = song.id.toLowerCase();
      const lowerTitle = song.title.toLowerCase();
      const shortTitle = lowerTitle.split(' (')[0].trim();
      return lowerId === lowerToken || lowerTitle === lowerToken || shortTitle === lowerToken;
    });

    // 2차: 정확 일치가 없을 때만 2글자 이상 토큰에 대해 부분 일치 허용
    if (!found && lowerToken.length >= 2) {
      found = songs.find((song) => {
        const lowerTitle = song.title.toLowerCase();
        const shortTitle = lowerTitle.split(' (')[0].trim();
        const firstWord = shortTitle.split(/\s+/)[0] ?? '';
        return (
          lowerTitle.includes(lowerToken) ||
          lowerToken.includes(shortTitle) ||
          (firstWord.length >= 2 && lowerToken.includes(firstWord))
        );
      });
    }

    if (found && !matchedIds.includes(found.id)) {
      matchedIds.push(found.id);
    }
  }

  // 입력이 비어 있거나 일치하는 곡이 없으면 기본 첫 번째 곡을 연결해 합주에 참여 가능하게 유지
  if (matchedIds.length === 0 && songs.length > 0) {
    return [songs[0].id];
  }

  return matchedIds;
}

/**
 * 얼굴코드가 비어 있는 멤버를 위해 닉네임과 종족 기반으로 일관된 기본 얼굴을 만드는 함수
 */
function createDefaultFaceForMember(
  nickname: string,
  species: CharacterSpecies
): CharacterFaceConfig {
  const hash = hashNickname(nickname);
  const eyes = FACE_EYE_OPTIONS[hash % FACE_EYE_OPTIONS.length];
  const mouth = FACE_MOUTH_OPTIONS[Math.floor(hash / 4) % FACE_MOUTH_OPTIONS.length];
  const nose: FaceNoseStyle =
    species === 'rabbit'
      ? 'rabbit'
      : FACE_NOSE_OPTIONS[Math.floor(hash / 16) % FACE_NOSE_OPTIONS.length];

  return {
    eyes,
    eyeScale: 1,
    eyeY: 0,
    eyeSpacing: 0,
    nose,
    noseScale: 1,
    noseY: 0,
    mouth,
    mouthScale: 1,
    mouthY: 0,
    blush: true,
    eyebrows: 'none',
    cheekStyle: 'blush',
  };
}

/**
 * 시트의 `장식` 셀 문자열("나비, 선글라스" 또는 "acc_ear_butterfly, acc_eye_sunglasses")을
 * CharacterAccessoriesConfig 맵으로 변환하는 함수
 */
export function resolveAccessories(rawAccessories: string): CharacterAccessoriesConfig {
  const result: CharacterAccessoriesConfig = {};
  const trimmed = rawAccessories.trim();
  if (!trimmed) return result;

  const tokens = trimmed
    .split(/[,、/|·+;&\n]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);

  for (const token of tokens) {
    const normalized = token.toLowerCase().replace(/\s+/g, '');
    if (normalized === '없음' || normalized === 'none' || normalized === 'なし') {
      continue;
    }

    // 1) ID 또는 별칭(sheetAliases)으로 정확 일치 우선 탐색
    let matched = CHARACTER_ACCESSORIES.find(
      (item) =>
        item.id.toLowerCase() === normalized ||
        item.sheetAliases?.some((alias) => alias.toLowerCase().replace(/\s+/g, '') === normalized)
    );

    // 2) 정확 일치가 없을 때 2글자 이상 부분 키워드 매칭 허용
    if (!matched && normalized.length >= 2) {
      matched = CHARACTER_ACCESSORIES.find((item) =>
        item.sheetAliases?.some((alias) => {
          const cleanAlias = alias.toLowerCase().replace(/\s+/g, '');
          return cleanAlias.length >= 2 && (normalized.includes(cleanAlias) || cleanAlias.includes(normalized));
        })
      );
    }

    if (matched) {
      result[matched.slot] = matched.id;
    }
  }

  return result;
}

/**
 * CharacterAccessoriesConfig 객체를 구글 시트 `장식` 칸에 붙여넣을 수 있는 문자열로 직렬화하는 함수
 */
export function serializeAccessoryCode(accessories?: CharacterAccessoriesConfig): string {
  if (!accessories) return '';
  const ids: string[] = [];
  for (const slot of ACCESSORY_SLOTS) {
    const item = getAccessoryById(accessories[slot]);
    if (item) ids.push(item.id);
  }
  return ids.join(', ');
}

/**
 * CharacterFaceConfig 객체를 구글 시트 `얼굴코드` 칸에 바로 붙여넣을 수 있는 한 줄 문자열로 직렬화하는 함수
 * - 추후 Step B [🎨 꾸미기] 화면의 [📋 시트용 얼굴코드 복사] 버튼에서도 재사용됩니다.
 * @param face - 2D 얼굴 커스터마이징 객체
 * @returns "eyes=sparkle;eyeScale=1.08;..." 형식의 문자열
 */
export function serializeFaceCode(face: CharacterFaceConfig): string {
  const cheekStyle = face.cheekStyle ?? (face.blush ? 'blush' : 'none');
  return [
    `eyes=${face.eyes}`,
    `eyeScale=${face.eyeScale}`,
    `eyeY=${face.eyeY}`,
    `eyeSpacing=${face.eyeSpacing}`,
    `nose=${face.nose}`,
    `noseScale=${face.noseScale}`,
    `noseY=${face.noseY}`,
    `mouth=${face.mouth}`,
    `mouthScale=${face.mouthScale}`,
    `mouthY=${face.mouthY}`,
    `eyebrows=${face.eyebrows ?? 'none'}`,
    `cheekStyle=${cheekStyle}`,
    `blush=${cheekStyle === 'blush'}`,
  ].join(';');
}

/**
 * 구글 시트의 `얼굴코드` 셀 문자열을 CharacterFaceConfig로 파싱하는 함수
 * - "eyes=sparkle;eyeScale=1.08;..." 형식과 JSON("{...}") 형식을 모두 지원합니다.
 * - 셀이 비어 있으면 닉네임 기반 기본 얼굴을 자동 생성합니다.
 */
export function parseFaceCode(
  rawCode: string,
  nickname: string,
  species: CharacterSpecies
): CharacterFaceConfig {
  const base = createDefaultFaceForMember(nickname, species);
  const trimmed = rawCode.trim();
  if (!trimmed) return base;

  const rawMap: Record<string, unknown> = {};

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      Object.assign(rawMap, parsed);
    } catch {
      return base;
    }
  } else {
    for (const pair of trimmed.split(/[;&]+/)) {
      const [rawKey, rawVal] = pair.split('=');
      if (!rawKey || rawVal === undefined) continue;
      rawMap[rawKey.trim()] = rawVal.trim();
    }
  }

  const readNumber = (key: string, fallback: number, min: number, max: number): number => {
    const rawVal = rawMap[key];
    if (rawVal === undefined || rawVal === '') return fallback;
    const num = Number(rawVal);
    return Number.isFinite(num) ? clamp(num, min, max) : fallback;
  };

  const eyes = FACE_EYE_OPTIONS.includes(rawMap.eyes as FaceEyeStyle)
    ? (rawMap.eyes as FaceEyeStyle)
    : base.eyes;
  const nose = FACE_NOSE_OPTIONS.includes(rawMap.nose as FaceNoseStyle)
    ? (rawMap.nose as FaceNoseStyle)
    : base.nose;
  const mouth = FACE_MOUTH_OPTIONS.includes(rawMap.mouth as FaceMouthStyle)
    ? (rawMap.mouth as FaceMouthStyle)
    : base.mouth;

  let blush = base.blush;
  if (typeof rawMap.blush === 'boolean') {
    blush = rawMap.blush;
  } else if (typeof rawMap.blush === 'string') {
    blush = rawMap.blush.toLowerCase() !== 'false' && rawMap.blush !== '0';
  }

  const rawBrow = rawMap.eyebrows ?? rawMap.eb;
  const eyebrows = FACE_EYEBROW_OPTIONS.includes(rawBrow as FaceEyebrowStyle)
    ? (rawBrow as FaceEyebrowStyle)
    : base.eyebrows ?? 'none';

  const rawCheek = rawMap.cheekStyle ?? rawMap.ck;
  const cheekStyle = FACE_CHEEK_OPTIONS.includes(rawCheek as FaceCheekStyle)
    ? (rawCheek as FaceCheekStyle)
    : blush
      ? 'blush'
      : 'none';

  return {
    eyes,
    eyeScale: readNumber('eyeScale', base.eyeScale, 0.75, 1.3),
    eyeY: readNumber('eyeY', base.eyeY, -12, 12),
    eyeSpacing: readNumber('eyeSpacing', base.eyeSpacing, -8, 8),
    nose,
    noseScale: readNumber('noseScale', base.noseScale, 0.75, 1.3),
    noseY: readNumber('noseY', base.noseY, -10, 10),
    mouth,
    mouthScale: readNumber('mouthScale', base.mouthScale, 0.75, 1.3),
    mouthY: readNumber('mouthY', base.mouthY, -10, 10),
    blush: cheekStyle === 'blush',
    eyebrows,
    cheekStyle,
  };
}

/**
 * 구글 시트 `멤버` 탭의 CSV 문자열을 MemberConfig 배열로 변환하는 함수
 * - 한국어 헤더(닉네임, 소속단체, 담당역할 등)와 영문 헤더를 모두 자동 인식합니다.
 * @param csvText - 구글 시트 CSV 원본 텍스트
 * @param songs - 곡 제목/ID 매칭용 전체 곡 목록
 * @param maxMembers - 최대 반영할 멤버 수(미지정 시 전체 반영)
 * @returns 파싱된 서클 멤버 목록
 */
export function parseMembersCsv(
  csvText: string,
  songs: SongConfig[],
  maxMembers?: number
): MemberConfig[] {
  const rows = parseCsvRows(csvText).filter((row) =>
    row.some((cell) => cell.length > 0)
  );
  if (rows.length < 2) return [];

  const headerRow = rows[0].map((cell) =>
    cell.toLowerCase().replace(/\s+/g, '')
  );

  const findCol = (candidates: string[], fallbackIdx: number): number => {
    const found = headerRow.findIndex((header) => candidates.includes(header));
    return found >= 0 ? found : fallbackIdx;
  };
  /** 선택 다국어 열처럼 없을 수도 있는 헤더를 찾는 보조 함수 (없으면 -1 반환) */
  const findOptionalCol = (candidates: string[]): number =>
    headerRow.findIndex((header) => candidates.includes(header));

  const nicknameCol = findCol(['닉네임', 'nickname', '이름', '별명'], 0);
  const groupCol = findCol(['소속단체', '단체', 'group', 'groupid'], 1);
  const roleCol = findCol(['담당역할', '담당', '역할', 'role'], 2);
  const expCol = findCol(['타이코력', '경력', 'experience'], 3);
  const statusCol = findCol(['소속/학년', '학년', '소속', '현재정보', 'status'], 4);
  const personalityCol = findCol(['성격', 'personality'], 5);
  const traitsCol = findCol(['특징', 'traits'], 6);
  const favTaikoCol = findCol(['좋아하는타이코', '최애타이코', 'favoritetaiko'], 7);
  const oneLinerCol = findCol(['한마디', '인사말', 'oneliner'], 8);
  const songsCol = findCol(['연주가능곡', '가능곡', 'playablesongs', 'songs'], 9);
  const hairCol = findCol(['헤어', '머리', '머리스타일', 'hair'], 10);
  const instrumentCol = findCol(['장비악기', '장비타이코', '악기', 'instrument', 'equippedinstrument'], 11);
  const faceCol = findCol(['얼굴코드', '얼굴', 'face', 'facecode'], 12);
  const illustrationCol = findCol(['일러스트경로', '일러스트', 'illustration'], 13);
  const accessoriesCol = findOptionalCol([
    '장식',
    '액세서리',
    '악세서리',
    '装飾',
    'アクセサリー',
    'accessories',
    'accessory',
  ]);

  // 선택 다국어 열(_JA / _KO): 시트에 해당 열이 없으면 -1
  const expJaCol = findOptionalCol(['타이코력_ja', 'experience_ja']);
  const expKoCol = findOptionalCol(['타이코력_ko', 'experience_ko']);
  const statusJaCol = findOptionalCol(['소속학년_ja', '소속/학년_ja', 'status_ja']);
  const statusKoCol = findOptionalCol(['소속학년_ko', '소속/학년_ko', 'status_ko']);
  const personalityJaCol = findOptionalCol(['성격_ja', 'personality_ja']);
  const personalityKoCol = findOptionalCol(['성격_ko', 'personality_ko']);
  const traitsJaCol = findOptionalCol(['특징_ja', 'traits_ja']);
  const traitsKoCol = findOptionalCol(['특징_ko', 'traits_ko']);
  const oneLinerJaCol = findOptionalCol(['한마디_ja', 'oneliner_ja']);
  const oneLinerKoCol = findOptionalCol(['한마디_ko', 'oneliner_ko']);

  const defaultRoutes = ['park_grass_a', 'park_grass_b', 'park_grass_c', 'park_grass_d'];
  const parsedMembers: MemberConfig[] = [];

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    // 지정된 최대 인원(예: 13행 爽까지 12명)에 도달하면 중단
    if (maxMembers !== undefined && parsedMembers.length >= maxMembers) break;

    const row = rows[rowIndex];
    const readOpt = (colIdx: number): string => {
      if (colIdx < 0) return '';
      const val = (row[colIdx] ?? '').trim();
      // 구글 시트 번역 수식 오류 토큰(#ERROR! 등)은 무시해 기본값으로 폴백
      return val.startsWith('#') ? '' : val;
    };

    const nickname = (row[nicknameCol] ?? '').trim();
    // 닉네임이 비어 있는 빈 행은 안전하게 건너뜀
    if (!nickname) continue;

    const groupId = resolveGroupId(row[groupCol] ?? '');
    const group = getTaikoGroupById(groupId);
    // 장비악기 칸이 비어 있을 때는 담당역할 -> 좋아하는타이코 순으로 자동 보완 (명시적 '없음'은 유지)
    const rawInstrumentCell = (row[instrumentCol] ?? '').trim();
    const resolvedInstrumentSource =
      rawInstrumentCell || (row[roleCol] ?? '').trim() || (row[favTaikoCol] ?? '').trim();
    const equippedInstrument = resolveEquippedInstrument(resolvedInstrumentSource);
    const hair = resolveHairStyle(row[hairCol] ?? '');
    const face = parseFaceCode(row[faceCol] ?? '', nickname, group.species);
    const accessories = resolveAccessories(readOpt(accessoriesCol));
    const playableSongs = resolvePlayableSongs(row[songsCol] ?? '', songs);

    const role = (row[roleCol] ?? '').trim() || '타이코 멤버';
    const rawExp = (row[expCol] ?? '').trim();
    const rawStatus = (row[statusCol] ?? '').trim();
    const rawPersonality = (row[personalityCol] ?? '').trim();
    const rawTraits = (row[traitsCol] ?? '').trim();
    const favoriteTaiko = (row[favTaikoCol] ?? '').trim() || role;
    const rawOneLiner = (row[oneLinerCol] ?? '').trim();

    const defaultStatusJa =
      groupId === 'group_tsurukamekai'
        ? '長岡技術科学大学 鶴亀会'
        : '長岡造形大学 転太鼓舞';
    const defaultStatusKo = group.affiliation;

    const experience = rawExp || '타이코력 1년';
    const status = rawStatus || defaultStatusKo;
    const personality = rawPersonality || '즐겁게 타이코를 치는 멤버';
    const traits = rawTraits || '북소리가 들리면 달려옴';
    const oneLiner = rawOneLiner || '같이 신나게 두드려 봐요!';
    const illustration =
      sanitizeIllustrationUrl(row[illustrationCol] ?? '') ||
      `/images/characters/m${String(rowIndex).padStart(2, '0')}.webp`;

    const i18nJa = {
      experience: readOpt(expJaCol) || rawExp || '太鼓歴1年',
      status: readOpt(statusJaCol) || rawStatus || defaultStatusJa,
      personality: readOpt(personalityJaCol) || rawPersonality || '楽しく太鼓を叩くメンバー',
      traits: readOpt(traitsJaCol) || rawTraits || '太鼓の音が聞こえると駆けつける',
      favoriteTaiko,
      oneLiner: readOpt(oneLinerJaCol) || rawOneLiner || '一緒に楽しく叩きましょう！',
    };
    const i18nKo = {
      experience: readOpt(expKoCol) || experience,
      status: readOpt(statusKoCol) || status,
      personality: readOpt(personalityKoCol) || personality,
      traits: readOpt(traitsKoCol) || traits,
      favoriteTaiko,
      oneLiner: readOpt(oneLinerKoCol) || oneLiner,
    };

    parsedMembers.push({
      id: `sheet-m${rowIndex}`,
      nickname,
      role,
      illustration,
      appearance: {
        groupId,
        hair,
        equippedInstrument,
        face,
        accessories,
      },
      route: defaultRoutes[(rowIndex - 1) % defaultRoutes.length],
      playableSongs,
      profile: {
        experience,
        status,
        personality,
        traits,
        favoriteTaiko,
        oneLiner,
        i18n: {
          ja: i18nJa,
          ko: i18nKo,
        },
      },
    });
  }

  return parsedMembers;
}

/**
 * 구글 스프레드시트 공개 CSV 주소에서 최신 서클 멤버 목록을 불러오는 비동기 함수
 * - 주소가 비어 있거나 네트워크 오류/HTML 응답 시 기본 src/data/members.json으로 안전하게 폴백합니다.
 * @param csvUrl - 환경변수(VITE_MEMBERS_CSV_URL)에 설정된 구글 시트 멤버 탭 CSV URL
 * @param fallbackMembers - 연결 실패 시 대신 사용할 기본 멤버 목록
 * @param songs - 연주 가능 곡 매칭용 전체 곡 목록
 * @param maxMembers - 최대 반영할 멤버 수(미지정 시 전체 반영)
 * @returns { members, source } 멤버 목록과 데이터 출처('local' | 'sheet')
 */
export async function loadMembersFromSheet(
  csvUrl: string | undefined,
  fallbackMembers: MemberConfig[],
  songs: SongConfig[],
  maxMembers?: number
): Promise<{ members: MemberConfig[]; source: MembersSource }> {
  const trimmedUrl = csvUrl?.trim();
  if (!trimmedUrl) {
    return { members: fallbackMembers, source: 'local' };
  }

  if (!trimmedUrl.startsWith('https://') && !trimmedUrl.startsWith('http://')) {
    return { members: fallbackMembers, source: 'local' };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(trimmedUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const csvText = await response.text();
    if (
      csvText.trimStart().startsWith('<!DOCTYPE') ||
      csvText.trimStart().startsWith('<html')
    ) {
      throw new Error(
        'CSV 대신 HTML 페이지가 반환되었습니다. 웹에 게시 설정이 전체 문서(또는 멤버 탭)로 되어 있는지 확인해 주세요.'
      );
    }

    const sheetMembers = parseMembersCsv(csvText, songs, maxMembers);
    if (sheetMembers.length === 0) {
      return { members: fallbackMembers, source: 'local' };
    }

    return { members: sheetMembers, source: 'sheet' };
  } catch (error) {
    console.warn(
      '[Members] 구글 시트 멤버 목록을 불러오지 못해 기본 members.json을 표시합니다:',
      error
    );
    return { members: fallbackMembers, source: 'local' };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
