import { memo, useEffect } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { Edges, Html } from '@react-three/drei';
import type { GroupHideoutConfig, HideoutShapeVariant } from '../types/world';
import { useI18n } from '../i18n/I18nContext';
import { GlbModel } from './GlbModel';

interface GroupHideoutProps {
  /** spaces.json에 정의된 지역 타이코 단체 아지트 설정 */
  hideout: GroupHideoutConfig;
  /** 플레이어가 이 아지트의 상호작용 반경 안에 들어와 있는지 여부 */
  isPlayerNear: boolean;
  /** 탐색 화면이 활성화되어 [! E] 말풍선과 클릭을 받을 수 있는지 여부 */
  isInteractionActive: boolean;
  /** 가까워진 상태에서 아지트 또는 [!] 말풍선을 눌렀을 때 단체 소개를 여는 콜백 */
  onSelect: (hideout: GroupHideoutConfig) => void;
}

/**
 * 기본 큐브 형태 임시 아지트 모델
 */
function PlaceholderHideoutCube({ color, borderColor }: { color: string; borderColor: string }) {
  return (
    <group>
      {/* 단체 아지트 메인 큐브 (바탕색 + 선명한 테두리 Edges 적용) */}
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[1.65, 1.6, 1.65]} />
        <meshStandardMaterial color={color} roughness={0.78} />
        <Edges scale={1.005} threshold={15} color={borderColor} />
      </mesh>

      {/* 아지트 바닥 테두리 받침 띠 */}
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[1.76, 0.14, 1.76]} />
        <meshStandardMaterial color={borderColor} roughness={0.85} />
      </mesh>

      {/* 아지트 지붕 테두리 장식 띠 */}
      <mesh position={[0, 1.63, 0]}>
        <boxGeometry args={[1.76, 0.1, 1.76]} />
        <meshStandardMaterial color={borderColor} roughness={0.85} />
      </mesh>
    </group>
  );
}

/**
 * 鶴亀会 상징 조형물 (좌뒤: 긴 목 + 둥근 머리 + 오른쪽을 향한 뾰족 부리)
 * - 추후 hideout_tsurukamekai.glb가 추가되면 자동으로 교체됩니다.
 */
function PlaceholderCraneHideout() {
  return (
    <group rotation={[0, 0.12, 0]}>
      {/* 따뜻한 원형 받침 기단 */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[1.45, 1.65, 0.16, 16]} />
        <meshStandardMaterial color="#8f7268" roughness={0.88} />
      </mesh>

      {/* 아래 목 기둥 (살짝 왼쪽 뒤에서 솟아오름) */}
      <mesh position={[-0.28, 0.95, -0.05]} rotation={[0, 0, -0.14]}>
        <cylinderGeometry args={[0.38, 0.5, 1.85, 12]} />
        <meshStandardMaterial color="#b58c7e" roughness={0.86} />
      </mesh>

      {/* 위 목 연결부 */}
      <mesh position={[-0.08, 2.05, 0]} rotation={[0, 0, -0.22]}>
        <cylinderGeometry args={[0.34, 0.4, 0.95, 12]} />
        <meshStandardMaterial color="#b58c7e" roughness={0.86} />
      </mesh>

      {/* 커다란 둥근 머리 구체 */}
      <mesh position={[0.12, 2.95, 0.08]}>
        <sphereGeometry args={[1.38, 18, 16]} />
        <meshStandardMaterial color="#a679a3" roughness={0.82} />
      </mesh>

      {/* 오른쪽(+X) 살짝 아래로 뻗은 뾰족한 부리 */}
      <mesh position={[1.48, 2.48, 0.18]} rotation={[0, 0, -Math.PI / 2 - 0.18]}>
        <coneGeometry args={[0.34, 1.9, 10]} />
        <meshStandardMaterial color="#b682a6" roughness={0.8} />
      </mesh>
    </group>
  );
}

/**
 * 転太鼓舞 상징 조형물 (중앙뒤: 큰 반구형 돔 + 쫑긋한 타원형 토끼 귀 2개)
 * - 추후 hideout_tentaikomai.glb가 추가되면 자동으로 교체됩니다.
 */
function PlaceholderRabbitDomeHideout() {
  return (
    <group rotation={[0, -0.06, 0]}>
      {/* 반구형 돔 본체 */}
      <mesh position={[0, -0.1, 0]}>
        <sphereGeometry args={[2.25, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color="#c97b9b" roughness={0.82} />
      </mesh>

      {/* 왼쪽 토끼 귀 (연두 파스텔) */}
      <mesh position={[-0.55, 2.65, 0.1]} rotation={[0.08, 0, 0.14]} scale={[0.56, 1.25, 0.45]}>
        <sphereGeometry args={[0.85, 14, 12]} />
        <meshStandardMaterial color="#8eb88a" roughness={0.82} />
      </mesh>

      {/* 오른쪽 토끼 귀 (크림 옐로우 파스텔) */}
      <mesh position={[0.72, 2.52, -0.05]} rotation={[-0.08, 0, -0.32]} scale={[0.56, 1.25, 0.45]}>
        <sphereGeometry args={[0.85, 14, 12]} />
        <meshStandardMaterial color="#cbb983" roughness={0.82} />
      </mesh>

      {/* 앞면 아치형 출입구 장식 */}
      <mesh position={[0, 0.55, 2.02]}>
        <boxGeometry args={[0.88, 1.1, 0.35]} />
        <meshStandardMaterial color="#4b3544" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.1, 2.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.44, 0.44, 0.35, 12]} />
        <meshStandardMaterial color="#4b3544" roughness={0.9} />
      </mesh>
    </group>
  );
}

/**
 * 추후 추가될 3번째 단체용 코알라 돔 조형물 (우측 외곽)
 * - 둥근 돔 + 양옆 큰 둥근 코알라 귀 2개 + 앞면 코알라 코/눈 포인트
 */
function PlaceholderKoalaDomeHideout() {
  return (
    <group rotation={[0, -Math.PI / 3.4, 0]}>
      {/* 반구형 돔 본체 */}
      <mesh position={[0, -0.06, 0]}>
        <sphereGeometry args={[1.85, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color="#c07aa2" roughness={0.82} />
      </mesh>

      {/* 왼쪽 코알라 둥근 귀 */}
      <group position={[-1.12, 1.62, 0.25]}>
        <mesh>
          <sphereGeometry args={[0.68, 14, 12]} />
          <meshStandardMaterial color="#cab785" roughness={0.84} />
        </mesh>
        <mesh position={[0, 0, 0.32]} scale={[0.65, 0.65, 0.45]}>
          <sphereGeometry args={[0.52, 10, 10]} />
          <meshStandardMaterial color="#f5e6d3" roughness={0.88} />
        </mesh>
      </group>

      {/* 오른쪽 코알라 둥근 귀 */}
      <group position={[1.12, 1.56, -0.15]}>
        <mesh>
          <sphereGeometry args={[0.66, 14, 12]} />
          <meshStandardMaterial color="#7f9ec4" roughness={0.84} />
        </mesh>
        <mesh position={[0, 0, 0.32]} scale={[0.65, 0.65, 0.45]}>
          <sphereGeometry args={[0.5, 10, 10]} />
          <meshStandardMaterial color="#e6eef8" roughness={0.88} />
        </mesh>
      </group>

      {/* 앞면 귀여운 코알라 코 (타원) & 눈 2개 */}
      <mesh position={[0, 0.96, 1.68]} scale={[0.26, 0.4, 0.2]}>
        <sphereGeometry args={[0.75, 12, 10]} />
        <meshStandardMaterial color="#2d3142" roughness={0.7} />
      </mesh>
      <mesh position={[-0.48, 1.08, 1.56]}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshStandardMaterial color="#2d3142" roughness={0.6} />
      </mesh>
      <mesh position={[0.48, 1.08, 1.56]}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshStandardMaterial color="#2d3142" roughness={0.6} />
      </mesh>
    </group>
  );
}

/**
 * shapeVariant 값에 따라 아지트 조형물 높이/그림자/임시 메쉬 규격을 반환하는 헬퍼
 */
function getVariantLayout(variant: HideoutShapeVariant | undefined): {
  shadowRadius: number;
  ringRadiusOffset: number;
  nameplateY: number;
  bubbleY: number;
} {
  switch (variant) {
    case 'crane':
      return { shadowRadius: 2.25, ringRadiusOffset: 0, nameplateY: 4.85, bubbleY: 5.55 };
    case 'rabbit_dome':
      return { shadowRadius: 2.55, ringRadiusOffset: 0, nameplateY: 4.25, bubbleY: 4.95 };
    case 'koala_dome':
      return { shadowRadius: 2.1, ringRadiusOffset: 0, nameplateY: 2.85, bubbleY: 3.45 };
    case 'cube':
    default:
      return { shadowRadius: 1.3, ringRadiusOffset: 0, nameplateY: 2.02, bubbleY: 2.65 };
  }
}

/**
 * 잔디 공원 뒤편~우측 외곽에 배치되는 지역 타이코 단체 상징 아지트 3D 컴포넌트
 * - hideout.modelPath에 실제 Blender GLB 파일이 추가되면 자동으로 건물 모델로 교체됩니다.
 * - React.memo로 감싸 무관한 UI 상태 변경 시 불필요한 재렌더링을 방지합니다.
 */
export const GroupHideout = memo(function GroupHideout({
  hideout,
  isPlayerNear,
  isInteractionActive,
  onSelect,
}: GroupHideoutProps) {
  const { t } = useI18n();
  const [x, y, z] = hideout.position;
  const isInteractive = isInteractionActive && !hideout.comingSoon;
  const layout = getVariantLayout(hideout.shapeVariant);

  useEffect(() => {
    if (!isPlayerNear || !isInteractive) {
      document.body.style.cursor = 'auto';
    }
  }, [isPlayerNear, isInteractive]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!isPlayerNear || !isInteractive) return;
    if (event.delta > 8) return;
    event.stopPropagation();
    onSelect(hideout);
  };

  const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
    if (!isPlayerNear || !isInteractive) return;
    event.stopPropagation();
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
  };

  const fallbackShape = (() => {
    switch (hideout.shapeVariant) {
      case 'crane':
        return <PlaceholderCraneHideout />;
      case 'rabbit_dome':
        return <PlaceholderRabbitDomeHideout />;
      case 'koala_dome':
        return <PlaceholderKoalaDomeHideout />;
      case 'cube':
      default:
        return (
          <PlaceholderHideoutCube
            color={hideout.color}
            borderColor={hideout.borderColor}
          />
        );
    }
  })();

  const labelText = hideout.comingSoon ? t('hideout.koalaComingSoon') : hideout.name;

  return (
    <group
      name={hideout.id}
      position={[x, y, z]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* 가벼운 블롭 그림자 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[layout.shadowRadius, 24]} />
        <meshBasicMaterial color="#3c6e47" transparent opacity={0.34} />
      </mesh>

      {/* 상호작용 가능 범위를 보여주는 바닥 원형 링 (준비 중 아지트는 은은하게만 표시) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry
          args={[hideout.interactRadius - 0.07, hideout.interactRadius, 36]}
        />
        <meshBasicMaterial
          color={isPlayerNear && isInteractive ? '#ffe066' : '#fff8dc'}
          transparent
          opacity={
            hideout.comingSoon
              ? 0.14
              : isPlayerNear && isInteractive
                ? 0.85
                : 0.34
          }
        />
      </mesh>

      {/* 실제 GLB 모델(존재 시 자동 로드) 또는 상징 조형물 */}
      <GlbModel url={hideout.modelPath} fallback={fallbackShape} />

      {/* 아지트 상단 간판 텍스트 */}
      {isInteractionActive && (
        <Html
          position={[0, layout.nameplateY, 0]}
          center
          zIndexRange={[7, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="hideout-nameplate">{labelText}</div>
        </Html>
      )}

      {/* 플레이어가 가까워지면 아지트 위에 뜨는 [! E] 말풍선 */}
      {isPlayerNear && isInteractive && (
        <Html
          position={[0, layout.bubbleY, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'auto' }}
        >
          <button
            type="button"
            className="npc-alert-bubble"
            data-ui-interactive="true"
            aria-label={t('hud.hideoutAria', { name: hideout.name })}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(hideout);
            }}
          >
            <span>!</span>
            <span className="npc-alert-key">E</span>
          </button>
        </Html>
      )}
    </group>
  );
});
