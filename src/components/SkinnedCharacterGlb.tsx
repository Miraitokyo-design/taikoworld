import { useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import {
  AnimationClip,
  Bone,
  Color,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  QuaternionKeyframeTrack,
  SRGBColorSpace,
  Skeleton,
  SkinnedMesh,
  TextureLoader,
  VectorKeyframeTrack,
} from 'three';
import type { CanvasTexture, Group, Material, Object3D, Texture } from 'three';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {
  CharacterAppearance,
  CharacterHairStyle,
  EquippedInstrumentId,
  TaikoGroupConfig,
} from '../types/content';
import type { PlayerAction } from '../types/world';
import {
  CharacterChestInstrument,
  CharacterHairPart,
} from './Character';
import { CharacterAccessoryPart } from './CharacterAccessoryPart';
import { GlbModel, useAssetAvailability } from './GlbModel';
import { resolveActiveAccessories } from '../utils/characterAppearance';
import { applyRimLightToMaterial } from '../utils/rimLight';

interface SkinnedCharacterGlbProps {
  /** 종족 바디 GLB 파일 경로 (예: "/models/characters/char_body_rabbit.glb") */
  bodyUrl: string;
  /** 공통 하피 의상 GLB 파일 경로 (예: "/models/characters/char_happi_base.glb", 선택) */
  happiUrl?: string;
  /** 소속 단체 설정 (하피 텍스처 경로 및 기본 색상) */
  group: TaikoGroupConfig;
  /** 캐릭터 외형 (헤어, 장비 타이코 등 소켓 부착 정보) */
  appearance: CharacterAppearance;
  /** Character 컴포넌트가 실시간으로 그리는 256x256 2D 얼굴 CanvasTexture */
  faceTexture: CanvasTexture;
  /** 현재 행동 상태('idle' | 'walk' | 'play')를 60fps로 읽어오는 ref */
  actionRef: MutableRefObject<PlayerAction>;
  /** 플레이어 근접 시 살짝 고개를 돌리는 Y축 각도 ref (선택) */
  headLookYawRef?: MutableRefObject<number>;
  /** 플레이어 근접 시 걸음 애니메이션 속도 배율 ref (선택) */
  walkSpeedScaleRef?: MutableRefObject<number>;
}

/** 애니메이션 상태 전환 시 뚝 끊기지 않게 부드럽게 섞어주는 크로스페이드 시간(초) */
const CROSSFADE_SECONDS = 0.2;

/** 단체별 하피 텍스처를 중복 로드하지 않기 위한 캐시 */
const happiTextureLoader = new TextureLoader();
const happiTextureCache = new Map<string, Texture>();

/** 헤어 ID를 docs/ASSET_MODULAR_GUIDE.md 규격 GLB 경로로 변환 */
function getHairModelUrl(hair: CharacterHairStyle): string | undefined {
  if (hair === 'hair_none') return undefined;
  return `/models/characters/${hair}.glb`;
}

/** 장비 악기 ID를 docs/ASSET_MODULAR_GUIDE.md 규격 GLB 경로로 변환 */
function getInstrumentModelUrl(instrument: EquippedInstrumentId): string | undefined {
  if (instrument === 'none') return undefined;
  return `/models/instruments/inst_${instrument}.glb`;
}

/**
 * GLB에 아직 'walk' 클립만 있고 'idle' 또는 'play' 클립이 없을 때,
 * T-포즈(양팔 수평 벌림)나 제자리 걸음 대신 자연스러운 차렷 대기('idle')와
 * 양팔 연주('play') 클립을 Rigify 본 구조에 맞춰 자동 생성하는 보조 함수
 */
function buildFallbackAnimationClips(
  rootScene: Object3D,
  existingClips: AnimationClip[]
): AnimationClip[] {
  const hasIdle = existingClips.some((c) => /^idle$/i.test(c.name));
  const hasPlay = existingClips.some((c) => /^play(_strong|_weak)?$/i.test(c.name));
  const hasReady1 = existingClips.some((c) => /^ready_1$/i.test(c.name));
  const hasReady2 = existingClips.some((c) => /^ready_2$/i.test(c.name));
  const hasReady3 = existingClips.some((c) => /^ready_3$/i.test(c.name));
  if (hasIdle && hasPlay && hasReady1 && hasReady2 && hasReady3) {
    return existingClips;
  }

  const bones: Bone[] = [];
  rootScene.traverse((obj) => {
    if (obj instanceof Bone) {
      bones.push(obj);
    }
  });

  const result = [...existingClips];

  // 1) 'idle' 클립 자동 합성: 양발은 안정적으로 땅을 딛고, T-포즈 양팔만 자연스럽게 옆구리로 내린 차렷 숨쉬기 자세
  if (!hasIdle && bones.length > 0) {
    const idleTracks: (QuaternionKeyframeTrack | VectorKeyframeTrack)[] = [];
    const times = [0, 1.2, 2.4];

    for (const bone of bones) {
      const p = bone.position;
      idleTracks.push(
        new VectorKeyframeTrack(
          `${bone.name}.position`,
          times,
          [p.x, p.y, p.z, p.x, p.y, p.z, p.x, p.y, p.z]
        )
      );

      let q0 = bone.quaternion.clone();
      let q1 = bone.quaternion.clone();

      if (bone.name === 'DEF-upper_arm.L') {
        q0 = new Quaternion(-0.0282, -0.0057, -0.9382, 0.3448).normalize();
        q1 = new Quaternion(-0.0282, -0.0057, -0.932, 0.361).normalize();
      } else if (bone.name === 'DEF-upper_arm.R') {
        q0 = new Quaternion(-0.0426, -0.0001, 0.9424, 0.3316).normalize();
        q1 = new Quaternion(-0.0426, -0.0001, 0.936, 0.349).normalize();
      } else if (bone.name === 'DEF-forearm.L') {
        q0 = new Quaternion(0.3121, -0.0055, 0.0018, 0.95).normalize();
        q1 = q0.clone();
      } else if (bone.name === 'DEF-forearm.R') {
        q0 = new Quaternion(0.3121, 0.0056, -0.0018, 0.95).normalize();
        q1 = q0.clone();
      } else if (bone.name === 'DEF-ear.L') {
        // 토끼 왼쪽 귀 살짝 까딱임
        const sway = new Quaternion().setFromAxisAngle(
          { x: 1, y: 0, z: 0 } as never,
          0.045
        );
        q1 = q0.clone().multiply(sway).normalize();
      } else if (bone.name === 'DEF-ear.R') {
        // 토끼 오른쪽 귀 살짝 까딱임
        const sway = new Quaternion().setFromAxisAngle(
          { x: 1, y: 0, z: 0 } as never,
          -0.04
        );
        q1 = q0.clone().multiply(sway).normalize();
      }

      idleTracks.push(
        new QuaternionKeyframeTrack(
          `${bone.name}.quaternion`,
          times,
          [q0.x, q0.y, q0.z, q0.w, q1.x, q1.y, q1.z, q1.w, q0.x, q0.y, q0.z, q0.w]
        )
      );
    }

    result.push(new AnimationClip('idle', 2.4, idleTracks));
  }

  // 2) 'play' 클립 자동 합성: 다리는 땅에 고정하고 양팔을 번갈아 앞으로 흔들며 타격하는 연주 자세
  if (!hasPlay && bones.length > 0) {
    const playTracks: (QuaternionKeyframeTrack | VectorKeyframeTrack)[] = [];
    const times = [0, 0.28, 0.56];

    for (const bone of bones) {
      const p = bone.position;
      playTracks.push(
        new VectorKeyframeTrack(
          `${bone.name}.position`,
          times,
          [p.x, p.y, p.z, p.x, p.y, p.z, p.x, p.y, p.z]
        )
      );

      let qA = bone.quaternion.clone();
      let qB = bone.quaternion.clone();

      if (bone.name === 'DEF-upper_arm.L') {
        qA = new Quaternion(0.2198, -0.2798, -0.8193, 0.4496).normalize();
        qB = new Quaternion(0.0999, -0.1798, -0.8692, 0.4496).normalize();
      } else if (bone.name === 'DEF-upper_arm.R') {
        qA = new Quaternion(0.0999, 0.1798, 0.8692, 0.4496).normalize();
        qB = new Quaternion(0.2198, 0.2798, 0.8193, 0.4496).normalize();
      } else if (bone.name === 'DEF-forearm.L') {
        qA = new Quaternion(0.5809, -0.0601, 0.03, 0.8112).normalize();
        qB = new Quaternion(0.4223, -0.0503, 0.0201, 0.9049).normalize();
      } else if (bone.name === 'DEF-forearm.R') {
        qA = new Quaternion(0.4223, 0.0503, -0.0201, 0.9049).normalize();
        qB = new Quaternion(0.5809, 0.0601, -0.03, 0.8112).normalize();
      } else if (bone.name === 'DEF-ear.L' || bone.name === 'DEF-ear.R') {
        const bounce = new Quaternion().setFromAxisAngle(
          { x: 1, y: 0, z: 0 } as never,
          0.11
        );
        qB = qA.clone().multiply(bounce).normalize();
      }

      playTracks.push(
        new QuaternionKeyframeTrack(
          `${bone.name}.quaternion`,
          times,
          [qA.x, qA.y, qA.z, qA.w, qB.x, qB.y, qB.z, qB.w, qA.x, qA.y, qA.z, qA.w]
        )
      );
    }

    result.push(new AnimationClip('play', 0.56, playTracks));
  }

  // 3) 곡별 시작 전 대기자세(ready_1, ready_2, ready_3) 폴백 클립 합성
  //    (Blender NLA에 같은 이름의 클립을 추가하면 실제 클립이 우선 재생됩니다)
  const readySpecs: Array<{
    name: 'ready_1' | 'ready_2' | 'ready_3';
    missing: boolean;
    upperL: [number, number, number, number];
    upperR: [number, number, number, number];
    foreL: [number, number, number, number];
    foreR: [number, number, number, number];
  }> = [
    {
      // ready_1: 양팔을 높게 벌려 힘차게 시작을 기다리는 기합 자세
      name: 'ready_1',
      missing: !hasReady1,
      upperL: [0.36, -0.34, -0.52, 0.7],
      upperR: [0.36, 0.34, 0.52, 0.7],
      foreL: [0.62, -0.05, 0.04, 0.78],
      foreR: [0.62, 0.05, -0.04, 0.78],
    },
    {
      // ready_2: 양손을 가슴 앞에 단정히 모아 호흡을 맞추는 자세
      name: 'ready_2',
      missing: !hasReady2,
      upperL: [0.16, -0.18, -0.86, 0.46],
      upperR: [0.16, 0.18, 0.86, 0.46],
      foreL: [0.78, -0.14, 0.08, 0.6],
      foreR: [0.78, 0.14, -0.08, 0.6],
    },
    {
      // ready_3: 왼팔은 내리고 오른팔을 들어 올린 비대칭 신호 대기 자세
      name: 'ready_3',
      missing: !hasReady3,
      upperL: [-0.04, -0.02, -0.94, 0.34],
      upperR: [0.42, 0.28, 0.48, 0.72],
      foreL: [0.38, -0.02, 0.02, 0.92],
      foreR: [0.68, 0.08, -0.05, 0.72],
    },
  ];

  for (const spec of readySpecs) {
    if (!spec.missing || bones.length === 0) continue;
    const readyTracks: (QuaternionKeyframeTrack | VectorKeyframeTrack)[] = [];
    const times = [0, 1.0, 2.0];

    for (const bone of bones) {
      const p = bone.position;
      readyTracks.push(
        new VectorKeyframeTrack(
          `${bone.name}.position`,
          times,
          [p.x, p.y, p.z, p.x, p.y, p.z, p.x, p.y, p.z]
        )
      );

      let q0 = bone.quaternion.clone();
      let q1 = bone.quaternion.clone();

      if (bone.name === 'DEF-upper_arm.L') {
        q0 = new Quaternion(...spec.upperL).normalize();
        q1 = new Quaternion(
          spec.upperL[0] + 0.02,
          spec.upperL[1],
          spec.upperL[2],
          spec.upperL[3]
        ).normalize();
      } else if (bone.name === 'DEF-upper_arm.R') {
        q0 = new Quaternion(...spec.upperR).normalize();
        q1 = new Quaternion(
          spec.upperR[0] + 0.02,
          spec.upperR[1],
          spec.upperR[2],
          spec.upperR[3]
        ).normalize();
      } else if (bone.name === 'DEF-forearm.L') {
        q0 = new Quaternion(...spec.foreL).normalize();
        q1 = q0.clone();
      } else if (bone.name === 'DEF-forearm.R') {
        q0 = new Quaternion(...spec.foreR).normalize();
        q1 = q0.clone();
      }

      readyTracks.push(
        new QuaternionKeyframeTrack(
          `${bone.name}.quaternion`,
          times,
          [q0.x, q0.y, q0.z, q0.w, q1.x, q1.y, q1.z, q1.w, q0.x, q0.y, q0.z, q0.w]
        )
      );
    }

    result.push(new AnimationClip(spec.name, 2.0, readyTracks));
  }

  return result;
}

/**
 * Blender에서 제작한 뼈대(Armature) 포함 캐릭터 GLB를 불러와 5-레이어 모듈화를 자동 연결하는 컴포넌트
 * - SkeletonUtils.clone을 사용해 여러 NPC가 같은 토끼/거북이 GLB를 써도 뼈대가 서로 꼬이지 않습니다.
 * - char_body_rabbit.glb(바디)와 char_happi_base.glb(하피 의상)가 분리되어 있을 때 동일한 40개 DEF-* 뼈대에 자동 결합합니다.
 * - useAnimations로 Blender Action 클립(idle, walk, play_strong, play_weak)을 0.2초 크로스페이드로 부드럽게 전환합니다.
 * - Mat_Face 머티리얼에는 2D CanvasTexture 얼굴을, Mat_Happi 머티리얼에는 단체 하피 텍스처/색상을 자동 연결합니다.
 * - Socket_Head / Socket_Instrument_Chest / Socket_Hand_L / Socket_Hand_R 소켓을 찾아 헤어·악기·북채 GLB를 자동 장착합니다.
 */
export function SkinnedCharacterGlb({
  bodyUrl,
  happiUrl,
  group,
  appearance,
  faceTexture,
  actionRef,
  headLookYawRef,
  walkSpeedScaleRef,
}: SkinnedCharacterGlbProps) {
  const wrapperRef = useRef<Group>(null);
  const bachiLeftRef = useRef<Group>(null);
  const bachiRightRef = useRef<Group>(null);
  const currentHeadYawRef = useRef(0);

  // 1) 바디 GLB 및(존재 시) 공통 하피 의상 GLB 로드 & 동일한 뼈대(Skeleton)로 결합
  const gltfResult = useGLTF(happiUrl ? [bodyUrl, happiUrl] : [bodyUrl]);
  const bodyGltf = Array.isArray(gltfResult) ? gltfResult[0] : gltfResult;
  const happiGltf =
    Array.isArray(gltfResult) && gltfResult.length > 1 ? gltfResult[1] : null;

  const { clonedScene, mergedAnimations } = useMemo(() => {
    const baseScene = cloneSkinnedScene(bodyGltf.scene);

    // 아직 Blender에 'idle' / 'play' 액션이 없고 'walk'만 있을 때를 대비해 보조 클립 합성
    const clips = buildFallbackAnimationClips(baseScene, bodyGltf.animations);

    // baseScene 안에 이미 하피 메쉬(char_happi_base / Mat_Happi)가 포함되어 있는지 확인
    let hasBuiltInHappi = false;
    let rigContainer: Object3D = baseScene;
    baseScene.traverse((obj) => {
      if (obj instanceof SkinnedMesh && obj.parent) {
        rigContainer = obj.parent;
      }
      if (
        obj.name.toLowerCase().includes('happi') ||
        (obj instanceof Mesh &&
          (Array.isArray(obj.material)
            ? obj.material.some((m) => m.name.toLowerCase() === 'mat_happi')
            : obj.material?.name.toLowerCase() === 'mat_happi'))
      ) {
        hasBuiltInHappi = true;
      }
    });

    // char_happi_base.glb가 분리되어 있다면 SkinnedMesh를 복제해 baseScene의 동일 이름 Bone들에 바인딩
    if (happiGltf && !hasBuiltInHappi) {
      const clonedHappiScene = cloneSkinnedScene(happiGltf.scene);
      const happiMeshes: SkinnedMesh[] = [];
      clonedHappiScene.traverse((obj) => {
        if (obj instanceof SkinnedMesh) {
          happiMeshes.push(obj);
        }
      });

      for (const happiMesh of happiMeshes) {
        const sharedBones = happiMesh.skeleton.bones.map((origBone) => {
          const matched = baseScene.getObjectByName(origBone.name);
          return matched instanceof Bone ? matched : origBone;
        });
        const sharedSkeleton = new Skeleton(
          sharedBones,
          happiMesh.skeleton.boneInverses
        );
        happiMesh.bind(sharedSkeleton, happiMesh.bindMatrix);
        rigContainer.add(happiMesh);
      }
    }

    return { clonedScene: baseScene, mergedAnimations: clips };
  }, [bodyGltf.animations, bodyGltf.scene, happiGltf]);

  // 2) Blender Action 클립 바인딩 (idle, walk, play_strong, play_weak, ready_1~3)
  const { actions } = useAnimations(mergedAnimations, clonedScene);
  const currentClipRef = useRef<string | null>(null);
  const bouncePhaseRef = useRef(Math.random() * Math.PI * 2);

  // StrictMode 이중 마운트나 Suspense 재정리 시 useAnimations cleanup이 모든 액션을 중지하므로
  // currentClipRef도 함께 초기화해 다음 프레임에 현재 상태 클립이 즉시 다시 재생되게 합니다.
  useEffect(() => {
    currentClipRef.current = null;
    return () => {
      currentClipRef.current = null;
    };
  }, [actions]);

  // 3) 단체 하피 외부 텍스처 파일 존재 여부 확인 (public/textures/happi/*.webp)
  const hasHappiTexture = useAssetAvailability(group.happiTexture);

  // 4) Blender 내 소켓(Empty 또는 Bone) 탐색 — 머리/귀/팔소매/등 본 포함
  const sockets = useMemo(() => {
    const findSocket = (name: string): Object3D | null =>
      clonedScene.getObjectByName(name) ?? null;

    return {
      head: findSocket('Socket_Head'),
      chest: findSocket('Socket_Instrument_Chest'),
      handL: findSocket('Socket_Hand_L'),
      handR: findSocket('Socket_Hand_R'),
      back: findSocket('Socket_Back'),
      headBone: findSocket('DEF-spine.006') ?? findSocket('Head'),
      leftUpperArm: findSocket('DEF-upper_arm.L'),
      earL: findSocket('DEF-ear.L.002') ?? findSocket('DEF-ear.L'),
      earR: findSocket('DEF-ear.R.002') ?? findSocket('DEF-ear.R'),
      earRootL: findSocket('DEF-ear.L'),
      earRootR: findSocket('DEF-ear.R'),
      sleeveL: findSocket('DEF-forearm.L.001') ?? findSocket('DEF-forearm.L'),
      sleeveR: findSocket('DEF-forearm.R.001') ?? findSocket('DEF-forearm.R'),
    };
  }, [clonedScene]);

  // 장착된 장식 목록 및 풀헬멧 숨김 플래그 계산
  const {
    items: activeAccessories,
    hidesHair,
    hidesEars,
  } = useMemo(
    () => resolveActiveAccessories(appearance.accessories),
    [appearance.accessories]
  );

  // 5) Mat_Face(2D 캔버스 얼굴) 및 Mat_Happi(단체 공통 하피) 머티리얼 자동 바인딩
  useEffect(() => {
    const clonedMaterials: Material[] = [];
    let cancelled = false;

    const applyHappiToMaterial = (mat: MeshStandardMaterial) => {
      if (hasHappiTexture && group.happiTexture) {
        const cached = happiTextureCache.get(group.happiTexture);
        if (cached) {
          mat.map = cached;
          mat.color.set('#ffffff');
          mat.needsUpdate = true;
        } else {
          happiTextureLoader.load(group.happiTexture, (loadedTex) => {
            if (cancelled) return;
            loadedTex.colorSpace = SRGBColorSpace;
            // glTF 표준 UV는 flipY = false
            loadedTex.flipY = false;
            happiTextureCache.set(group.happiTexture, loadedTex);
            mat.map = loadedTex;
            mat.color.set('#ffffff');
            mat.needsUpdate = true;
          });
        }
      } else if (mat.map) {
        // GLB 내부에 이미 베이크된 하피 텍스처(happi_tentaikomai 등)가 내장되어 있다면 지우지 않고 보존
        mat.color.set('#ffffff');
        mat.needsUpdate = true;
      } else {
        // 내장/외부 텍스처가 모두 없을 때만 단체 기본 색상으로 채색
        mat.map = null;
        mat.color = new Color(group.happiColor);
        mat.needsUpdate = true;
      }
    };

    const bindMaterial = (original: Material, meshName: string): Material => {
      const matNameLower = original.name.toLowerCase();
      const meshNameLower = meshName.toLowerCase();

      // Layer 3: 얼굴 앞면 슬롯(Mat_Face) -> 피부 배경색 2D CanvasTexture 연결 + Mat_Skin과 동일한 림라이트·roughness(0.78)로 경계 이음새 제거
      if (matNameLower === 'mat_face' || meshNameLower === 'mat_face') {
        const cloned = original.clone();
        if (cloned instanceof MeshStandardMaterial) {
          cloned.map = faceTexture;
          cloned.color.set('#ffffff');
          cloned.transparent = false;
          cloned.alphaTest = 0;
          // Mat_Skin(roughness: 0.78)과 동일한 재질·림라이트 셰이더를 적용해 턱 아래/볼 경계 명암 차이를 없앰
          cloned.roughness = 0.78;
          applyRimLightToMaterial(cloned);
          cloned.needsUpdate = true;
        }
        clonedMaterials.push(cloned);
        return cloned;
      }

      // Layer 2: 단체 하피 슬롯(Mat_Happi) -> 내장/외부 512px 텍스처 또는 단체 색상 + 경량 림라이트 연결
      if (matNameLower === 'mat_happi' || meshNameLower === 'mat_happi') {
        const cloned = original.clone();
        if (cloned instanceof MeshStandardMaterial) {
          applyHappiToMaterial(cloned);
          applyRimLightToMaterial(cloned);
        }
        clonedMaterials.push(cloned);
        return cloned;
      }

      // Layer 1: 토끼/거북이 바디 재질 -> Mat_Skin·Mat_Face와 동일한 경량 림라이트 적용
      if (original instanceof MeshStandardMaterial) {
        const cloned = original.clone();
        applyRimLightToMaterial(cloned);
        clonedMaterials.push(cloned);
        return cloned;
      }

      return original;
    };

    clonedScene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => bindMaterial(m, obj.name));
      } else if (obj.material) {
        obj.material = bindMaterial(obj.material, obj.name);
      }
    });

    return () => {
      cancelled = true;
      for (const mat of clonedMaterials) {
        mat.dispose();
      }
    };
  }, [clonedScene, faceTexture, group.happiColor, group.happiTexture, hasHappiTexture]);

  const hairUrl = getHairModelUrl(appearance.hair);
  const instrumentUrl = getInstrumentModelUrl(appearance.equippedInstrument);
  const isChestInstrument =
    appearance.equippedInstrument === 'shaku_2' ||
    appearance.equippedInstrument === 'shaku_4' ||
    appearance.equippedInstrument === 'shaku_6' ||
    appearance.equippedInstrument === 'oki';
  const isDualHandInstrument = appearance.equippedInstrument === 'chappa';
  const isLeftHandInstrument = appearance.equippedInstrument === 'paranku';

  // 6) 매 프레임 행동 상태(actionRef)에 따라 0.2초 크로스페이드 애니메이션 + 시선/어깨북 팔 간격/미세 탄력감 구동
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const action = actionRef.current;

    // 상태별 우선순위 클립 탐색 (Blender 액션 또는 자동 합성 클립과 매칭)
    const desiredCandidates =
      action === 'walk'
        ? ['walk', 'Walk']
        : action === 'play'
          ? ['play_strong', 'play_weak', 'play', 'Play']
          : action === 'ready_1'
            ? ['ready_1', 'Ready_1', 'idle', 'Idle']
            : action === 'ready_2'
              ? ['ready_2', 'Ready_2', 'idle', 'Idle']
              : action === 'ready_3'
                ? ['ready_3', 'Ready_3', 'idle', 'Idle']
                : ['idle', 'Idle'];

    let nextClipName: string | null = null;
    for (const candidate of desiredCandidates) {
      if (actions[candidate]) {
        nextClipName = candidate;
        break;
      }
    }

    if (!nextClipName) {
      const availableNames = Object.keys(actions);
      if (availableNames.length > 0) {
        nextClipName = availableNames[0];
      }
    }

    const targetClip = nextClipName ? actions[nextClipName] : null;
    if (nextClipName && targetClip) {
      const isSwitching = nextClipName !== currentClipRef.current;
      // StrictMode/Suspense cleanup 등으로 믹서가 정지된 경우에도 즉시 복구되도록 실제 실행 여부를 함께 확인
      const needsStart = !targetClip.isRunning() || !targetClip.enabled;

      if (isSwitching || needsStart) {
        // 직전 1개만 fadeOut하면 짧은 연속 전환 시 중간 포즈가 섞일 수 있으므로 다른 실행 중 클립을 모두 정리
        for (const [clipName, clipAction] of Object.entries(actions)) {
          if (clipName === nextClipName || !clipAction?.isRunning()) continue;
          if (isSwitching) {
            clipAction.fadeOut(CROSSFADE_SECONDS);
          } else {
            clipAction.stop();
          }
        }

        targetClip.enabled = true;
        targetClip.setEffectiveWeight(1);

        // 기존에 다른 클립이 재생 중이었다면 크로스페이드로 부드럽게 전환하고, 최초 재생·복구는 T-포즈 없이 즉시 시작
        if (isSwitching && currentClipRef.current !== null) {
          targetClip.reset().fadeIn(CROSSFADE_SECONDS).play();
        } else {
          targetClip.reset().play();
        }
        currentClipRef.current = nextClipName;
      }
    }

    // 걷기 중 플레이어가 가까이 있으면 Blender 걷기 클립 재생 속도(timeScale)도 자연스럽게 늦춤
    if (targetClip) {
      const speedScale = walkSpeedScaleRef?.current ?? 1;
      targetClip.timeScale =
        action === 'walk' ? 0.45 + 0.55 * speedScale : 1;
    }

    // 왼쪽 허리(+X)에 카츠기 어깨북을 메고 있을 때는 캐릭터 왼팔(DEF-upper_arm.L)을 살짝 바깥으로 벌려 북과 겹치지 않게 보정
    if (sockets.leftUpperArm && isChestInstrument && action !== 'play') {
      sockets.leftUpperArm.rotateZ(-0.22);
    }

    // 머리 본(DEF-spine.006 / Head)이 있으면 플레이어 근접 시 살짝 고개를 돌리는 시선 처리 적용 (mixer 업데이트 직후 가산)
    if (sockets.headBone) {
      const targetYaw = headLookYawRef?.current ?? 0;
      currentHeadYawRef.current +=
        (targetYaw - currentHeadYawRef.current) * Math.min(delta * 10, 1);
      if (Math.abs(currentHeadYawRef.current) > 0.001) {
        sockets.headBone.rotateY(currentHeadYawRef.current);
      }
    }

    // 풀페이스 헬멧 등 hidesEars 장식 착용 시 토끼 귀 본이 뚫고 나오지 않도록 축소 숨김
    const earScale = hidesEars ? 0.001 : 1;
    if (sockets.earRootL) sockets.earRootL.scale.set(earScale, earScale, earScale);
    if (sockets.earRootR) sockets.earRootR.scale.set(earScale, earScale, earScale);

    // Blender 애니메이션 위에 살짝 더해지는 귀여운 스쿼시&스트레치 보조 탄력감
    if (wrapperRef.current) {
      const smoothLerp = Math.min(delta * 12, 1);
      let targetScaleY = 1;
      let targetScaleXZ = 1;

      if (action === 'walk') {
        bouncePhaseRef.current += delta * 12.5;
        const bounce = Math.abs(Math.sin(bouncePhaseRef.current));
        targetScaleY = 0.985 + bounce * 0.03;
        targetScaleXZ = 1.01 - bounce * 0.015;
      } else if (action === 'play') {
        bouncePhaseRef.current += delta * 9.0;
        const beat = Math.abs(Math.sin(bouncePhaseRef.current));
        targetScaleY = 0.975 + beat * 0.045;
        targetScaleXZ = 1.012 - beat * 0.02;
      } else {
        bouncePhaseRef.current += delta * 2.5;
        const breath = Math.sin(bouncePhaseRef.current);
        targetScaleY = 1 + breath * 0.014;
        targetScaleXZ = 1 - breath * 0.008;
      }

      wrapperRef.current.scale.set(
        wrapperRef.current.scale.x + (targetScaleXZ - wrapperRef.current.scale.x) * smoothLerp,
        wrapperRef.current.scale.y + (targetScaleY - wrapperRef.current.scale.y) * smoothLerp,
        wrapperRef.current.scale.z + (targetScaleXZ - wrapperRef.current.scale.z) * smoothLerp
      );
    }

    // 연주 중 또는 대기자세 중 타이코 계열 악기일 때만 양손 소켓의 북채(바치) 표시 (차파·미장착 제외)
    const usesBachi =
      appearance.equippedInstrument !== 'none' &&
      appearance.equippedInstrument !== 'chappa';
    const isHoldingBachiAction =
      action === 'play' ||
      action === 'ready_1' ||
      action === 'ready_2' ||
      action === 'ready_3';
    const showBachi = isHoldingBachiAction && usesBachi;
    if (bachiLeftRef.current) bachiLeftRef.current.visible = showBachi;
    if (bachiRightRef.current) bachiRightRef.current.visible = showBachi;
  });

  // 아직 GLB 파일이 준비되지 않은 소형 손 악기/북채용 임시 메쉬
  const bachiFallbackMesh = (
    <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.02, 0.024, 0.34, 6]} />
      <meshStandardMaterial color="#e8c891" roughness={0.7} />
    </mesh>
  );

  return (
    <group>
      {/* 가벼운 바닥 블롭 그림자 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.38, 16]} />
        <meshBasicMaterial color="#3c6e47" transparent opacity={0.35} />
      </mesh>

      {/* 스킨드 캐릭터 본체 + 공통 하피 */}
      <group ref={wrapperRef}>
        <primitive object={clonedScene} />
      </group>

      {/* Layer 4: 헤어 파츠 GLB -> Socket_Head([0, 1.15, 0]) 소켓에 포털 부착 (풀헬멧 등 hidesHair 착용 시 숨김) */}
      {sockets.head &&
        !hidesHair &&
        hairUrl &&
        createPortal(
          <GlbModel
            url={hairUrl}
            rimLight
            fallback={
              <group position={[0, -1.11, 0]}>
                <CharacterHairPart
                  hair={appearance.hair}
                  group={group}
                  species={group.species}
                />
              </group>
            }
          />,
          sockets.head
        )}

      {/* Layer 4.5: 모듈식 장식 (안경·귀 나비/리본·하피 소매 굿즈·등 장식·풀헬멧) */}
      {activeAccessories.map((acc) => {
        const targetSocket =
          acc.attachTo === 'head'
            ? sockets.head
            : acc.attachTo === 'earL'
              ? sockets.earL
              : acc.attachTo === 'earR'
                ? sockets.earR
                : acc.attachTo === 'sleeveL'
                  ? sockets.sleeveL
                  : acc.attachTo === 'sleeveR'
                    ? sockets.sleeveR
                    : sockets.back;

        if (!targetSocket) return null;

        return createPortal(
          <CharacterAccessoryPart key={acc.id} item={acc} />,
          targetSocket
        );
      })}

      {/* Layer 5: 어깨북(尺 2·4·6, 沖) + 대각선 어깨 끈 -> Socket_Instrument_Chest([0, 0.56, 0.24])에 포털 부착 */}
      {sockets.chest &&
        isChestInstrument &&
        createPortal(
          <group position={[0, -0.56, -0.24]}>
            <CharacterChestInstrument instrument={appearance.equippedInstrument} />
          </group>,
          sockets.chest
        )}

      {/* Layer 5: 왼손 휴대 악기(パーランクー) -> Socket_Hand_L */}
      {sockets.handL &&
        isLeftHandInstrument &&
        instrumentUrl &&
        createPortal(<GlbModel url={instrumentUrl} rimLight fallback={null} />, sockets.handL)}

      {/* Layer 5: 양손 금속 타악기(チャッパ) -> 양손 소켓 */}
      {sockets.handL &&
        isDualHandInstrument &&
        instrumentUrl &&
        createPortal(<GlbModel url={instrumentUrl} rimLight fallback={null} />, sockets.handL)}
      {sockets.handR &&
        isDualHandInstrument &&
        instrumentUrl &&
        createPortal(<GlbModel url={instrumentUrl} rimLight fallback={null} />, sockets.handR)}

      {/* 연주 중 양손 북채(inst_bachi.glb) -> 양손 소켓에 포털 부착 */}
      {sockets.handL &&
        createPortal(
          <group ref={bachiLeftRef} visible={false}>
            <GlbModel
              url="/models/instruments/inst_bachi.glb"
              rimLight
              fallback={bachiFallbackMesh}
            />
          </group>,
          sockets.handL
        )}
      {sockets.handR &&
        createPortal(
          <group ref={bachiRightRef} visible={false}>
            <GlbModel
              url="/models/instruments/inst_bachi.glb"
              rimLight
              fallback={bachiFallbackMesh}
            />
          </group>,
          sockets.handR
        )}
    </group>
  );
}
