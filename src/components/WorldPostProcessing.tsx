import { memo, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { DepthOfFieldEffect } from 'postprocessing';
import { Vector3 } from 'three';
import type {
  InstrumentConfig,
  NearbyEnsembleInfo,
  PlayerState,
} from '../types/world';

interface WorldPostProcessingProps {
  /** 플레이어 현재 위치 ref (초점 거리 실시간 추적용) */
  playerStateRef: MutableRefObject<PlayerState>;
  /** 현재 연주 중인 악기 (연주 모드에서는 북에 초점 고정) */
  activeInstrument: InstrumentConfig | null;
  /** 캐릭터 꾸미기 모드 여부 (꾸미기 중에는 캐릭터 얼굴/몸통에 초점 고정) */
  isCustomizing: boolean;
  /** 현재 참가 중인 합주 그룹 정보 */
  joinedEnsemble: NearbyEnsembleInfo | null;
}

/**
 * 3D 월드 몰입감 후처리(Post-Processing) 통합 컴포넌트
 * - @react-three/postprocessing의 단일 EffectComposer로 묶어 모바일 GPU 부담을 최소화합니다.
 * - 1) DepthOfField (보케): 플레이어·연주 중인 북·꾸미기 캐릭터 거리에 초점을 맞추고 먼 배경/구름을 포근하게 흐림
 * - 2) Bloom (선택적 빛 번짐): 밝기 임계값(0.95)을 넘는 전구·별·가로등·제등만 영롱하게 빛무리 생성
 * - 3) Vignette & ToneMapping: 화면 모서리를 은은하게 감싸고 자연스러운 색감을 유지
 */
export const WorldPostProcessing = memo(function WorldPostProcessing({
  playerStateRef,
  activeInstrument,
  isCustomizing,
  joinedEnsemble,
}: WorldPostProcessingProps) {
  const dofRef = useRef<DepthOfFieldEffect | null>(null);
  const initialFocusTarget = useMemo(() => new Vector3(0, 0.65, 5.2), []);
  const desiredFocusRef = useRef(new Vector3(0, 0.65, 5.2));
  // 모바일·터치 기기에서는 GPU 대역폭과 프레임 유지를 위해 DepthOfField와 4x MSAA 생략
  const isMobileGpu = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  }, []);

  // 카메라 모드(탐색 / 북 연주 / 꾸미기 / 합주 참가)에 맞춰 초점 위치와 선명 구간(focusRange)을 부드럽게 전환
  useFrame((_, rawDelta) => {
    if (isMobileGpu) return;
    const dof = dofRef.current;
    if (!dof || !dof.target) return;

    const delta = Math.min(rawDelta, 0.05);
    const [px, py, pz] = playerStateRef.current.position;
    let targetFocusRange = 9.0;

    if (activeInstrument) {
      const [ix, iy, iz] = activeInstrument.position;
      desiredFocusRef.current.set(ix, iy + 0.9, iz);
      targetFocusRange = 2.8;
    } else if (isCustomizing) {
      desiredFocusRef.current.set(px, py + 0.75, pz);
      targetFocusRange = 2.4;
    } else if (joinedEnsemble) {
      const midX = (px + joinedEnsemble.center[0]) * 0.5;
      const midZ = (pz + joinedEnsemble.center[1]) * 0.5;
      desiredFocusRef.current.set(midX, 0.65, midZ);
      targetFocusRange = 6.5;
    } else {
      desiredFocusRef.current.set(px, py + 0.65, pz);
      targetFocusRange = 9.0;
    }

    dof.target.lerp(desiredFocusRef.current, Math.min(delta * 8, 1));
    const curRange = dof.cocMaterial.focusRange;
    dof.cocMaterial.focusRange =
      curRange + (targetFocusRange - curRange) * Math.min(delta * 6, 1);
  });

  if (isMobileGpu) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={0.95}
          luminanceSmoothing={0.25}
          intensity={0.78}
          radius={0.62}
        />
        <Vignette eskil={false} offset={0.32} darkness={0.32} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer multisampling={4}>
      <DepthOfField
        ref={dofRef}
        target={initialFocusTarget}
        focusRange={9.0}
        bokehScale={3.0}
        resolutionScale={0.5}
      />
      <Bloom
        mipmapBlur
        luminanceThreshold={0.95}
        luminanceSmoothing={0.25}
        intensity={0.78}
        radius={0.62}
      />
      <Vignette eskil={false} offset={0.32} darkness={0.32} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
});
