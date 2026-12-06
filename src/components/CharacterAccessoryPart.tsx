import type { AccessoryCatalogItem, AccessoryPlaceholderType } from '../types/content';
import { GlbModel } from './GlbModel';

interface CharacterAccessoryPartProps {
  /** src/data/accessories.json에서 불러온 장식 메타데이터 */
  item: AccessoryCatalogItem;
}

/**
 * Blender GLB(public/models/accessories/acc_*.glb)가 아직 없을 때
 * 장식 종류별로 즉시 보여줄 경량 로우폴리 임시 3D 메쉬 컴포넌트
 */
function PlaceholderAccessoryMesh({ type }: { type: AccessoryPlaceholderType }) {
  // 귀에 다는 귀여운 나비 장식
  if (type === 'butterfly') {
    return (
      <group>
        {/* 나비 몸통 */}
        <mesh rotation={[0.2, 0, 0]}>
          <capsuleGeometry args={[0.011, 0.042, 4, 6]} />
          <meshStandardMaterial color="#3c2a21" roughness={0.65} />
        </mesh>
        {/* 왼쪽 위/아래 날개 */}
        <mesh position={[-0.036, 0.018, -0.005]} rotation={[0.15, -0.35, 0.25]} scale={[1.25, 0.9, 0.22]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshStandardMaterial color="#ff9ec4" roughness={0.55} />
        </mesh>
        <mesh position={[-0.028, -0.018, -0.005]} rotation={[0.15, -0.3, -0.25]} scale={[1.0, 0.75, 0.2]}>
          <sphereGeometry args={[0.024, 8, 8]} />
          <meshStandardMaterial color="#ffd166" roughness={0.55} />
        </mesh>
        {/* 오른쪽 위/아래 날개 */}
        <mesh position={[0.036, 0.018, -0.005]} rotation={[0.15, 0.35, -0.25]} scale={[1.25, 0.9, 0.22]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshStandardMaterial color="#ff9ec4" roughness={0.55} />
        </mesh>
        <mesh position={[0.028, -0.018, -0.005]} rotation={[0.15, 0.3, 0.25]} scale={[1.0, 0.75, 0.2]}>
          <sphereGeometry args={[0.024, 8, 8]} />
          <meshStandardMaterial color="#ffd166" roughness={0.55} />
        </mesh>
      </group>
    );
  }

  // 귀에 다는 작은 리본 핀
  if (type === 'ribbon') {
    return (
      <group>
        <mesh position={[-0.028, 0, 0]} rotation={[0, 0, 0.35]} scale={[1.2, 0.85, 0.45]}>
          <coneGeometry args={[0.032, 0.052, 6]} />
          <meshStandardMaterial color="#e85d75" roughness={0.6} />
        </mesh>
        <mesh position={[0.028, 0, 0]} rotation={[0, 0, -0.35]} scale={[1.2, 0.85, 0.45]}>
          <coneGeometry args={[0.032, 0.052, 6]} />
          <meshStandardMaterial color="#e85d75" roughness={0.6} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.018, 8, 8]} />
          <meshStandardMaterial color="#ff99ad" roughness={0.55} />
        </mesh>
      </group>
    );
  }

  // 시크한 선글라스 (어두운 렌즈 + 뿔테 + 다리)
  if (type === 'sunglasses') {
    return (
      <group>
        {/* 왼쪽·오른쪽 렌즈 & 프레임 */}
        {([-0.072, 0.072] as const).map((xPos) => (
          <group key={xPos} position={[xPos, 0, 0]}>
            <mesh>
              <boxGeometry args={[0.105, 0.062, 0.016]} />
              <meshStandardMaterial color="#1f242d" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.004]}>
              <boxGeometry args={[0.09, 0.048, 0.014]} />
              <meshStandardMaterial color="#2b3344" metalness={0.25} roughness={0.22} />
            </mesh>
          </group>
        ))}
        {/* 중앙 브릿지 */}
        <mesh position={[0, 0.01, 0]}>
          <boxGeometry args={[0.05, 0.016, 0.015]} />
          <meshStandardMaterial color="#1f242d" roughness={0.4} />
        </mesh>
        {/* 좌/우 안경다리 */}
        <mesh position={[-0.125, 0.006, -0.09]}>
          <boxGeometry args={[0.012, 0.014, 0.18]} />
          <meshStandardMaterial color="#1f242d" roughness={0.45} />
        </mesh>
        <mesh position={[0.125, 0.006, -0.09]}>
          <boxGeometry args={[0.012, 0.014, 0.18]} />
          <meshStandardMaterial color="#1f242d" roughness={0.45} />
        </mesh>
      </group>
    );
  }

  // 동그란 얇은 테 안경
  if (type === 'glasses') {
    return (
      <group>
        {([-0.072, 0.072] as const).map((xPos) => (
          <mesh key={xPos} position={[xPos, 0, 0]}>
            <torusGeometry args={[0.046, 0.007, 8, 18]} />
            <meshStandardMaterial color="#5c4332" metalness={0.35} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 0.006, 0]}>
          <boxGeometry args={[0.055, 0.008, 0.008]} />
          <meshStandardMaterial color="#5c4332" metalness={0.35} roughness={0.35} />
        </mesh>
        <mesh position={[-0.12, 0.006, -0.085]}>
          <boxGeometry args={[0.008, 0.008, 0.17]} />
          <meshStandardMaterial color="#5c4332" metalness={0.35} roughness={0.35} />
        </mesh>
        <mesh position={[0.12, 0.006, -0.085]}>
          <boxGeometry args={[0.008, 0.008, 0.17]} />
          <meshStandardMaterial color="#5c4332" metalness={0.35} roughness={0.35} />
        </mesh>
      </group>
    );
  }

  // 하피 소매에 다는 캐릭터 굿즈/키링 참
  if (type === 'sleeve_charm') {
    return (
      <group>
        {/* 연결 고리 */}
        <mesh position={[0, 0.025, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.014, 0.004, 6, 12]} />
          <meshStandardMaterial color="#d4af37" metalness={0.5} roughness={0.35} />
        </mesh>
        {/* 별 모양 / 캐릭터 배지 참 본체 */}
        <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.036, 0.036, 0.014, 5]} />
          <meshStandardMaterial color="#ffd166" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.018, 0.008]}>
          <sphereGeometry args={[0.014, 8, 8]} />
          <meshStandardMaterial color="#ef476f" roughness={0.5} />
        </mesh>
      </group>
    );
  }

  // 등 뒤 큰 리본 장식
  if (type === 'back_ribbon') {
    return (
      <group>
        <mesh position={[-0.085, 0.02, 0]} rotation={[0, 0, 1.35]} scale={[1, 1.25, 0.45]}>
          <coneGeometry args={[0.068, 0.14, 8]} />
          <meshStandardMaterial color="#d94f70" roughness={0.65} />
        </mesh>
        <mesh position={[0.085, 0.02, 0]} rotation={[0, 0, -1.35]} scale={[1, 1.25, 0.45]}>
          <coneGeometry args={[0.068, 0.14, 8]} />
          <meshStandardMaterial color="#d94f70" roughness={0.65} />
        </mesh>
        <mesh position={[-0.04, -0.075, -0.01]} rotation={[0.1, 0, 0.25]}>
          <boxGeometry args={[0.042, 0.14, 0.018]} />
          <meshStandardMaterial color="#c43b5d" roughness={0.65} />
        </mesh>
        <mesh position={[0.04, -0.075, -0.01]} rotation={[0.1, 0, -0.25]}>
          <boxGeometry args={[0.042, 0.14, 0.018]} />
          <meshStandardMaterial color="#c43b5d" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.015, 0.01]}>
          <sphereGeometry args={[0.036, 10, 10]} />
          <meshStandardMaterial color="#f2849e" roughness={0.55} />
        </mesh>
      </group>
    );
  }

  // 머리 전체를 덮는 풀페이스 헬멧 (착용 시 토끼 귀/헤어 자동 숨김)
  return (
    <group>
      {/* 둥근 헬멧 외피 */}
      <mesh scale={[1.05, 1.0, 1.12]}>
        <sphereGeometry args={[0.295, 20, 16]} />
        <meshStandardMaterial color="#e64833" roughness={0.32} />
      </mesh>
      {/* 상단 레이싱 스트라이프 포인트 */}
      <mesh position={[0, 0.03, -0.02]} scale={[0.24, 1.02, 1.13]}>
        <sphereGeometry args={[0.295, 16, 14]} />
        <meshStandardMaterial color="#fff4df" roughness={0.4} />
      </mesh>
      {/* 앞면 어두운 바이저 실드 */}
      <mesh position={[0, -0.01, 0.12]} scale={[0.96, 0.56, 0.88]}>
        <sphereGeometry args={[0.255, 18, 12, Math.PI / 2 - 1.1, 2.2, Math.PI / 2 - 0.52, 1.04]} />
        <meshStandardMaterial color="#1e2736" metalness={0.35} roughness={0.18} />
      </mesh>
      {/* 턱 보호 가드 */}
      <mesh position={[0, -0.17, 0.14]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.28, 0.09, 0.2]} />
        <meshStandardMaterial color="#c93622" roughness={0.4} />
      </mesh>
    </group>
  );
}

/**
 * 캐릭터의 귀·소매·눈·등·머리 소켓에 3D 장식을 부착하는 컴포넌트
 * - public/models/accessories/acc_*.glb 파일이 추가되면 자동으로 실제 Blender 모델로 교체됩니다.
 */
export function CharacterAccessoryPart({ item }: CharacterAccessoryPartProps) {
  return (
    <group
      name={item.id}
      position={item.offset}
      rotation={item.rotation}
      scale={item.scale ?? 1}
    >
      <GlbModel
        url={item.modelPath}
        rimLight
        fallback={<PlaceholderAccessoryMesh type={item.placeholderType} />}
      />
    </group>
  );
}
