import { memo, useEffect, useMemo } from 'react';
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial } from 'three';
import type { InstrumentConfig } from '../types/world';
import type { EffectiveWorldAtmosphere } from '../utils/themeResolver';

interface VolumetricLightBeamsProps {
  /** 현재 월드 분위기 설정 (시즌·밤낮에 따라 빛기둥 색과 농도를 자동 조절) */
  atmosphere: EffectiveWorldAtmosphere;
  /** 체험 악기 목록 (대타이코 위 스포트라이트 위치 연동) */
  instruments: InstrumentConfig[];
  /** 그래픽 효과 활성화 여부 (꺼짐 시 렌더링 생략) */
  enabled: boolean;
}

/** 개별 볼륨 빛기둥 1개 스펙 */
interface LightBeamSpec {
  id: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  topRadius: number;
  bottomRadius: number;
  height: number;
  color: string;
  opacity: number;
}

const VOLUMETRIC_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const VOLUMETRIC_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    // 위쪽 광원 경계(vUv.y -> 1)와 바닥 경계(vUv.y -> 0) 모두 끊긴 선이 없도록 부드럽게 감쇠
    float topFade = 1.0 - smoothstep(0.72, 1.0, vUv.y);
    float bottomFade = smoothstep(0.0, 0.52, vUv.y);
    float verticalProfile = topFade * bottomFade * mix(0.45, 1.0, vUv.y);

    // 원뿔 양옆 실루엣(카메라 시선과 수직인 테두리)에서 자연스럽게 0으로 사라지게 처리
    float edgeDot = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float silhouetteFade = pow(edgeDot, 1.85);

    float alpha = uOpacity * verticalProfile * silhouetteFade;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/** 크리스마스 파티 존 가로등 상대 좌표 (ThemeProps.tsx와 일치) */
const PARTY_LAMP_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-3.95, -2.15],
  [3.95, -2.15],
  [-3.85, 2.45],
  [3.85, 2.45],
];

/** 왼편 타이코 체험 존 입구 가로등 월드 좌표 (ThemeProps.tsx와 일치) */
const TAIKO_LAMP_WORLD_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [-9.3, -3.5],
  [-3.1, -2.1],
];

/**
 * 단일 볼륨 빛기둥(가짜 볼류메트릭 라이트 콘) 메쉬 컴포넌트
 * - 무거운 실시간 공기 연산(Raymarching) 대신 프레넬 실루엣 감쇠 셰이더를 사용해
 *   모바일에서도 GPU 부담 없이 부드러운 공기 중 빛줄기(God-ray / 가로등 불빛)를 표현합니다.
 */
function VolumetricBeamMesh({ beam }: { beam: LightBeamSpec }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color(beam.color) },
          uOpacity: { value: beam.opacity },
        },
        vertexShader: VOLUMETRIC_VERTEX_SHADER,
        fragmentShader: VOLUMETRIC_FRAGMENT_SHADER,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    [beam.color, beam.opacity]
  );

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return (
    <group position={beam.position} rotation={beam.rotation ?? [0, 0, 0]}>
      <mesh position={[0, beam.height / 2, 0]} material={material} raycast={() => null}>
        <cylinderGeometry
          args={[beam.topRadius, beam.bottomRadius, beam.height, 24, 1, true]}
        />
      </mesh>
    </group>
  );
}

/**
 * 월드 곳곳(대타이코, 시즌 오브제, 크리스마스 가로등, 중앙 햇살/달빛)에
 * 은은한 공기감과 볼륨 빛기둥을 더해주는 컴포넌트
 */
export const VolumetricLightBeams = memo(function VolumetricLightBeams({
  atmosphere,
  instruments,
  enabled,
}: VolumetricLightBeamsProps) {
  const seasonId = atmosphere.seasonTheme.id;
  const envId = atmosphere.environment.id;
  const isNightSeason = seasonId === 'christmas' || seasonId === 'obon';

  const beams = useMemo<LightBeamSpec[]>(() => {
    if (!enabled) return [];

    const list: LightBeamSpec[] = [];
    const mainRayColor = isNightSeason
      ? '#ffe39e'
      : envId === 'sunset'
        ? '#ffd2a6'
        : '#fff6d6';

    // 1) 왼편 체험 존 중앙 대타이코 스포트라이트 빛기둥
    const centerpieceInstrument = instruments[0];
    if (centerpieceInstrument) {
      list.push({
        id: `beam_inst_${centerpieceInstrument.id}`,
        position: [
          centerpieceInstrument.position[0],
          centerpieceInstrument.position[1],
          centerpieceInstrument.position[2],
        ],
        rotation: isNightSeason ? [0, 0, 0] : [0.08, 0, -0.1],
        topRadius: 0.68,
        bottomRadius: 2.75,
        height: 5.8,
        color: mainRayColor,
        opacity: isNightSeason ? 0.16 : 0.095,
      });
    }

    // 2) 오른편 시즌 상징 오브제(크리스마스 트리·아치·야구라 등) 메인 빛기둥
    atmosphere.seasonTheme.props.forEach((prop) => {
      list.push({
        id: `beam_prop_${prop.id}`,
        position: [prop.position[0], prop.position[1], prop.position[2]],
        rotation: isNightSeason ? [0, 0, 0] : [0.08, 0, -0.1],
        topRadius: 0.95,
        bottomRadius: 3.7,
        height: 6.6,
        color: seasonId === 'obon' ? '#ffb88c' : mainRayColor,
        opacity: isNightSeason ? 0.17 : 0.1,
      });

      // 3) 크리스마스 시즌일 때 파티 존 가로등 4개 아래로 퍼지는 따뜻한 불빛 콘
      if (seasonId === 'christmas') {
        PARTY_LAMP_OFFSETS.forEach(([dx, dz], idx) => {
          list.push({
            id: `beam_party_lamp_${idx}`,
            position: [prop.position[0] + dx, 0, prop.position[2] + dz],
            topRadius: 0.14,
            bottomRadius: 1.25,
            height: 2.15,
            color: '#ffd982',
            opacity: 0.22,
          });
        });
      }
    });

    // 3-2) 크리스마스 시즌일 때 왼편 체험 존 입구 가로등 2개 불빛 콘
    if (seasonId === 'christmas') {
      TAIKO_LAMP_WORLD_POSITIONS.forEach(([lx, lz], idx) => {
        list.push({
          id: `beam_taiko_lamp_${idx}`,
          position: [lx, 0, lz],
          topRadius: 0.14,
          bottomRadius: 1.25,
          height: 2.15,
          color: '#ffd982',
          opacity: 0.22,
        });
      });
    }

    // 4) 야외 테마일 때 광장 중앙으로 비스듬히 스며드는 은은한 하늘 빛줄기
    if (atmosphere.showOutdoorDecor) {
      list.push({
        id: 'beam_plaza_ambient',
        position: [0, 0, 2.2],
        rotation: [0.12, 0, -0.14],
        topRadius: 1.9,
        bottomRadius: 4.9,
        height: 8.5,
        color: isNightSeason ? '#cfe0ff' : mainRayColor,
        opacity: isNightSeason ? 0.065 : 0.075,
      });
    }

    return list;
  }, [
    enabled,
    isNightSeason,
    envId,
    seasonId,
    instruments,
    atmosphere.seasonTheme.props,
    atmosphere.showOutdoorDecor,
  ]);

  if (!enabled || beams.length === 0) return null;

  return (
    <group name="volumetric_light_beams">
      {beams.map((beam) => (
        <VolumetricBeamMesh key={beam.id} beam={beam} />
      ))}
    </group>
  );
});
