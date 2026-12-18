import { useEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import type { MemberConfig, SongConfig, TaikoTrackDefinition } from '../types/content';
import type {
  NearbyEnsembleInfo,
  PlayerAction,
  PlayerState,
  SpaceConfig,
} from '../types/world';
import { getDistance2D, resolvePlayerPosition } from '../systems/collision';
import { createNpcGroupState, stepNpcGroup } from '../systems/npcStateMachine';
import { audioManager } from '../systems/audioManager';
import { useI18n } from '../i18n/I18nContext';
import { localizeSongs } from '../i18n/localizeData';
import { Npc } from './Npc';

interface NpcGroupProps {
  /** members.json에서 불러온 전체 서클 NPC 멤버 목록 (향후 15~20명 확장 대응) */
  members: MemberConfig[];
  /** songs.json에서 불러온 멀티 레이어 타이코 곡 목록 */
  songs: SongConfig[];
  /** taikoTracks.json 악기별 음원 매핑 맵 */
  tracksById: Record<string, TaikoTrackDefinition>;
  /** 현재 공간 설정 (2D 경계 및 장애물 충돌 계산용) */
  space: SpaceConfig;
  /** 플레이어 현재 위치 확인용 단일 상태 ref */
  playerStateRef: MutableRefObject<PlayerState>;
  /** 입장 완료 여부 (입장 후에만 합주 배경 북소리 출력) */
  hasEntered: boolean;
  /** 탐색 화면이 활성화되어 NPC 상호작용(! 말풍선)을 표시할 수 있는지 여부 */
  isInteractionActive: boolean;
  /** 플레이어가 현재 합주에 함께 참가 중인지 여부 */
  isPlayerJoinedEnsemble: boolean;
  /** 플레이어에게 가장 가까운 근접 NPC가 바뀔 때 App에 알리는 콜백 (PC E 키 연동용) */
  onNearbyMemberChange: (member: MemberConfig | null) => void;
  /** 플레이어가 합주 중인 그룹 옆에 다가갔거나 합주가 끝났을 때 App에 알리는 콜백 */
  onNearbyEnsembleChange: (info: NearbyEnsembleInfo | null) => void;
  /** 가까워진 NPC를 클릭/탭했을 때 프로필 카드를 여는 콜백 */
  onSelectMember: (member: MemberConfig) => void;
}

/** 플레이어가 NPC에 가까워졌다고 판정하는 거리 (m) */
const NPC_INTERACT_RADIUS = 2.2;
/** 플레이어가 합주 중인 NPC 원형 그룹 옆에 다가가 함께 연주 참가할 수 있는 거리 (m) */
const ENSEMBLE_JOIN_RADIUS = 4.8;

/**
 * 공원의 모든 NPC 멤버들을 하나의 루프에서 통합 관리하는 컴포넌트
 * - 정해진 주기 없이 랜덤으로 산책하다가, 공통 연주 가능 곡이 있는 3명 이상이 바로 옆에 모이면
 *   같은 방향을 바라보며 songs.json 악보에 맞춰 함께 합주합니다.
 * - 15~20명으로 늘어나도 단일 useFrame 루프로 가볍게 동작합니다.
 */
export function NpcGroup({
  members,
  songs,
  tracksById,
  space,
  playerStateRef,
  hasEntered,
  isInteractionActive,
  isPlayerJoinedEnsemble,
  onNearbyMemberChange,
  onNearbyEnsembleChange,
  onSelectMember,
}: NpcGroupProps) {
  const { lang } = useI18n();
  // 전체 NPC 그룹 런타임 상태 + 합주 상태 (단일 useRef로 60fps 관리)
  const groupStateRef = useRef(createNpcGroupState(members, space));
  const ensembleCircleRef = useRef<Mesh | null>(null);
  const [leaderCallout, setLeaderCallout] = useState<{
    memberId: string;
    title: string;
  } | null>(null);
  const lastCalloutSigRef = useRef<string | null>(null);

  // 각 NPC의 3D 그룹·리듬 링·애니메이션 action·고개 돌림·걸음 속도 ref 배열
  const groupRefs = useRef<Array<Group | null>>([]);
  const playRingRefs = useRef<Array<Mesh | null>>([]);
  const actionRefs = useRef<Array<MutableRefObject<PlayerAction>>>(
    members.map((_, idx) => ({
      current: groupStateRef.current.npcs[idx]?.state ?? 'idle',
    }))
  );
  const headLookYawRefs = useRef<Array<MutableRefObject<number>>>(
    members.map(() => ({ current: 0 }))
  );
  const walkSpeedScaleRefs = useRef<Array<MutableRefObject<number>>>(
    members.map(() => ({ current: 1 }))
  );

  // 현재 [!] 말풍선이 떠 있는 가장 가까운 NPC ID 및 근접 합주 시그니처
  const lastNearbyIdRef = useRef<string | null>(null);
  const lastEnsembleSigRef = useRef<string | null>(null);
  const lockedPlayerSpotRef = useRef<[number, number] | null>(null);
  const [nearbyMemberId, setNearbyMemberId] = useState<string | null>(null);
  // useFrame 안에서 매 프레임 localizeSongs를 호출하지 않도록 곡 ID + 언어별 제목 캐시
  const calloutTitleCacheRef = useRef<{
    key: string;
    title: string;
  } | null>(null);

  // 각 NPC별 초기 위치 튜플과 ref 등록 콜백을 고정해 React.memo(Npc)가 무효화되지 않게 유지
  const npcBindings = useMemo(
    () =>
      members.map((member, index) => {
        const runtime = groupStateRef.current.npcs[index];
        return {
          key: member.id,
          initialPosition: [
            runtime.position[0],
            runtime.position[1],
            runtime.position[2],
          ] as [number, number, number],
          initialRotationY: runtime.rotationY,
          registerGroupRef: (group: Group | null) => {
            groupRefs.current[index] = group;
          },
          registerPlayRingRef: (mesh: Mesh | null) => {
            playRingRefs.current[index] = mesh;
          },
        };
      }),
    [members]
  );

  // 멤버별 머리 위 추임새 텍스트 상태 맵
  const [kakegoeMap, setKakegoeMap] = useState<
    Record<string, { id: number; text: string } | null>
  >({});
  const kakegoeSeqRef = useRef(0);
  const kakegoeTimersRef = useRef<Record<string, number>>({});

  // 언마운트 시 남아 있는 추임새 타이머 전부 정리
  useEffect(() => {
    const timers = kakegoeTimersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  // 탐색 모드가 비활성화되면 근접 상태도 깔끔하게 초기화
  useEffect(() => {
    if (!isInteractionActive && lastNearbyIdRef.current !== null) {
      lastNearbyIdRef.current = null;
      setNearbyMemberId(null);
      onNearbyMemberChange(null);
    }
  }, [isInteractionActive, onNearbyMemberChange]);

  // useFrame: 1개의 통합 루프로 모든 NPC 랜덤 배회·근접 공통곡 합주·플레이어 근접 감지 처리
  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const { npcs, ensemble } = groupStateRef.current;

    const [px, , pz] = playerStateRef.current.position;

    const { ensembleStep, kakegoeEvents } = stepNpcGroup(
      npcs,
      ensemble,
      songs,
      space,
      delta,
      [px, pz]
    );

    let closestMember: MemberConfig | null = null;
    let closestDistance = Infinity;
    const ringPulse = 1 + Math.sin(clock.getElapsedTime() * 8) * 0.14;

    // 1) 각 NPC의 3D 변환·행동·고개 돌림·걸음 속도·리듬 링 반영 및 플레이어와의 최단 거리 계산
    for (let i = 0; i < npcs.length; i++) {
      const npc = npcs[i];
      const groupObj = groupRefs.current[i];
      if (groupObj) {
        groupObj.position.set(npc.position[0], npc.position[1], npc.position[2]);
        groupObj.rotation.y = npc.rotationY;
      }

      if (actionRefs.current[i]) {
        actionRefs.current[i].current = npc.state;
      }
      if (headLookYawRefs.current[i]) {
        headLookYawRefs.current[i].current = npc.headLookYaw;
      }
      if (walkSpeedScaleRefs.current[i]) {
        // 이동 속도 0.8배 조정에 맞춰 걷기 모션(발걸음) 속도도 0.8배로 동기화
        walkSpeedScaleRefs.current[i].current = npc.walkSpeedScale * 0.8;
      }

      const ringObj = playRingRefs.current[i];
      if (ringObj) {
        const isEnsembleActive =
          npc.state === 'play' ||
          npc.state === 'ready_1' ||
          npc.state === 'ready_2' ||
          npc.state === 'ready_3';
        ringObj.visible = isEnsembleActive;
        if (isEnsembleActive) {
          ringObj.scale.set(ringPulse, ringPulse, 1);
        }
      }

      if (isInteractionActive) {
        const dist = getDistance2D(px, pz, npc.position[0], npc.position[2]);
        if (dist <= NPC_INTERACT_RADIUS && dist < closestDistance) {
          closestDistance = dist;
          closestMember = members[i];
        }
      }
    }

    // 2) 가장 가까운 근접 NPC가 바뀌었을 때만 상태 및 상위 콜백 갱신
    const nextNearbyId = closestMember ? closestMember.id : null;
    if (nextNearbyId !== lastNearbyIdRef.current) {
      lastNearbyIdRef.current = nextNearbyId;
      setNearbyMemberId(nextNearbyId);
      onNearbyMemberChange(closestMember);
    }

    // 2-1) 리더 NPC 머리 위 곡 제안 알림(gathering / ready 중 표시) & 바닥 원형 대형 링 업데이트
    const leaderNpc =
      ensemble.leaderIndex !== null ? npcs[ensemble.leaderIndex] : undefined;
    const showLeaderCallout =
      isInteractionActive &&
      ensemble.isActive &&
      (ensemble.phase === 'gathering' || ensemble.phase === 'ready') &&
      Boolean(leaderNpc) &&
      Boolean(ensemble.activeSong);

    let nextCalloutTitle = '';
    if (showLeaderCallout && ensemble.activeSong) {
      const cacheKey = `${ensemble.activeSong.id}:${lang}`;
      if (calloutTitleCacheRef.current?.key === cacheKey) {
        nextCalloutTitle = calloutTitleCacheRef.current.title;
      } else {
        nextCalloutTitle =
          localizeSongs([ensemble.activeSong], lang)[0].title.split(' (')[0];
        calloutTitleCacheRef.current = {
          key: cacheKey,
          title: nextCalloutTitle,
        };
      }
    }
    const nextCalloutSig =
      showLeaderCallout && leaderNpc ? `${leaderNpc.memberId}:${nextCalloutTitle}` : null;

    if (nextCalloutSig !== lastCalloutSigRef.current) {
      lastCalloutSigRef.current = nextCalloutSig;
      setLeaderCallout(
        showLeaderCallout && leaderNpc
          ? { memberId: leaderNpc.memberId, title: nextCalloutTitle }
          : null
      );
    }

    if (ensembleCircleRef.current) {
      const showCircle = ensemble.isActive && ensemble.phase !== 'cooldown';
      ensembleCircleRef.current.visible = showCircle;
      if (showCircle) {
        ensembleCircleRef.current.position.set(ensemble.center[0], 0.018, ensemble.center[1]);
        const circlePulse =
          ensemble.phase === 'playing'
            ? 1 + Math.sin(clock.getElapsedTime() * 4.5) * 0.018
            : 1 + Math.sin(clock.getElapsedTime() * 2.2) * 0.012;
        ensembleCircleRef.current.scale.set(
          ensemble.radius * circlePulse,
          ensemble.radius * circlePulse,
          1
        );
      }
    }

    // 2-2) 합주 중인 원형 그룹 옆에 플레이어가 접근했는지 감지 -> [참가 E] 연동 (gathering / ready / playing 모두 지원)
    let nextEnsembleInfo: NearbyEnsembleInfo | null = null;
    if (
      isInteractionActive &&
      ensemble.isActive &&
      ensemble.phase !== 'cooldown' &&
      ensemble.activeSong &&
      ensemble.participantIndices.length > 0
    ) {
      const [centerX, centerZ] = ensemble.center;
      let minDist = getDistance2D(px, pz, centerX, centerZ);
      for (const idx of ensemble.participantIndices) {
        const p = npcs[idx].position;
        const d = getDistance2D(px, pz, p[0], p[2]);
        if (d < minDist) minDist = d;
      }

      if (isPlayerJoinedEnsemble || minDist <= ENSEMBLE_JOIN_RADIUS) {
        // 이미 참가 중이면 최초 배정된 원 둘레 자리를 고정 유지해 걸어가는 도중 목표가 흔들리지 않게 함
        let bestSpot: [number, number];
        if (isPlayerJoinedEnsemble && lockedPlayerSpotRef.current) {
          bestSpot = lockedPlayerSpotRef.current;
        } else {
          // 플레이어가 원 둘레에 서기 좋은 빈 자리 계산 (접근 방향 우선, 다른 NPC 자리와 겹치지 않게 보정)
          const approachAngle =
            getDistance2D(px, pz, centerX, centerZ) > 0.25
              ? Math.atan2(px - centerX, pz - centerZ)
              : ensemble.baseAngle + Math.PI;
          const angleOffsets = [0, 0.36, -0.36, 0.72, -0.72, 1.08, -1.08, Math.PI];
          bestSpot = [px, pz];

          for (const offset of angleOffsets) {
            const testAngle = approachAngle + offset;
            const rawX = centerX + Math.sin(testAngle) * ensemble.radius;
            const rawZ = centerZ + Math.cos(testAngle) * ensemble.radius;
            const safe = resolvePlayerPosition(rawX, rawZ, space, 0.38);
            const overlapsNpc = ensemble.participantIndices.some((idx) => {
              const slot = ensemble.slotPositions[idx];
              return slot ? getDistance2D(safe.x, safe.z, slot[0], slot[1]) < 0.85 : false;
            });
            bestSpot = [safe.x, safe.z];
            if (!overlapsNpc) break;
          }

          if (isPlayerJoinedEnsemble) {
            lockedPlayerSpotRef.current = bestSpot;
          }
        }

        const playerFacing =
          getDistance2D(bestSpot[0], bestSpot[1], centerX, centerZ) > 0.25
            ? Math.atan2(centerX - bestSpot[0], centerZ - bestSpot[1])
            : ensemble.facingRotationY;

        nextEnsembleInfo = {
          songId: ensemble.activeSong.id,
          songTitle: ensemble.activeSong.title,
          phase: ensemble.phase,
          readyPose: ensemble.readyPose,
          leaderMemberId: leaderNpc?.memberId ?? members[0]?.id ?? '',
          participantCount: ensemble.participantIndices.length,
          facingRotationY: playerFacing,
          center: [centerX, centerZ],
          radius: ensemble.radius,
          playerSpot: bestSpot,
        };
      }
    }

    if (!isPlayerJoinedEnsemble || !nextEnsembleInfo) {
      lockedPlayerSpotRef.current = null;
    }

    const nextEnsembleSig = nextEnsembleInfo
      ? `${nextEnsembleInfo.songId}:${nextEnsembleInfo.phase}:${nextEnsembleInfo.participantCount}`
      : null;
    if (nextEnsembleSig !== lastEnsembleSigRef.current) {
      lastEnsembleSigRef.current = nextEnsembleSig;
      onNearbyEnsembleChange(nextEnsembleInfo);
    }

    // 3) 3인 이상 공통곡 합주 중 멀티 레이어 악보의 음표와 다이나믹 볼륨을 그대로 재생
    if (ensembleStep && hasEntered) {
      for (const item of ensembleStep.notes) {
        const trackDef = tracksById[item.instrumentId];
        audioManager.playTrackNote(item.instrumentId, item.note, {
          soundUrl: trackDef?.audioFiles?.[item.note],
          isNpc: true,
          volume: item.volume,
        });
      }
    }

    // 4) 발생한 추임새 이벤트를 각 NPC 머리 위 텍스트로 1.35초간 표시
    if (kakegoeEvents.length > 0 && isInteractionActive) {
      for (const evt of kakegoeEvents) {
        const nextId = ++kakegoeSeqRef.current;
        setKakegoeMap((prev) => ({
          ...prev,
          [evt.memberId]: { id: nextId, text: evt.text },
        }));

        const prevTimer = kakegoeTimersRef.current[evt.memberId];
        if (prevTimer !== undefined) {
          window.clearTimeout(prevTimer);
        }

        kakegoeTimersRef.current[evt.memberId] = window.setTimeout(() => {
          setKakegoeMap((prev) =>
            prev[evt.memberId]?.id === nextId ? { ...prev, [evt.memberId]: null } : prev
          );
        }, 1350);
      }
    }
  });

  return (
    <group name="npc_group">
      {/* 모임·준비·합주 중인 원형 대형을 보여주는 바닥 가이드 링 (반지름 1 기준 -> scale로 ensemble.radius 적용) */}
      <mesh
        ref={ensembleCircleRef}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
      >
        <ringGeometry args={[0.94, 1.0, 48]} />
        <meshBasicMaterial color="#ffe082" transparent opacity={0.48} />
      </mesh>

      {members.map((member, index) => {
        const binding = npcBindings[index];
        return (
          <Npc
            key={binding.key}
            member={member}
            initialPosition={binding.initialPosition}
            initialRotationY={binding.initialRotationY}
            registerGroupRef={binding.registerGroupRef}
            registerPlayRingRef={binding.registerPlayRingRef}
            actionRef={actionRefs.current[index]}
            headLookYawRef={headLookYawRefs.current[index]}
            walkSpeedScaleRef={walkSpeedScaleRefs.current[index]}
            isPlayerNear={nearbyMemberId === member.id}
            isInteractionActive={isInteractionActive}
            floatingKakegoe={kakegoeMap[member.id] ?? null}
            songCallout={
              leaderCallout?.memberId === member.id ? leaderCallout.title : null
            }
            onSelect={onSelectMember}
          />
        );
      })}
    </group>
  );
}
