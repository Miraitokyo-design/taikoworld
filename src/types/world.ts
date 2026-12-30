import type { TrackInstrumentId } from './content';

/**
 * 3D 공간 좌표 [x, y, z] 타입
 * - Blender 내보내기 규칙(+Y Up, 1 = 1m)과 동일하게 사용합니다.
 */
export type Vec3 = [number, number, number];

/**
 * 플레이어가 이동할 수 있는 2D 바닥 경계 타입 (사각형 또는 원형 지원)
 * - 무거운 3D 물리 엔진 대신 2D 좌표 범위·반지름으로 가볍게 경계를 제한합니다.
 */
export type WalkableBounds =
  | {
      shape?: 'rect';
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
    }
  | {
      shape: 'circle';
      centerX: number;
      centerZ: number;
      radius: number;
    };

/**
 * 공간 안의 장애물(북, 나무 등) 2D 원형 충돌 영역 타입
 */
export interface Obstacle {
  id: string;
  type: 'circle';
  x: number;
  z: number;
  radius: number;
}

/**
 * GLB가 아직 없을 때 아지트에 그릴 상징 조형물 형태 종류
 * - cube: 기본 사각 큐브
 * - crane: 학/새 상징 조형물 (鶴亀会)
 * - rabbit_dome: 토끼 귀 돔 조형물 (転太鼓舞)
 * - koala_dome: 코알라 귀 돔 조형물 (추후 3번째 단체 예약)
 */
export type HideoutShapeVariant = 'cube' | 'crane' | 'rabbit_dome' | 'koala_dome';

/**
 * 3D 공간에 배치되는 지역 타이코 단체 아지트 설정 타입
 * - 사용자가 가까이 다가가면 해당 지역 단체 소개 화면으로 연결됩니다.
 */
export interface GroupHideoutConfig {
  id: string;
  /** taikoGuide.json의 localGroups[].id와 연결되는 단체 ID */
  groupId: string;
  /** 화면 표시 이름 (예: "転太鼓舞", "鶴亀会") */
  name: string;
  /** 추후 Blender 아지트 GLB로 바로 교체할 모델 경로 (예: "/models/props/hideout_tentaikomai.glb") */
  modelPath?: string;
  /** GLB가 없을 때 그릴 상징 조형물 형태 (기본값: 'cube') */
  shapeVariant?: HideoutShapeVariant;
  /** 아직 정식 단체가 연결되지 않은 준비 중 아지트 여부 (true면 클릭 모달 생략) */
  comingSoon?: boolean;
  /** 3D 배치 좌표 [x, y, z] */
  position: Vec3;
  /** 바탕 색상 (hex) */
  color: string;
  /** 테두리/강조 색상 (hex) */
  borderColor: string;
  /** 상호작용(! 말풍선)이 활성화되는 접근 반경 (m) */
  interactRadius: number;
}

/**
 * 추후 3D 받침대형 타이코 등이 추가될 예정 자리를 표시하는 임시 큐브 설정 타입
 */
export interface ZonePlaceholderConfig {
  id: string;
  /** 3D 배치 좌표 [x, y, z] */
  position: Vec3;
  /** 가로, 높이, 세로 크기 [w, h, d] (m) */
  size: [number, number, number];
  /** 파스텔 포인트 색상 (hex) */
  color: string;
}

/**
 * 하나의 3D 공간(예: 잔디 공원) 설정 타입 — src/data/spaces.json과 1:1 대응
 */
export interface SpaceConfig {
  id: string;
  name: string;
  modelPath: string;
  spawnPoint: Vec3;
  walkableBounds: WalkableBounds;
  obstacles: Obstacle[];
  /** 추후 더 많은 지역 단체가 늘어나도 JSON에만 추가하면 되는 아지트 목록 */
  hideouts?: GroupHideoutConfig[];
  /** 추후 악기/오브제 추가 예정 자리를 미리 보여주는 임시 큐브 목록 */
  zonePlaceholders?: ZonePlaceholderConfig[];
  routes: Record<string, Vec3[]>;
}

/**
 * 단일 음원 경로 또는 랜덤 재생용 복수 음원 경로 배열 타입
 */
export type SoundSource = string | string[];

/**
 * 타이코 타격음(돈/카) 오디오 파일 경로 타입
 */
export interface InstrumentSounds {
  don: SoundSource;
  ka: SoundSource;
}

/**
 * 체험 가능한 악기(타이코) 설정 타입 — src/data/instruments.json과 1:1 대응
 */
export interface InstrumentConfig {
  id: string;
  name: string;
  modelPath: string;
  /** 북이 올라가는 별도 받침대(据台 등) GLB 경로 — 지정 시 Socket_Drum 노드에 modelPath 북을 자동 부착 */
  standModelPath?: string;
  /** 받침대 GLB 안에서 북을 부착할 소켓 노드 이름 (기본값: "Socket_Drum") */
  drumSocketName?: string;
  /** 전용 GLB가 아직 없을 때 대신 불러올 공유 GLB 경로 (선택) */
  fallbackModelPath?: string;
  /** GLB가 없을 때 그릴 받침대형 북 임시 메쉬 종류 */
  placeholderVariant?: 'nagado' | 'shime' | 'hira' | 'taru';
  /** taikoTracks.json과 연결되는 악기 트랙 ID (연주 시 악기별 음색 구분용) */
  trackId?: TrackInstrumentId;
  /** 3D GLB 모델 표시 배율 (기본값 1, 필요 시 중앙 북 크기 보정) */
  scale?: number;
  /** 3D 모델 Y축 회전 각도 (라디안, 기본값 0) */
  rotationY?: number;
  position: Vec3;
  interactRadius: number;
  sounds: InstrumentSounds;
}

/**
 * 곡별 합주 시작 전 대기자세 애니메이션 클립 종류 (추후 Blender NLA 액션과 1:1 매칭)
 */
export type EnsembleReadyPose = 'ready_1' | 'ready_2' | 'ready_3';

/**
 * 원형 합주 상태머신 단계
 * - cooldown: 자유 산책 대기 중 (첫 합주 8~12초, 이후 30~60초 텀)
 * - gathering: 리더 1명이 곡 알림을 띄우고 주변 5~6명이 원형으로 모이는 중
 * - ready: 모인 멤버들이 곡별 대기자세(ready_1~3)를 취하는 중
 * - playing: 전원 구호("ちょいさ！") 후 원 가운데를 보며 합주 중
 */
export type EnsemblePhase = 'cooldown' | 'gathering' | 'ready' | 'playing';

/**
 * 플레이어의 현재 행동 상태
 * - 추후 멀티플레이 동기화나 애니메이션 연결 시 그대로 확장합니다.
 */
export type PlayerAction = 'idle' | 'walk' | EnsembleReadyPose | 'play' | 'happy';

/**
 * 현재 공원에서 진행 중인 NPC 합주 근처에 플레이어가 다가가 참가할 수 있을 때 전달되는 정보
 */
export interface NearbyEnsembleInfo {
  songId: string;
  songTitle: string;
  phase: 'gathering' | 'ready' | 'playing';
  readyPose: EnsembleReadyPose;
  leaderMemberId: string;
  participantCount: number;
  /** 합주 NPC들이 통일해 바라보고 있는 방향 각도 (라디안) */
  facingRotationY: number;
  /** 원형 대형의 중심 [x, z] */
  center: [number, number];
  /** 원형 대형 반지름 (m) */
  radius: number;
  /** 플레이어가 [참가]를 눌렀을 때 자연스럽게 이동해 설 원 둘레 자리 [x, z] */
  playerSpot: [number, number];
}

/**
 * 플레이어 상태를 하나로 묶어 관리하는 단일 객체 타입
 */
export interface PlayerState {
  position: Vec3;
  rotationY: number;
  action: PlayerAction;
}

/**
 * 2D 평면(X, Z) 이동 방향 및 세기를 나타내는 벡터 타입
 * - 각 값의 크기(길이)는 0 ~ 1 사이로, 조이스틱 기울기나 키보드 방향을 표현합니다.
 */
export interface MoveVector {
  x: number;
  z: number;
}
