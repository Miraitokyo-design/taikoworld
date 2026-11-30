import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import type { Group } from 'three';
import type { Obstacle, SpaceConfig, ZonePlaceholderConfig } from '../types/world';
import type { EffectiveWorldAtmosphere } from '../utils/themeResolver';
import { GlbModel } from './GlbModel';

interface SpaceProps {
  /** spaces.json에서 불러온 현재 공간 설정 데이터 */
  space: SpaceConfig;
  /** 기본 배경 테마(잔디 공원·연습실·눈오는 들판 등) 및 시즌 테마가 합산된 분위기 설정 */
  atmosphere: EffectiveWorldAtmosphere;
  /** 사용자가 잔디 바닥을 클릭했을 때 호출되는 콜백 함수 */
  onGroundClick: (point: [number, number]) => void;
}

/** 장식용 임시 꽃의 고정 위치 목록 (15m 원형 광장 전역에 흩뿌려 배치) */
const DECORATIVE_FLOWERS: Array<{ x: number; z: number; color: string }> = [
  { x: -1.8, z: -2.4, color: '#ff8fab' },
  { x: -0.9, z: -3.2, color: '#ffd166' },
  { x: 1.6, z: -2.8, color: '#ffffff' },
  { x: 2.3, z: -4.2, color: '#ff8fab' },
  { x: -4.6, z: -6.8, color: '#ffd166' },
  { x: -5.4, z: -7.5, color: '#ffffff' },
  { x: 0.4, z: -9.8, color: '#ff8fab' },
  { x: 6.2, z: -8.6, color: '#ffd166' },
  { x: 7.4, z: -7.4, color: '#ffffff' },
  { x: -11.2, z: -3.2, color: '#ff8fab' },
  { x: -9.8, z: -1.2, color: '#ffffff' },
  { x: -9.4, z: 3.1, color: '#ffd166' },
  { x: -5.6, z: 3.6, color: '#ffffff' },
  { x: -4.2, z: 6.8, color: '#ff8fab' },
  { x: -8.8, z: 8.6, color: '#ffd166' },
  { x: -2.2, z: 9.2, color: '#ffffff' },
  { x: 1.8, z: 8.4, color: '#ff8fab' },
  { x: 3.1, z: 9.8, color: '#ffd166' },
  { x: 7.8, z: 7.4, color: '#ffffff' },
  { x: 9.2, z: 5.8, color: '#ff8fab' },
  { x: 11.4, z: 1.6, color: '#ffd166' },
  { x: 10.6, z: -5.4, color: '#ffffff' },
  { x: 1.2, z: 3.6, color: '#ffd166' },
  { x: -1.6, z: 5.8, color: '#ffffff' },
  { x: -10.8, z: -7.8, color: '#ffd166' },
  { x: 5.2, z: -5.2, color: '#ff8fab' },
];

/** 360° 외곽 구름 클러스터 1개 구성 데이터 */
interface CloudClusterSpec {
  position: [number, number, number];
  rotationY: number;
  scale: number;
  phase: number;
  speed: number;
}

/** 구름 클러스터 1개 내부의 몽글몽글한 5개 구 배치 (원점 기준 상대 오프셋) */
const CLOUD_PUFF_PARTS: Array<{ pos: [number, number, number]; radius: number }> = [
  { pos: [0, 0.25, 0], radius: 1.55 },
  { pos: [-1.25, -0.05, 0.25], radius: 1.15 },
  { pos: [1.3, -0.1, -0.15], radius: 1.2 },
  { pos: [0.35, 0.95, 0.15], radius: 1.05 },
  { pos: [-0.55, 0.65, -0.55], radius: 0.95 },
];

/**
 * 현재 시즌/배경 테마 분위기에 어울리는 구름 색상을 반환하는 보조 함수
 */
function resolveCloudColor(atmosphere: EffectiveWorldAtmosphere): string {
  const seasonId = atmosphere.seasonTheme.id;
  const envId = atmosphere.environment.id;

  if (seasonId === 'christmas' || seasonId === 'obon') return '#cad8f0';
  if (seasonId === 'graduation') return '#fff0f5';
  if (seasonId === 'winter' || envId === 'snow') return '#eef5fc';
  if (envId === 'sunset') return '#ffe1cc';
  return '#f4f8ff';
}

/**
 * 원형 하늘섬 바깥쪽 이동 불가 경계를 감싸는 360° 몽글몽글 구름 띠 컴포넌트
 * - 카메라가 바라보는 정면 앞쪽(+Z 중앙)은 시야를 가리지 않도록 낮게 깔아 배치합니다.
 * - 추가 GLB 없이 Three.js 기본 구 조합으로 그려 초기 로딩 용량에 0KB 영향을 줍니다.
 */
function CloudBoundaryRing({
  radius,
  cloudColor,
}: {
  radius: number;
  cloudColor: string;
}) {
  const groupRefs = useRef<Array<Group | null>>([]);

  // 18개 구름 클러스터 위치 및 높이 사전 계산
  const clusters = useMemo<CloudClusterSpec[]>(() => {
    const count = 18;
    const list: CloudClusterSpec[] = [];

    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2;
      // 인위적인 원형 정렬을 피하기 위해 결정적(deterministic) 미세 오프셋 부여
      const angle = baseAngle + Math.sin(i * 2.17) * 0.08;
      const dist = radius + 2.35 + Math.cos(i * 1.73) * 0.95;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      // 카메라 정면(+Z) 바로 아래 통로만 높이를 낮춰 광장 시야를 가리지 않게 보호
      const isFrontCorridor = Math.sin(angle) > 0.5 && Math.abs(Math.cos(angle)) < 0.72;
      const baseY = isFrontCorridor
        ? -0.95 + Math.sin(i * 3.1) * 0.3
        : 1.05 + ((i % 3) * 0.72) + Math.cos(i * 1.9) * 0.35;

      const scale = isFrontCorridor ? 0.92 : 1.08 + (i % 3) * 0.18;

      list.push({
        position: [x, baseY, z],
        rotationY: angle + Math.PI / 2,
        scale,
        phase: i * 0.85,
        speed: 0.45 + (i % 4) * 0.1,
      });
    }

    return list;
  }, [radius]);

  // 구름이 하늘 위에서 살랑살랑 떠다니는 미세 부유 모션
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < clusters.length; i++) {
      const obj = groupRefs.current[i];
      if (!obj) continue;
      obj.position.y =
        clusters[i].position[1] + Math.sin(t * clusters[i].speed + clusters[i].phase) * 0.18;
    }
  });

  return (
    <group name="cloud_boundary_ring">
      {clusters.map((cluster, idx) => (
        <group
          key={idx}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          position={cluster.position}
          rotation={[0, cluster.rotationY, 0]}
          scale={cluster.scale}
        >
          {CLOUD_PUFF_PARTS.map((part, pIdx) => (
            <mesh key={pIdx} position={part.pos}>
              <sphereGeometry args={[part.radius, 12, 10]} />
              <meshStandardMaterial
                color={cloudColor}
                roughness={0.95}
                metalness={0}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * 왼편 타이코 체험 존에 추후 3D 받침대형 타이코가 추가될 자리를 표시하는 임시 큐브 컴포넌트
 */
function ZonePlaceholderCube({ item }: { item: ZonePlaceholderConfig }) {
  const [w, h, d] = item.size;
  const [x, y, z] = item.position;

  return (
    <group name={item.id} position={[x, y, z]}>
      {/* 가벼운 블롭 그림자 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[Math.max(w, d) * 0.72, 20]} />
        <meshBasicMaterial color="#3c6e47" transparent opacity={0.3} />
      </mesh>

      {/* 자리 표시용 파스텔 큐브 */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={item.color} roughness={0.82} />
        <Edges scale={1.005} threshold={15} color="#475569" />
      </mesh>
    </group>
  );
}

/** 임시 저폴리 나무 한 그루 컴포넌트 */
function PlaceholderTree({ obstacle }: { obstacle: Obstacle }) {
  return (
    <group position={[obstacle.x, 0, obstacle.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[obstacle.radius * 1.15, 16]} />
        <meshBasicMaterial color="#3c6e47" transparent opacity={0.32} />
      </mesh>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.16, 0.22, 0.8, 8]} />
        <meshStandardMaterial color="#8d5b3c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <dodecahedronGeometry args={[0.82, 0]} />
        <meshStandardMaterial color="#58a55c" roughness={0.85} flatShading />
      </mesh>
      <mesh position={[0.15, 1.85, -0.05]}>
        <dodecahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#72bf6a" roughness={0.85} flatShading />
      </mesh>
    </group>
  );
}

/** 장식용 임시 꽃 한 송이 컴포넌트 */
function PlaceholderFlower({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.16, 6]} />
        <meshStandardMaterial color="#4f9a53" />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <dodecahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
    </group>
  );
}

/**
 * 잔디 공원 3D 공간을 그리는 컴포넌트
 * - 야외 테마에서는 둥근 하늘섬 바닥 + 360° 구름 경계를 표시하고,
 *   실내 연습실 테마에서는 깔끔한 실내 바닥만 유지합니다.
 * - public/models/spaces/space_park_grass.glb 파일이 준비되면 자동으로 Blender 공원 모델로 교체됩니다.
 * - GLB 모델로 교체되더라도 바닥 y = 0에 투명 클릭 평면을 유지해 PC 바닥 클릭 이동이 그대로 동작합니다.
 */
export const Space = memo(function Space({
  space,
  atmosphere,
  onGroundClick,
}: SpaceProps) {
  const { walkableBounds, obstacles, zonePlaceholders } = space;

  // useMemo: space.obstacles가 바뀌지 않는 한 나무 목록 필터링을 매번 다시 수행하지 않음
  const treeObstacles = useMemo(
    () => obstacles.filter((obstacle) => obstacle.id.startsWith('tree_')),
    [obstacles]
  );

  const cloudColor = useMemo(() => resolveCloudColor(atmosphere), [atmosphere]);

  /**
   * 바닥 클릭 시 3D 교차점의 (x, z) 좌표를 상위로 전달하는 핸들러
   * - 모바일 터치(pointerType === 'touch')는 플로팅 조이스틱이 담당하므로 제외합니다.
   */
  const handleGroundPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.nativeEvent.pointerType === 'touch') return;
    event.stopPropagation();
    onGroundClick([event.point.x, event.point.z]);
  };

  // GLB가 아직 없을 때 표시할 하늘섬 원형 광장 또는 실내 연습실 바닥
  const placeholderPark = (
    <group>
      {/* 실내 연습실(showOutdoorDecor=false)일 때만 넓은 실내 바닥 유지 */}
      {!atmosphere.showOutdoorDecor && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}>
          <planeGeometry args={[80, 80]} />
          <meshStandardMaterial color={atmosphere.outerGroundColor} roughness={0.95} />
        </mesh>
      )}

      {walkableBounds.shape === 'circle' ? (
        <group position={[walkableBounds.centerX, 0, walkableBounds.centerZ]}>
          {/* 상단 잔디/실내 원형 바닥 */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
            <circleGeometry args={[walkableBounds.radius, 64]} />
            <meshStandardMaterial color={atmosphere.groundColor} roughness={0.92} />
          </mesh>

          {atmosphere.showOutdoorDecor ? (
            <>
              {/* 야외 하늘섬: 상단 잔디(y=0)와 Z-fighting이 생기지 않도록 경사 테두리 윗면을 y=-0.02 아래로 배치 */}
              <mesh position={[0, -0.28, 0]}>
                <cylinderGeometry
                  args={[walkableBounds.radius, walkableBounds.radius + 0.78, 0.52, 48]}
                />
                <meshStandardMaterial color={atmosphere.borderColor} roughness={0.92} />
              </mesh>
              <mesh position={[0, -1.26, 0]}>
                <cylinderGeometry
                  args={[walkableBounds.radius + 0.78, walkableBounds.radius - 1.4, 1.44, 48]}
                />
                <meshStandardMaterial color={atmosphere.outerGroundColor} roughness={0.95} />
              </mesh>
            </>
          ) : (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
              <circleGeometry args={[walkableBounds.radius + 0.55, 64]} />
              <meshStandardMaterial color={atmosphere.borderColor} roughness={0.92} />
            </mesh>
          )}
        </group>
      ) : (
        <>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[
              (walkableBounds.minX + walkableBounds.maxX) / 2,
              0,
              (walkableBounds.minZ + walkableBounds.maxZ) / 2,
            ]}
          >
            <planeGeometry
              args={[
                walkableBounds.maxX - walkableBounds.minX,
                walkableBounds.maxZ - walkableBounds.minZ,
              ]}
            />
            <meshStandardMaterial color={atmosphere.groundColor} roughness={0.92} />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[
              (walkableBounds.minX + walkableBounds.maxX) / 2,
              -0.02,
              (walkableBounds.minZ + walkableBounds.maxZ) / 2,
            ]}
          >
            <planeGeometry
              args={[
                walkableBounds.maxX - walkableBounds.minX + 0.6,
                walkableBounds.maxZ - walkableBounds.minZ + 0.6,
              ]}
            />
            <meshStandardMaterial color={atmosphere.borderColor} roughness={0.92} />
          </mesh>
        </>
      )}

      {/* 야외 배경에서는 360° 구름 경계, 나무 8그루, 꽃 26송이 표시 */}
      {atmosphere.showOutdoorDecor && walkableBounds.shape === 'circle' && (
        <CloudBoundaryRing radius={walkableBounds.radius} cloudColor={cloudColor} />
      )}

      {atmosphere.showOutdoorDecor &&
        treeObstacles.map((tree) => (
          <PlaceholderTree key={tree.id} obstacle={tree} />
        ))}

      {atmosphere.showOutdoorDecor &&
        DECORATIVE_FLOWERS.map((flower, index) => (
          <PlaceholderFlower
            key={index}
            x={flower.x}
            z={flower.z}
            color={flower.color}
          />
        ))}
    </group>
  );

  return (
    <group name={space.id}>
      {/* 실제 Blender 공간 GLB (있으면 자동 로드) 또는 임시 하늘섬 공원 */}
      <GlbModel url={space.modelPath} fallback={placeholderPark} />

      {/* 왼편 타이코 체험 존에 배치되는 추후 받침대형 타이코 자리 표시 큐브 5개 */}
      {(zonePlaceholders ?? []).map((item) => (
        <ZonePlaceholderCube key={item.id} item={item} />
      ))}

      {/* 어떤 GLB 모델로 교체되더라도 PC 바닥 클릭 이동이 안정적으로 잡히는 투명 바닥 클릭 판 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.002, 0]}
        onPointerDown={handleGroundPointerDown}
      >
        <planeGeometry args={[80, 80]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});
