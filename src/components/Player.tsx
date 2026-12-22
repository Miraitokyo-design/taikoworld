import { useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Vector3 } from 'three';
import type { Group, Mesh } from 'three';
import type { CharacterAppearance, ThemePropConfig } from '../types/content';
import type {
  GroupHideoutConfig,
  InstrumentConfig,
  MoveVector,
  NearbyEnsembleInfo,
  PlayerAction,
  PlayerState,
  SpaceConfig,
} from '../types/world';
import { getTaikoGroupById } from '../utils/characterAppearance';
import { getDistance2D, resolvePlayerPosition } from '../systems/collision';
import { getKeyboardDirection, lerpAngle } from '../systems/inputController';
import { Character } from './Character';

interface PlayerProps {
  /** 플레이어의 위치·방향·행동을 하나로 관리하는 단일 상태 ref */
  playerStateRef: MutableRefObject<PlayerState>;
  /** 게스트 캐릭터의 5-레이어 외형 설정 (첫 방문 시 랜덤 생성 + localStorage 저장) */
  appearance: CharacterAppearance;
  /** 경계 및 장애물 충돌 계산에 쓰이는 현재 공간 데이터 */
  space: SpaceConfig;
  /** 활성 시즌 이벤트 소품 목록 (크리스마스 트리 원형 구역 진입 시 카메라 줌아웃용) */
  themeProps?: ThemePropConfig[];
  /** 거리 감지에 사용하는 악기 목록 */
  instruments: InstrumentConfig[];
  /** 현재 연주 중인 악기 (탐색 모드일 때는 null) */
  activeInstrument: InstrumentConfig | null;
  /** 입장 화면이나 모달 표시 중에는 이동 입력을 잠시 막는 옵션 */
  canMove: boolean;
  /** 캐릭터 꾸미기 모드 활성화 여부 (true일 때 캐릭터 정면 클로즈업 카메라 작동) */
  isCustomizing: boolean;
  /** 꾸미기 프리뷰 중 캐릭터 좌/우 회전 각도(라디안) */
  customizeRotationOffset: number;
  /** 꾸미기 프리뷰 중 연주('play') 포즈 테스트 여부 */
  isCustomizePlaying: boolean;
  /** 모바일 꾸미기 하단 시트가 접혀 있는지 여부 (접히면 캐릭터 중심 확대) */
  isCustomizeSheetCollapsed: boolean;
  /** 플레이어가 현재 참가 중인 NPC 합주 정보 (미참가 시 null) */
  joinedEnsemble: NearbyEnsembleInfo | null;
  /** 합주 참가 중 이동 입력(WASD/조이스틱)이 들어오면 자연스럽게 참가 종료하는 콜백 */
  onLeaveEnsemble: () => void;
  /** 합주 참가 중 플레이어 머리 위로 떠오르는 추임새 텍스트 */
  playerKakegoe: { id: number; text: string } | null;
  /** PC 마우스 바닥 클릭으로 지정된 이동 목적지 [x, z] */
  targetPoint: [number, number] | null;
  /** 목적지 도착 또는 키보드·조이스틱 전환 시 목적지 표시를 지우는 콜백 */
  onClearTarget: () => void;
  /** 상호작용 반경 안에 들어온 악기가 바뀔 때만 호출되는 콜백 */
  onNearbyInstrumentChange: (instrument: InstrumentConfig | null) => void;
  /** 상호작용 반경 안에 들어온 지역 단체 아지트가 바뀔 때만 호출되는 콜백 */
  onNearbyHideoutChange: (hideout: GroupHideoutConfig | null) => void;
  /** 현재 눌린 키보드 키 목록 ref */
  pressedKeysRef: MutableRefObject<Set<string>>;
  /** 모바일 플로팅 조이스틱 방향 벡터 ref */
  joystickVectorRef: MutableRefObject<MoveVector>;
}

/** 캐릭터 걷기 속도 (초당 미터) */
const MOVE_SPEED = 3.8;
/** 목적지에 도착했다고 판정할 거리 임계값 (m) */
const ARRIVAL_THRESHOLD = 0.12;
/** 쿼터뷰 카메라가 플레이어로부터 떨어져 있는 상대 위치 [x, y, z] (낮은 각도 + 캐릭터 1.5배 확대 시야) */
const CAMERA_OFFSET = new Vector3(0, 5.0, 8.5);
/** 클릭 가능한 지역 단체 아지트 근처에서 건물 전체가 보이도록 한 발짝 물러나며 상승하는 오프셋 */
const HIDEOUT_CAMERA_OFFSET = new Vector3(0, 8.2, 12.2);
/** 크리스마스 트리/이벤트 소품 원형 구역(반지름 4.25m) 안에서 트리 전체가 보이도록 물러나며 상승하는 오프셋 */
const EVENT_PROP_CAMERA_OFFSET = new Vector3(0, 8.8, 13.0);
const EVENT_PROP_CAMERA_RADIUS = 4.25;

/**
 * 게스트 캐릭터의 이동(조이스틱 + WASD + 클릭), 2D 충돌, 악기 근접 감지, 카메라 제어를 처리하는 컴포넌트
 * - 외형과 걷기/연주 애니메이션은 NPC와 동일한 5-레이어 모듈식 Character 컴포넌트를 공유합니다.
 */
export function Player({
  playerStateRef,
  appearance,
  space,
  themeProps,
  instruments,
  activeInstrument,
  canMove,
  isCustomizing,
  customizeRotationOffset,
  isCustomizePlaying,
  isCustomizeSheetCollapsed,
  joinedEnsemble,
  onLeaveEnsemble,
  playerKakegoe,
  targetPoint,
  onClearTarget,
  onNearbyInstrumentChange,
  onNearbyHideoutChange,
  pressedKeysRef,
  joystickVectorRef,
}: PlayerProps) {
  const rootGroupRef = useRef<Group>(null);
  const ensembleRingRef = useRef<Mesh>(null);
  const actionRef = useRef<PlayerAction>(playerStateRef.current.action);
  const group = getTaikoGroupById(appearance.groupId);

  // 장애물에 걸렸을 때 멈추기 위한 타이머 & 직전 근처 악기/아지트 ID
  const stuckTimeRef = useRef(0);
  const lastNearbyIdRef = useRef<string | null>(null);
  const lastNearbyHideoutIdRef = useRef<string | null>(null);

  // 카메라가 부드럽게 따라가기 위한 임시 3D 벡터(매 프레임 객체 생성을 피해 메모리 절약)
  const desiredCameraPosRef = useRef(new Vector3());
  const desiredLookAtRef = useRef(new Vector3());
  const cameraLookAtRef = useRef(
    new Vector3(
      playerStateRef.current.position[0],
      0.4,
      playerStateRef.current.position[2] - 0.3
    )
  );

  // useFrame: Three.js가 매 화면 프레임(약 초당 60회)마다 호출하는 루프 Hook
  useFrame((state, rawDelta) => {
    // 탭 전환 직후 큰 시간 간격으로 캐릭터가 순간이동하지 않도록 최대 0.05초로 제한
    const delta = Math.min(rawDelta, 0.05);
    const player = playerStateRef.current;

    // A) 연주 모드일 때: 이동 중지 + 플레이어 상태 'play' + 하단 반원 패드 위쪽(상단 55~60%)에 3D 북이 온전히 보이도록 카메라 프레이밍
    if (activeInstrument) {
      player.action = 'play';
      actionRef.current = 'play';
      const [ix, iy, iz] = activeInstrument.position;
      const isMobilePortrait = state.size.width < 768;
      const isLargeDrum = (activeInstrument.scale ?? 1) >= 1.8;

      const camDist = isLargeDrum
        ? isMobilePortrait
          ? 4.8
          : 4.2
        : isMobilePortrait
          ? 3.5
          : 3.0;
      const camHeight = isLargeDrum ? 2.15 : 1.55;
      const lookY = isLargeDrum
        ? isMobilePortrait
          ? 0.55
          : 0.72
        : isMobilePortrait
          ? 0.12
          : 0.26;

      desiredCameraPosRef.current.set(ix, iy + camHeight, iz + camDist);
      state.camera.position.lerp(desiredCameraPosRef.current, Math.min(delta * 5, 1));

      desiredLookAtRef.current.set(ix, iy + lookY, iz);
      cameraLookAtRef.current.lerp(desiredLookAtRef.current, Math.min(delta * 6, 1));
      state.camera.lookAt(cameraLookAtRef.current);
      return;
    }

    // A-2) 캐릭터 꾸미기 모드일 때: 캐릭터를 카메라 정면(+Z)으로 부드럽게 돌리고 클로즈업
    // - 모바일(세로 화면)은 하단 시트를 피해 캐릭터를 화면 위쪽에 배치
    // - PC(가로 화면)는 우측 패널을 피해 캐릭터를 화면 왼쪽에 배치
    if (isCustomizing) {
      const previewAction: PlayerAction = isCustomizePlaying ? 'play' : 'idle';
      player.action = previewAction;
      actionRef.current = previewAction;

      const [px, py, pz] = player.position;
      const targetRot = customizeRotationOffset;
      player.rotationY = lerpAngle(player.rotationY, targetRot, delta * 10);

      if (rootGroupRef.current) {
        rootGroupRef.current.position.set(px, py, pz);
        rootGroupRef.current.rotation.y = player.rotationY;
      }

      const isMobilePortrait = state.size.width < 768;
      if (isMobilePortrait) {
        if (isCustomizeSheetCollapsed) {
          // 메뉴바를 아래로 접었을 때는 화면 전체를 활용해 캐릭터를 크게 확대
          desiredCameraPosRef.current.set(px, py + 1.05, pz + 2.95);
          desiredLookAtRef.current.set(px, py + 0.68, pz);
        } else {
          // 메뉴바가 펼쳐져 있을 때는 상단 열린 영역에 발끝·허리 타이코·귀까지 모두 담기도록 여유 구도 유지
          desiredCameraPosRef.current.set(px, py + 1.22, pz + 4.05);
          desiredLookAtRef.current.set(px, py + 0.28, pz);
        }
      } else {
        desiredCameraPosRef.current.set(px + 0.62, py + 1.12, pz + 2.75);
        desiredLookAtRef.current.set(px + 0.62, py + 0.72, pz);
      }

      state.camera.position.lerp(desiredCameraPosRef.current, Math.min(delta * 6, 1));
      cameraLookAtRef.current.lerp(desiredLookAtRef.current, Math.min(delta * 7, 1));
      state.camera.lookAt(cameraLookAtRef.current);
      return;
    }

    // A-3) NPC 원형 합주에 함께 참가 중일 때:
    // - 방향키(Arrow*) 또는 모바일 조이스틱 입력 시 합주에서 벗어나 다시 자유 탐색
    // - 아니면 배정된 원 둘레 빈자리(playerSpot)로 부드럽게 이동해 원 가운데(center)를 바라보며 대기자세/합주 자세 유지
    if (joinedEnsemble && canMove) {
      const pressed = pressedKeysRef.current;
      const hasArrowMove =
        pressed.has('ArrowUp') ||
        pressed.has('ArrowDown') ||
        pressed.has('ArrowLeft') ||
        pressed.has('ArrowRight');
      const joyVec = joystickVectorRef.current;
      const joyMag = Math.hypot(joyVec.x, joyVec.z);

      if (hasArrowMove || joyMag > 0.2) {
        onLeaveEnsemble();
      } else {
        const [spotX, spotZ] = joinedEnsemble.playerSpot;
        const [curX, , curZ] = player.position;
        const distToSpot = getDistance2D(curX, curZ, spotX, spotZ);
        let nextAction: PlayerAction =
          joinedEnsemble.phase === 'playing' ? 'play' : joinedEnsemble.readyPose;

        // 이동 판정과 걷기 애니메이션 임계값(0.12m)을 일치시켜 자리까지 걸어가는 동안 미끄러지지 않게 함
        const PLAYER_SPOT_ARRIVAL_THRESHOLD = 0.12;
        let isWalkingToSpot = false;

        if (distToSpot > PLAYER_SPOT_ARRIVAL_THRESHOLD) {
          const step = Math.min(delta * 2.2, distToSpot);
          const dirX = (spotX - curX) / distToSpot;
          const dirZ = (spotZ - curZ) / distToSpot;
          const resolved = resolvePlayerPosition(
            curX + dirX * step,
            curZ + dirZ * step,
            space
          );
          const movedDist = getDistance2D(curX, curZ, resolved.x, resolved.z);

          if (movedDist >= 0.002) {
            player.position[0] = resolved.x;
            player.position[2] = resolved.z;
            isWalkingToSpot = true;
            nextAction = 'walk';
            const walkRot = Math.atan2(dirX, dirZ);
            player.rotationY = lerpAngle(player.rotationY, walkRot, delta * 9);
          }
        }

        const [px, py, pz] = player.position;
        const [cx, cz] = joinedEnsemble.center;
        if (!isWalkingToSpot) {
          const lookCenterRot =
            getDistance2D(px, pz, cx, cz) > 0.25
              ? Math.atan2(cx - px, cz - pz)
              : joinedEnsemble.facingRotationY;
          player.rotationY = lerpAngle(player.rotationY, lookCenterRot, delta * 8);
        }

        player.action = nextAction;
        actionRef.current = nextAction;

        if (rootGroupRef.current) {
          rootGroupRef.current.position.set(px, py, pz);
          rootGroupRef.current.rotation.y = player.rotationY;
        }

        if (ensembleRingRef.current) {
          ensembleRingRef.current.visible = true;
          const pulse = 1 + Math.sin(state.clock.getElapsedTime() * 8) * 0.14;
          ensembleRingRef.current.scale.set(pulse, pulse, 1);
        }

        // 원 전체와 플레이어가 예쁘게 함께 보이는 약간 넓은 쿼터뷰 카메라
        const midX = (px + cx) * 0.5;
        const midZ = (pz + cz) * 0.5;
        desiredCameraPosRef.current.set(midX, 6.6, midZ + 7.6);
        state.camera.position.lerp(desiredCameraPosRef.current, Math.min(delta * 4.5, 1));
        desiredLookAtRef.current.set(cx, 0.55, cz - 0.15);
        cameraLookAtRef.current.lerp(desiredLookAtRef.current, Math.min(delta * 5.5, 1));
        state.camera.lookAt(cameraLookAtRef.current);
        return;
      }
    }

    if (ensembleRingRef.current) {
      ensembleRingRef.current.visible = false;
    }

    const [curX, , curZ] = player.position;
    let moveDirX = 0;
    let moveDirZ = 0;
    let maxStepDistance = MOVE_SPEED * delta;
    let isUsingTapTarget = false;

    if (canMove) {
      // 1) PC 키보드(WASD / 방향키) 입력 확인
      const keyDir = getKeyboardDirection(pressedKeysRef.current);
      const joyVec = joystickVectorRef.current;
      const joyMagnitude = Math.min(1, Math.hypot(joyVec.x, joyVec.z));

      if (keyDir.x !== 0 || keyDir.z !== 0) {
        moveDirX = keyDir.x;
        moveDirZ = keyDir.z;
        stuckTimeRef.current = 0;

        if (targetPoint !== null) {
          onClearTarget();
        }
      } else if (joyMagnitude > 0) {
        // 2) 모바일 플로팅 조이스틱 입력 (기울기 크기에 비례해 천천히~빠르게 이동)
        moveDirX = joyVec.x / joyMagnitude;
        moveDirZ = joyVec.z / joyMagnitude;
        maxStepDistance = MOVE_SPEED * joyMagnitude * delta;
        stuckTimeRef.current = 0;

        if (targetPoint !== null) {
          onClearTarget();
        }
      } else if (targetPoint !== null) {
        // 3) PC 바닥 클릭 목적지까지 이동 방향 계산
        const [targetX, targetZ] = targetPoint;
        const distToTarget = getDistance2D(curX, curZ, targetX, targetZ);

        if (distToTarget <= ARRIVAL_THRESHOLD) {
          stuckTimeRef.current = 0;
          onClearTarget();
        } else {
          moveDirX = (targetX - curX) / distToTarget;
          moveDirZ = (targetZ - curZ) / distToTarget;
          maxStepDistance = Math.min(maxStepDistance, distToTarget);
          isUsingTapTarget = true;
        }
      }
    }

    const isMoving = moveDirX !== 0 || moveDirZ !== 0;

    if (isMoving) {
      // 4) 다음 예상 위치를 계산한 뒤 spaces.json 경계 + 원형 장애물 충돌 보정 적용
      const candidateX = curX + moveDirX * maxStepDistance;
      const candidateZ = curZ + moveDirZ * maxStepDistance;
      const resolved = resolvePlayerPosition(candidateX, candidateZ, space);

      const movedDistance = getDistance2D(curX, curZ, resolved.x, resolved.z);

      // 단일 플레이어 상태 객체 업데이트
      player.position[0] = resolved.x;
      player.position[2] = resolved.z;

      // 이동 방향을 바라보도록 Y축 회전 각도를 부드럽게 보간 (+Z가 캐릭터 정면)
      const targetRotation = Math.atan2(moveDirX, moveDirZ);
      player.rotationY = lerpAngle(player.rotationY, targetRotation, delta * 12);
      player.action = 'walk';

      // 클릭 이동 중 장애물에 정면으로 막혀 제자리에 머물면 자연스럽게 멈춤
      if (isUsingTapTarget) {
        if (movedDistance < 0.003) {
          stuckTimeRef.current += delta;
          if (stuckTimeRef.current > 0.25) {
            stuckTimeRef.current = 0;
            onClearTarget();
          }
        } else {
          stuckTimeRef.current = 0;
        }
      }
    } else {
      player.action = 'idle';
      stuckTimeRef.current = 0;
    }

    // 모듈식 Character 애니메이션에 최신 행동 상태 전달
    actionRef.current = player.action;

    // 5) 계산된 위치·회전을 실제 3D 캐릭터 그룹에 반영
    if (rootGroupRef.current) {
      rootGroupRef.current.position.set(
        player.position[0],
        player.position[1],
        player.position[2]
      );
      rootGroupRef.current.rotation.y = player.rotationY;
    }

    // 6) 근처 악기(interactRadius 이내) 중 가장 가까운 1개 감지 — 상태가 바뀔 때만 상위 콜백 호출
    const [px, , pz] = player.position;
    let foundNearby: InstrumentConfig | null = null;
    let closestInstDist = Infinity;
    for (const inst of instruments) {
      const dist = getDistance2D(px, pz, inst.position[0], inst.position[2]);
      if (dist <= inst.interactRadius && dist < closestInstDist) {
        foundNearby = inst;
        closestInstDist = dist;
      }
    }

    const foundId = foundNearby ? foundNearby.id : null;
    if (foundId !== lastNearbyIdRef.current) {
      lastNearbyIdRef.current = foundId;
      onNearbyInstrumentChange(foundNearby);
    }

    // 6-2) 근처 지역 단체 아지트(interactRadius 이내) 감지 — 바뀔 때만 콜백 호출 (준비 중 아지트는 제외)
    let foundHideout: GroupHideoutConfig | null = null;
    for (const hideout of space.hideouts ?? []) {
      if (hideout.comingSoon) continue;
      const dist = getDistance2D(px, pz, hideout.position[0], hideout.position[2]);
      if (dist <= hideout.interactRadius) {
        foundHideout = hideout;
        break;
      }
    }

    const foundHideoutId = foundHideout ? foundHideout.id : null;
    if (foundHideoutId !== lastNearbyHideoutIdRef.current) {
      lastNearbyHideoutIdRef.current = foundHideoutId;
      onNearbyHideoutChange(foundHideout);
    }

    // 6-3) 활성 시즌 이벤트 소품(크리스마스 트리 등)의 하단 원형 구역(반지름 4.25m) 진입 여부 확인
    let nearbyEventProp: ThemePropConfig | null = null;
    if (themeProps && themeProps.length > 0) {
      for (const prop of themeProps) {
        if (!prop.showPartyFurniture && prop.variant !== 'xmas_tree') continue;
        const dist = getDistance2D(px, pz, prop.position[0], prop.position[2]);
        if (dist <= EVENT_PROP_CAMERA_RADIUS) {
          nearbyEventProp = prop;
          break;
        }
      }
    }

    // 7) 쿼터뷰 카메라: 평소에는 가까운 각도 유지, 아지트/트리 원형 구역에 들어가면 부드럽게 멀어지며 상승
    if (nearbyEventProp) {
      const midX = (px + nearbyEventProp.position[0]) * 0.5;
      const midZ = (pz + nearbyEventProp.position[2]) * 0.5;
      desiredCameraPosRef.current.set(
        midX + EVENT_PROP_CAMERA_OFFSET.x,
        EVENT_PROP_CAMERA_OFFSET.y,
        midZ + EVENT_PROP_CAMERA_OFFSET.z
      );
      desiredLookAtRef.current.set(midX, 1.9, midZ);
    } else if (foundHideout) {
      const midX = (px + foundHideout.position[0]) * 0.5;
      const midZ = (pz + foundHideout.position[2]) * 0.5;
      desiredCameraPosRef.current.set(
        midX + HIDEOUT_CAMERA_OFFSET.x,
        HIDEOUT_CAMERA_OFFSET.y,
        midZ + HIDEOUT_CAMERA_OFFSET.z
      );
      desiredLookAtRef.current.set(midX, 1.5, midZ);
    } else {
      desiredCameraPosRef.current.set(
        px + CAMERA_OFFSET.x,
        CAMERA_OFFSET.y,
        pz + CAMERA_OFFSET.z
      );
      desiredLookAtRef.current.set(px, 0.55, pz - 0.2);
    }

    const camLerpSpeed = nearbyEventProp || foundHideout ? 3.8 : 4.6;
    state.camera.position.lerp(
      desiredCameraPosRef.current,
      Math.min(delta * camLerpSpeed, 1)
    );
    cameraLookAtRef.current.lerp(
      desiredLookAtRef.current,
      Math.min(delta * (camLerpSpeed + 0.6), 1)
    );
    state.camera.lookAt(cameraLookAtRef.current);
  });

  const [initialX, initialY, initialZ] = playerStateRef.current.position;

  return (
    <group
      ref={rootGroupRef}
      name="guest_player"
      position={[initialX, initialY, initialZ]}
      rotation={[0, playerStateRef.current.rotationY, 0]}
    >
      {/* NPC 합주 참가 중일 때만 발밑에 빛나는 단체 컬러 리듬 링 */}
      <mesh
        ref={ensembleRingRef}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
      >
        <ringGeometry args={[0.46, 0.58, 24]} />
        <meshBasicMaterial color={group.happiColor} transparent opacity={0.78} />
      </mesh>

      <Character appearance={appearance} actionRef={actionRef} />

      {/* 합주 참가 중 플레이어가 외치는 추임새(それ！ / はっ / ちょいさ〜！) */}
      {playerKakegoe && (
        <Html
          position={[0, 1.88, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div key={playerKakegoe.id} className="npc-kakegoe-text">
            {playerKakegoe.text}
          </div>
        </Html>
      )}
    </group>
  );
}
