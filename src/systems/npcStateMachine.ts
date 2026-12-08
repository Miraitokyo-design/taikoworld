import type { MemberConfig, SongConfig } from '../types/content';
import type {
  EnsemblePhase,
  EnsembleReadyPose,
  PlayerAction,
  SpaceConfig,
  Vec3,
} from '../types/world';
import { getDistance2D, resolvePlayerPosition } from './collision';
import { lerpAngle } from './inputController';
import { getSongStepNotes, getStepDurationSeconds } from '../utils/songScoreUtils';
import type { ActiveLayerNote } from '../utils/songScoreUtils';

/**
 * NPC 상태머신의 상태 목록
 * - 평소에는 공원 안을 자유롭게 산책(walk) <-> 휴식(idle)을 반복합니다.
 * - 리더 1명이 곡을 제안하면 주변 멤버들이 원형으로 모여 곡별 대기자세(ready_1~3) -> 합주(play)를 진행합니다.
 */
export type NpcState = PlayerAction;

/** 타이코 합주·활동 중 NPC 머리 위로 떠오르는 추임새(掛け声) 문구 목록 */
export const TAIKO_KAKEGOE_PHRASES = ['それ！', 'はっ', 'ちょいさ〜！'] as const;

/** 합주 시작 시 참여자 전원이 다 같이 외치는 구호 */
export const ENSEMBLE_START_KAKEGOE = 'ちょいさ！';

/**
 * NPC 한 명의 실시간 런타임 상태 객체
 */
export interface NpcRuntime {
  memberId: string;
  playableSongs: string[];
  state: NpcState;
  position: Vec3;
  rotationY: number;
  /** 현재 랜덤으로 정해진 산책 목적지 [x, z] */
  targetPoint: [number, number];
  /** idle 상태 유지 남은 시간 (초) */
  stateTimer: number;
  /** 산책/대기 중 가끔 외치는 개인 추임새 타이머 (초) */
  kakegoeTimer: number;
  /** 플레이어가 가까이 다가왔을 때 살짝 고개를 돌리는 Y축 각도 (라디안, 약 ±39° 이내) */
  headLookYaw: number;
  /** 플레이어 근접 시 걸음을 늦추는 속도 배율 (0.38 ~ 1.0) */
  walkSpeedScale: number;
  /** 이번 합주에서 이 NPC가 배정받은 원 둘레 자리 [x, z] */
  ensembleSlot?: [number, number];
  /** 합주 원 둘레 자리에 도착했는지 여부 */
  hasArrivedAtEnsemble?: boolean;
}

/**
 * 리더 제안 -> 주변 5~6명 소집 -> 곡별 대기자세 -> 원형 합주 상태머신 런타임 객체
 */
export interface EnsembleRuntime {
  phase: EnsemblePhase;
  /** 모이기(gathering)·대기자세(ready)·연주(playing) 진행 중 여부 */
  isActive: boolean;
  /** 다음 합주가 시작되기까지의 대기 시간 (초: 최초 8~12초, 이후 30~60초) */
  cooldownTimer: number;
  /** 현재 단계(gathering / ready) 경과 시간 (초) */
  phaseTimer: number;
  /** 이번 합주를 제안한 리더 NPC 인덱스 */
  leaderIndex: number | null;
  /** 현재 합주(또는 소집 중) 곡 정보 */
  activeSong: SongConfig | null;
  /** 곡에 지정된 시작 전 대기자세 클립 ID */
  readyPose: EnsembleReadyPose;
  /** 합주 참여 NPC 인덱스 목록 (리더 포함) */
  participantIndices: number[];
  /** 참여자별 원 둘레 목표 좌표 맵 */
  slotPositions: Record<number, [number, number]>;
  /** 원형 대형의 중심 [x, z] */
  center: [number, number];
  /** 원형 대형 반지름 (m) */
  radius: number;
  /** 리더 자리 기준 각도 (라디안) */
  baseAngle: number;
  /** 참여자 대표 방향 각도 (라디안) */
  facingRotationY: number;
  /** 현재 악보 스텝 누적 타이머 (초) */
  stepTimer: number;
  /** 현재 재생 중인 악보(score) 인덱스 */
  stepIndex: number;
  /** 합주 중 추임새 순환 타이머 (초) */
  kakegoeTimer: number;
  kakegoeSpeakerCursor: number;
}

/** 한 프레임 업데이트 후 외부(오디오·화면 연출)에 알릴 이벤트 결과 */
export interface NpcGroupStepResult {
  /** 이번 프레임에 합주 멀티 레이어 악보에서 재생해야 할 악기별 음표 목록과 곡 정보 */
  ensembleStep: {
    song: SongConfig;
    notes: ActiveLayerNote[];
    stepIndex: number;
  } | null;
  /** 이번 프레임에 추임새를 외친 NPC 목록 */
  kakegoeEvents: Array<{ memberId: string; text: string }>;
}

/** NPC 기본 걷기 속도 (m/s) */
const NPC_WALK_SPEED = 1.32;
/** 합주 소집 시 자리로 이동하는 약간 경쾌한 걷기 속도 (m/s) */
const NPC_GATHER_WALK_SPEED = 1.62;
/** 플레이어 접근 인지 거리 (m) */
const PLAYER_NOTICE_RADIUS = 3.2;
/** 플레이어 근접 시 최소 걸음 속도 배율 */
const MIN_NEAR_PLAYER_SPEED_SCALE = 0.38;
/** 고개를 자연스럽게 돌릴 수 있는 최대 좌우 각도 (라디안) */
const MAX_HEAD_LOOK_YAW = 0.68;
/** NPC 2D 충돌 반지름 (m) */
const NPC_RADIUS = 0.36;
/** 랜덤 목적지 도착 판정 거리 (m) */
const ARRIVAL_THRESHOLD = 0.28;
/** 합주 자리 도착 판정 거리 (m) */
const SLOT_ARRIVAL_THRESHOLD = 0.26;
/** NPC 간 최소 어깨 간격 (m) */
const MIN_NPC_SPACING = 0.78;

/** 첫 입장 후 첫 합주까지 대기 시간 (초) */
const INITIAL_ENSEMBLE_DELAY_MIN = 8;
const INITIAL_ENSEMBLE_DELAY_MAX = 12;
/** 1곡 완료 후 다음 합주까지 대기 텀 (초: 30초 ~ 60초) */
const ENSEMBLE_COOLDOWN_MIN = 30;
const ENSEMBLE_COOLDOWN_MAX = 60;

/** 합주 원형 대형 반지름 (m — 지름 ~4.1m로 가운데에 플레이어 1명이 여유롭게 설 수 있는 크기) */
const ENSEMBLE_CIRCLE_RADIUS = 2.05;
/** 랜덤 리더를 우선 선정할 광장 중심 반경 (m — 너무 구석에서 시작되지 않도록 중앙 영역 우선) */
const LEADER_CENTER_ZONE_RADIUS = 7.5;
/** 합주 원 중심이 광장 중심으로부터 벗어날 수 있는 최대 반경 (m) */
const MAX_ENSEMBLE_CENTER_RADIUS = 7.5;
/** 곡을 모르는 NPC를 보충 소집할 때 사용하는 최대 거리 범위 (m) */
const GATHER_FALLBACK_RADIUS = 9.5;
/** 모이는 단계 최대 대기 시간 (초 — 2명 이상 모이면 바로 대기자세로 넘어가 지루하지 않게 함) */
const GATHER_MAX_WAIT_SECONDS = 7.5;
const GATHER_HARD_CAP_SECONDS = 9.5;
/** 연주 시작 전 곡별 대기자세 유지 시간 (초) */
const READY_HOLD_SECONDS = 2.2;

/**
 * 최소~최대 범위의 난수를 반환하는 보조 함수
 */
function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * 타이코 추임새 목록에서 무작위로 하나를 뽑는 보조 함수
 */
function pickRandomKakegoe(): string {
  const index = Math.floor(Math.random() * TAIKO_KAKEGOE_PHRASES.length);
  return TAIKO_KAKEGOE_PHRASES[index];
}

/** 각도 차이를 -PI ~ +PI 범위로 정규화하는 보조 함수 */
function normalizeAngleDiff(angle: number): number {
  let diff = angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * 공간의 이동 가능 영역(원형 또는 사각형) 안에서 장애물을 피한 랜덤 좌표를 뽑는 함수
 */
export function pickRandomWalkablePoint(space: SpaceConfig): [number, number] {
  const { walkableBounds } = space;
  let rawX = 0;
  let rawZ = 0;

  if (walkableBounds.shape === 'circle') {
    const angle = Math.random() * Math.PI * 2;
    const maxR = Math.max(1, walkableBounds.radius - 1.1);
    const radius = Math.sqrt(Math.random()) * maxR;
    rawX = walkableBounds.centerX + Math.cos(angle) * radius;
    rawZ = walkableBounds.centerZ + Math.sin(angle) * radius;
  } else {
    rawX = randomRange(walkableBounds.minX + 0.9, walkableBounds.maxX - 0.9);
    rawZ = randomRange(walkableBounds.minZ + 0.9, walkableBounds.maxZ - 0.9);
  }

  const safe = resolvePlayerPosition(rawX, rawZ, space, NPC_RADIUS);
  return [safe.x, safe.z];
}

/**
 * 전체 NPC 그룹의 초기 런타임 상태와 합주 상태를 생성하는 함수
 */
export function createNpcGroupState(
  members: MemberConfig[],
  space: SpaceConfig
): { npcs: NpcRuntime[]; ensemble: EnsembleRuntime } {
  const npcs: NpcRuntime[] = members.map((member, index) => {
    const route = index < 4 ? space.routes[member.route] : undefined;
    const startXZ: [number, number] =
      route && route.length > 0
        ? [route[0][0], route[0][2]]
        : pickRandomWalkablePoint(space);

    const startSafe = resolvePlayerPosition(startXZ[0], startXZ[1], space, NPC_RADIUS);
    const firstTarget = pickRandomWalkablePoint(space);

    return {
      memberId: member.id,
      playableSongs: member.playableSongs ?? [],
      state: index % 3 === 0 ? 'idle' : 'walk',
      position: [startSafe.x, 0, startSafe.z],
      rotationY: Math.random() * Math.PI * 2,
      targetPoint: firstTarget,
      stateTimer: randomRange(1.0, 2.8),
      kakegoeTimer: randomRange(4.0, 10.0) + index * 1.1,
      headLookYaw: 0,
      walkSpeedScale: 1,
    };
  });

  const ensemble: EnsembleRuntime = {
    phase: 'cooldown',
    isActive: false,
    cooldownTimer: randomRange(INITIAL_ENSEMBLE_DELAY_MIN, INITIAL_ENSEMBLE_DELAY_MAX),
    phaseTimer: 0,
    leaderIndex: null,
    activeSong: null,
    readyPose: 'ready_1',
    participantIndices: [],
    slotPositions: {},
    center: [0, 0],
    radius: ENSEMBLE_CIRCLE_RADIUS,
    baseAngle: 0,
    facingRotationY: 0,
    stepTimer: 0,
    stepIndex: 0,
    kakegoeTimer: 1.2,
    kakegoeSpeakerCursor: 0,
  };

  return { npcs, ensemble };
}

/**
 * 랜덤 리더 1명이 자신이 연주 가능한 곡 중 하나를 떠올려
 * 가까운 NPC 5~6명을 원형 대형으로 소집하는 함수
 */
/**
 * 현재 공간(walkableBounds)의 광장 중심 좌표를 계산하는 함수
 * @param space - 현재 공간 설정
 * @returns [centerX, centerZ] 광장 중심 2D 좌표
 */
function getPlazaCenter(space: SpaceConfig): [number, number] {
  const bounds = space.walkableBounds;
  if (bounds.shape === 'circle') {
    return [bounds.centerX, bounds.centerZ];
  }
  return [(bounds.minX + bounds.maxX) * 0.5, (bounds.minZ + bounds.maxZ) * 0.5];
}

function startRandomLeaderEnsemble(
  npcs: NpcRuntime[],
  ensemble: EnsembleRuntime,
  songs: SongConfig[],
  space: SpaceConfig
): boolean {
  if (songs.length === 0 || npcs.length < 2) return false;

  const songsById = new Map(songs.map((song) => [song.id, song]));
  const [plazaCenterX, plazaCenterZ] = getPlazaCenter(space);

  // 1) 연주 가능한 곡이 최소 1개 이상 있는 NPC 후보 수집 + 광장 중심까지의 거리 계산
  const leaderCandidates: Array<{
    idx: number;
    validSongs: SongConfig[];
    distanceToPlaza: number;
  }> = [];
  for (let i = 0; i < npcs.length; i++) {
    const validSongs = npcs[i].playableSongs
      .map((songId) => songsById.get(songId))
      .filter((song): song is SongConfig => Boolean(song));
    if (validSongs.length > 0) {
      const distanceToPlaza = getDistance2D(
        npcs[i].position[0],
        npcs[i].position[2],
        plazaCenterX,
        plazaCenterZ
      );
      leaderCandidates.push({ idx: i, validSongs, distanceToPlaza });
    }
  }

  if (leaderCandidates.length === 0) return false;

  // 2) 중앙 반경(LEADER_CENTER_ZONE_RADIUS) 내 NPC 우선 선정, 없으면 중심에서 가장 가까운 3명 중 랜덤
  const centeredCandidates = leaderCandidates.filter(
    (candidate) => candidate.distanceToPlaza <= LEADER_CENTER_ZONE_RADIUS
  );
  const candidatePool =
    centeredCandidates.length > 0
      ? centeredCandidates
      : [...leaderCandidates]
          .sort((a, b) => a.distanceToPlaza - b.distanceToPlaza)
          .slice(0, 3);

  const pickedLeader =
    candidatePool[Math.floor(Math.random() * candidatePool.length)];
  const leaderIdx = pickedLeader.idx;
  const leader = npcs[leaderIdx];
  const song =
    pickedLeader.validSongs[Math.floor(Math.random() * pickedLeader.validSongs.length)];
  const readyPose: EnsembleReadyPose = song.readyPose ?? 'ready_1';

  // 3) 리더 주변에서 5~6명의 동료를 가까운 순으로 소집
  //    - 1순위: 해당 곡을 연주할 수 있는 멤버 (거리 제한 없이 가까운 순)
  //    - 2순위: 연주 가능 인원이 5명 미만일 때만 반경 내 가까운 멤버로 최소 5명까지 보충
  const targetCompanionCount = Math.min(
    npcs.length - 1,
    Math.random() < 0.5 ? 5 : 6
  );
  const [lx, , lz] = leader.position;

  const otherWithDist = npcs
    .map((npc, idx) => ({
      idx,
      canPlay: npc.playableSongs.includes(song.id),
      dist: getDistance2D(lx, lz, npc.position[0], npc.position[2]),
    }))
    .filter((entry) => entry.idx !== leaderIdx);

  const playableCompanions = otherWithDist
    .filter((entry) => entry.canPlay)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, targetCompanionCount)
    .map((entry) => entry.idx);

  const recruited = [...playableCompanions];
  const desiredFallbackTotal = Math.min(npcs.length - 1, 5);

  if (recruited.length < desiredFallbackTotal) {
    const nearbyFallback = otherWithDist
      .filter(
        (entry) =>
          !entry.canPlay &&
          !recruited.includes(entry.idx) &&
          entry.dist <= GATHER_FALLBACK_RADIUS
      )
      .sort((a, b) => a.dist - b.dist)
      .slice(0, desiredFallbackTotal - recruited.length)
      .map((entry) => entry.idx);
    recruited.push(...nearbyFallback);
  }

  const participants = [leaderIdx, ...recruited];

  // 4) 리더가 바라보는 방향 앞쪽으로 원 중심 C를 잡고, 광장 중앙 최대 반경(MAX_ENSEMBLE_CENTER_RADIUS) 안으로 제한
  let rawCenterX = lx + Math.sin(leader.rotationY) * ENSEMBLE_CIRCLE_RADIUS;
  let rawCenterZ = lz + Math.cos(leader.rotationY) * ENSEMBLE_CIRCLE_RADIUS;
  const centerDistFromPlaza = getDistance2D(
    rawCenterX,
    rawCenterZ,
    plazaCenterX,
    plazaCenterZ
  );
  if (centerDistFromPlaza > MAX_ENSEMBLE_CENTER_RADIUS && centerDistFromPlaza > 0.0001) {
    // 중심에서 너무 바깥으로 밀리지 않도록 방향 벡터를 유지한 채 최대 반경 위치로 당겨옴
    const ratio = MAX_ENSEMBLE_CENTER_RADIUS / centerDistFromPlaza;
    rawCenterX = plazaCenterX + (rawCenterX - plazaCenterX) * ratio;
    rawCenterZ = plazaCenterZ + (rawCenterZ - plazaCenterZ) * ratio;
  }
  const safeCenter = resolvePlayerPosition(
    rawCenterX,
    rawCenterZ,
    space,
    ENSEMBLE_CIRCLE_RADIUS + 0.15
  );
  const centerX = safeCenter.x;
  const centerZ = safeCenter.z;

  const baseAngle = Math.atan2(lx - centerX, lz - centerZ);
  const slotCount = participants.length;
  const angleStep = (Math.PI * 2) / slotCount;

  // 동료들이 자기 위치에서 가장 가까운 원 둘레 각도 슬롯을 배정받도록 각도 정렬 매칭
  const companionSlots: number[] = [];
  for (let s = 1; s < slotCount; s++) {
    companionSlots.push(baseAngle + angleStep * s);
  }

  const sortedCompanions = [...recruited].sort((aIdx, bIdx) => {
    const aAngle = normalizeAngleDiff(
      Math.atan2(npcs[aIdx].position[0] - centerX, npcs[aIdx].position[2] - centerZ) -
        baseAngle
    );
    const bAngle = normalizeAngleDiff(
      Math.atan2(npcs[bIdx].position[0] - centerX, npcs[bIdx].position[2] - centerZ) -
        baseAngle
    );
    const aPos = aAngle < 0 ? aAngle + Math.PI * 2 : aAngle;
    const bPos = bAngle < 0 ? bAngle + Math.PI * 2 : bAngle;
    return aPos - bPos;
  });

  const slotPositions: Record<number, [number, number]> = {};
  const assignSlot = (npcIdx: number, slotAngle: number) => {
    const rawSlotX = centerX + Math.sin(slotAngle) * ENSEMBLE_CIRCLE_RADIUS;
    const rawSlotZ = centerZ + Math.cos(slotAngle) * ENSEMBLE_CIRCLE_RADIUS;
    const safeSlot = resolvePlayerPosition(rawSlotX, rawSlotZ, space, NPC_RADIUS);
    slotPositions[npcIdx] = [safeSlot.x, safeSlot.z];

    const npc = npcs[npcIdx];
    npc.ensembleSlot = slotPositions[npcIdx];
    const distToSlot = getDistance2D(
      npc.position[0],
      npc.position[2],
      safeSlot.x,
      safeSlot.z
    );
    npc.hasArrivedAtEnsemble = distToSlot <= SLOT_ARRIVAL_THRESHOLD + 0.12;
    npc.state = npc.hasArrivedAtEnsemble ? readyPose : 'walk';
  };

  assignSlot(leaderIdx, baseAngle);
  for (let k = 0; k < sortedCompanions.length; k++) {
    assignSlot(sortedCompanions[k], companionSlots[k]);
  }

  // 5) 합주 상태 전환: gathering 시작
  ensemble.phase = 'gathering';
  ensemble.isActive = true;
  ensemble.phaseTimer = 0;
  ensemble.leaderIndex = leaderIdx;
  ensemble.activeSong = song;
  ensemble.readyPose = readyPose;
  ensemble.participantIndices = participants;
  ensemble.slotPositions = slotPositions;
  ensemble.center = [centerX, centerZ];
  ensemble.radius = ENSEMBLE_CIRCLE_RADIUS;
  ensemble.baseAngle = baseAngle;
  ensemble.facingRotationY = Math.atan2(centerX - lx, centerZ - lz);
  ensemble.stepTimer = getStepDurationSeconds(song.bpm) - 0.35;
  ensemble.stepIndex = 0;
  ensemble.kakegoeTimer = randomRange(2.4, 3.6);
  ensemble.kakegoeSpeakerCursor = 0;

  return true;
}

/**
 * 진행 중인 합주를 종료하고 참여자들을 다시 자유 산책으로 해산시키는 보조 함수
 */
function finishEnsembleToCooldown(
  npcs: NpcRuntime[],
  ensemble: EnsembleRuntime,
  space: SpaceConfig
): void {
  for (const idx of ensemble.participantIndices) {
    const npc = npcs[idx];
    npc.state = 'walk';
    npc.targetPoint = pickRandomWalkablePoint(space);
    npc.ensembleSlot = undefined;
    npc.hasArrivedAtEnsemble = false;
  }

  ensemble.phase = 'cooldown';
  ensemble.isActive = false;
  ensemble.cooldownTimer = randomRange(ENSEMBLE_COOLDOWN_MIN, ENSEMBLE_COOLDOWN_MAX);
  ensemble.phaseTimer = 0;
  ensemble.leaderIndex = null;
  ensemble.activeSong = null;
  ensemble.participantIndices = [];
  ensemble.slotPositions = {};
}

/**
 * 전체 NPC 그룹 상태머신 + 리더 제안 원형 합주 시스템을 1프레임 진행시키는 핵심 함수
 */
export function stepNpcGroup(
  npcs: NpcRuntime[],
  ensemble: EnsembleRuntime,
  songs: SongConfig[],
  space: SpaceConfig,
  delta: number,
  playerPos?: [number, number]
): NpcGroupStepResult {
  let ensembleStep: NpcGroupStepResult['ensembleStep'] = null;
  const kakegoeEvents: Array<{ memberId: string; text: string }> = [];

  // 1) 합주 상태머신 진행: cooldown -> gathering -> ready -> playing -> cooldown
  if (ensemble.phase === 'cooldown') {
    ensemble.cooldownTimer -= delta;
    if (ensemble.cooldownTimer <= 0) {
      const started = startRandomLeaderEnsemble(npcs, ensemble, songs, space);
      if (!started) {
        ensemble.cooldownTimer = 10;
      }
    }
  } else if (ensemble.phase === 'gathering') {
    ensemble.phaseTimer += delta;
    const arrivedCount = ensemble.participantIndices.filter(
      (idx) => npcs[idx]?.hasArrivedAtEnsemble
    ).length;
    const allArrived = arrivedCount >= ensemble.participantIndices.length;

    // 전원 도착했거나, 충분한 대기시간(7.5s)이 지났으면 대기 자세 단계로 넘겨 지루하지 않게 진행
    if (
      allArrived ||
      (ensemble.phaseTimer >= GATHER_MAX_WAIT_SECONDS && arrivedCount >= 2) ||
      ensemble.phaseTimer >= GATHER_HARD_CAP_SECONDS
    ) {
      ensemble.phase = 'ready';
      ensemble.phaseTimer = 0;
      for (const idx of ensemble.participantIndices) {
        if (npcs[idx].hasArrivedAtEnsemble) {
          npcs[idx].state = ensemble.readyPose;
        }
      }
    }
  } else if (ensemble.phase === 'ready') {
    ensemble.phaseTimer += delta;
    if (ensemble.phaseTimer >= READY_HOLD_SECONDS) {
      ensemble.phase = 'playing';
      ensemble.phaseTimer = 0;
      if (ensemble.activeSong) {
        ensemble.stepTimer = getStepDurationSeconds(ensemble.activeSong.bpm) - 0.35;
      }
      ensemble.stepIndex = 0;

      // 연주 시작 구호 ("ちょいさ！")
      for (const idx of ensemble.participantIndices) {
        if (npcs[idx].hasArrivedAtEnsemble) {
          npcs[idx].state = 'play';
          kakegoeEvents.push({
            memberId: npcs[idx].memberId,
            text: ENSEMBLE_START_KAKEGOE,
          });
        }
      }
    }
  } else if (ensemble.phase === 'playing' && ensemble.activeSong) {
    const song = ensemble.activeSong;
    const stepDuration = getStepDurationSeconds(song.bpm);

    ensemble.stepTimer += delta;
    ensemble.kakegoeTimer -= delta;

    if (ensemble.stepTimer >= stepDuration) {
      ensemble.stepTimer -= stepDuration;

      if (ensemble.stepIndex < song.totalSteps) {
        const notes = getSongStepNotes(song, ensemble.stepIndex);
        if (notes.length > 0) {
          ensembleStep = {
            song,
            notes,
            stepIndex: ensemble.stepIndex,
          };
        }
        ensemble.stepIndex += 1;
      } else {
        // 1곡 완료 -> 전원 산책 해산 + 30~60초 후 다음 곡 시작
        finishEnsembleToCooldown(npcs, ensemble, space);
      }
    }

    // 합주 중 참여자들이 돌아가며 추임새(それ！ / はっ / ちょいさ〜！) 외치기
    if (
      ensemble.phase === 'playing' &&
      ensemble.kakegoeTimer <= 0 &&
      ensemble.participantIndices.length > 0
    ) {
      const arrivedPlayers = ensemble.participantIndices.filter(
        (idx) => npcs[idx]?.hasArrivedAtEnsemble
      );
      if (arrivedPlayers.length > 0) {
        const speakerIdx =
          arrivedPlayers[ensemble.kakegoeSpeakerCursor % arrivedPlayers.length];
        ensemble.kakegoeSpeakerCursor += 1;
        kakegoeEvents.push({
          memberId: npcs[speakerIdx].memberId,
          text: pickRandomKakegoe(),
        });
      }
      ensemble.kakegoeTimer = randomRange(1.9, 3.2);
    }
  }

  const participantSet = new Set(ensemble.participantIndices);
  const [centerX, centerZ] = ensemble.center;

  // 2) 개별 NPC 이동/포즈 업데이트 (소집된 멤버 vs 범위 밖 자유 NPC 분리)
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];

    // 2-A) 현재 합주에 소집된 NPC 처리
    if (ensemble.isActive && participantSet.has(i) && npc.ensembleSlot) {
      const [slotX, slotZ] = npc.ensembleSlot;
      const [curX, , curZ] = npc.position;

      if (!npc.hasArrivedAtEnsemble) {
        const distToSlot = getDistance2D(curX, curZ, slotX, slotZ);
        if (distToSlot <= SLOT_ARRIVAL_THRESHOLD) {
          npc.hasArrivedAtEnsemble = true;
          npc.state = ensemble.phase === 'playing' ? 'play' : ensemble.readyPose;
        } else {
          npc.state = 'walk';
          const dirX = (slotX - curX) / distToSlot;
          const dirZ = (slotZ - curZ) / distToSlot;
          const step = Math.min(NPC_GATHER_WALK_SPEED * delta, distToSlot);
          const resolved = resolvePlayerPosition(
            curX + dirX * step,
            curZ + dirZ * step,
            space,
            NPC_RADIUS
          );
          npc.position[0] = resolved.x;
          npc.position[2] = resolved.z;

          const moveRot = Math.atan2(dirX, dirZ);
          npc.rotationY = lerpAngle(npc.rotationY, moveRot, delta * 9);
          npc.headLookYaw += (0 - npc.headLookYaw) * Math.min(delta * 6, 1);
          npc.walkSpeedScale = 1.18;
          continue;
        }
      }

      // 원 둘레 자리에 도착한 NPC는 원 가운데(center)를 바라보며 대기자세 또는 합주
      npc.state = ensemble.phase === 'playing' ? 'play' : ensemble.readyPose;
      if (getDistance2D(npc.position[0], npc.position[2], centerX, centerZ) > 0.25) {
        const lookCenterRot = Math.atan2(
          centerX - npc.position[0],
          centerZ - npc.position[2]
        );
        npc.rotationY = lerpAngle(npc.rotationY, lookCenterRot, delta * 8);
      }
      npc.headLookYaw += (0 - npc.headLookYaw) * Math.min(delta * 6, 1);
      npc.walkSpeedScale = 1;
      continue;
    }

    // 2-B) 소집 범위 밖의 일반 NPC 처리: 기존처럼 자유 산책/휴식 + 플레이어 근접 반응 유지
    let targetHeadYaw = 0;
    let targetSpeedScale = 1;

    if (playerPos) {
      const [px, pz] = playerPos;
      const distToPlayer = getDistance2D(npc.position[0], npc.position[2], px, pz);

      if (distToPlayer < PLAYER_NOTICE_RADIUS) {
        const proximityRatio = Math.max(
          0,
          Math.min(1, (distToPlayer - 1.1) / (PLAYER_NOTICE_RADIUS - 1.1))
        );
        targetSpeedScale =
          MIN_NEAR_PLAYER_SPEED_SCALE +
          (1 - MIN_NEAR_PLAYER_SPEED_SCALE) * proximityRatio;

        const angleToPlayer = Math.atan2(
          px - npc.position[0],
          pz - npc.position[2]
        );
        const relAngle = normalizeAngleDiff(angleToPlayer - npc.rotationY);

        if (Math.abs(relAngle) <= Math.PI * 0.72) {
          targetHeadYaw = Math.max(
            -MAX_HEAD_LOOK_YAW,
            Math.min(MAX_HEAD_LOOK_YAW, relAngle)
          );
        }
      }
    }

    npc.headLookYaw += (targetHeadYaw - npc.headLookYaw) * Math.min(delta * 6.5, 1);
    npc.walkSpeedScale += (targetSpeedScale - npc.walkSpeedScale) * Math.min(delta * 6, 1);

    npc.kakegoeTimer -= delta;
    if (npc.kakegoeTimer <= 0) {
      kakegoeEvents.push({
        memberId: npc.memberId,
        text: pickRandomKakegoe(),
      });
      npc.kakegoeTimer = randomRange(9.0, 15.0);
    }

    if (npc.state !== 'idle' && npc.state !== 'walk') {
      npc.state = 'walk';
    }

    if (npc.state === 'idle') {
      npc.stateTimer -= delta;
      if (npc.stateTimer <= 0) {
        npc.targetPoint = pickRandomWalkablePoint(space);
        npc.state = 'walk';
      }
      continue;
    }

    const [curX, , curZ] = npc.position;
    const [targetX, targetZ] = npc.targetPoint;
    const dist = getDistance2D(curX, curZ, targetX, targetZ);

    if (dist <= ARRIVAL_THRESHOLD) {
      npc.state = 'idle';
      npc.stateTimer = randomRange(1.5, 3.8);
      continue;
    }

    const dirX = (targetX - curX) / dist;
    const dirZ = (targetZ - curZ) / dist;
    const step = Math.min(NPC_WALK_SPEED * npc.walkSpeedScale * delta, dist);

    const resolved = resolvePlayerPosition(
      curX + dirX * step,
      curZ + dirZ * step,
      space,
      NPC_RADIUS
    );

    npc.position[0] = resolved.x;
    npc.position[2] = resolved.z;

    const targetRot = Math.atan2(dirX, dirZ);
    npc.rotationY = lerpAngle(npc.rotationY, targetRot, delta * 8);
  }

  // 3) 서로 완전히 포개지지 않도록 최소 어깨 간격 유지 (이미 자리 잡은 합주 NPC는 최대한 보존)
  for (let i = 0; i < npcs.length; i++) {
    for (let j = i + 1; j < npcs.length; j++) {
      const a = npcs[i];
      const b = npcs[j];
      const dx = b.position[0] - a.position[0];
      const dz = b.position[2] - a.position[2];
      const dist = Math.hypot(dx, dz);

      if (dist > 0.0001 && dist < MIN_NPC_SPACING) {
        const push = (MIN_NPC_SPACING - dist) * 0.25;
        const nx = dx / dist;
        const nz = dz / dist;

        // 이미 합주 자리에 선 NPC나, 서 있는('idle') 상태에서 걷는 NPC와 스친 경우는 밀리지 않게 고정해 미끄러짐 방지
        const aLocked =
          Boolean(a.hasArrivedAtEnsemble) || (a.state === 'idle' && b.state === 'walk');
        const bLocked =
          Boolean(b.hasArrivedAtEnsemble) || (b.state === 'idle' && a.state === 'walk');

        if (!aLocked) {
          const nextA = resolvePlayerPosition(
            a.position[0] - nx * (bLocked ? push * 2 : push),
            a.position[2] - nz * (bLocked ? push * 2 : push),
            space,
            NPC_RADIUS
          );
          a.position[0] = nextA.x;
          a.position[2] = nextA.z;
        }
        if (!bLocked) {
          const nextB = resolvePlayerPosition(
            b.position[0] + nx * (aLocked ? push * 2 : push),
            b.position[2] + nz * (aLocked ? push * 2 : push),
            space,
            NPC_RADIUS
          );
          b.position[0] = nextB.x;
          b.position[2] = nextB.z;
        }
      }
    }
  }

  return { ensembleStep, kakegoeEvents };
}
