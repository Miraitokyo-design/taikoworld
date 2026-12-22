import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  AccessorySlot,
  CharacterAccessoriesConfig,
  CharacterAppearance,
  CharacterFaceConfig,
  CharacterHairStyle,
  EquippedInstrumentId,
  FaceCheekStyle,
  FaceEyeStyle,
  FaceEyebrowStyle,
  FaceMouthStyle,
  FaceNoseStyle,
} from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';
import { localizeGroup } from '../../i18n/localizeData';
import {
  ACCESSORY_SLOTS,
  FACE_CHEEK_OPTIONS,
  FACE_EYEBROW_OPTIONS,
  FACE_EYE_OPTIONS,
  FACE_MOUTH_OPTIONS,
  FACE_NOSE_OPTIONS,
  TAIKO_GROUPS,
  createRandomAppearance,
  getAccessoriesBySlot,
} from '../../utils/characterAppearance';
import {
  serializeAccessoryCode,
  serializeFaceCode,
} from '../../utils/memberSheetLoader';

/**
 * CharacterCustomizerPanel 컴포넌트가 받는 Props 타입
 */
interface CharacterCustomizerPanelProps {
  /** 현재 게스트 캐릭터의 5-레이어 외형 설정 */
  appearance: CharacterAppearance;
  /** 외형 변경 시 즉시 3D 반영 및 localStorage 자동 저장을 수행하는 콜백 */
  onChangeAppearance: (next: CharacterAppearance) => void;
  /** 프리뷰에서 연주('play') 포즈 테스트 중인지 여부 */
  isPreviewPlaying: boolean;
  /** 프리뷰 연주 포즈 토글 콜백 */
  onTogglePreviewPlay: () => void;
  /** 프리뷰 캐릭터를 좌/우로 회전하거나 정면으로 되돌리는 콜백 */
  onRotatePreview: (deltaRadians: number | 'reset') => void;
  /** 모바일 바텀 시트 접힘 여부 */
  isSheetCollapsed: boolean;
  /** 모바일 바텀 시트 접힘 상태 변경 콜백 */
  onSheetCollapsedChange: (collapsed: boolean) => void;
  /** 꾸미기 패널 닫기 콜백 */
  onClose: () => void;
}

type CustomizerTab = 'group' | 'face' | 'hair' | 'accessory' | 'instrument';

const HAIR_OPTIONS: Array<{ id: CharacterHairStyle }> = [
  { id: 'hair_hachimaki' },
  { id: 'hair_bun' },
  { id: 'hair_bob' },
  { id: 'hair_spiky' },
  { id: 'hair_cap' },
  { id: 'hair_none' },
];

const INSTRUMENT_IDS: readonly EquippedInstrumentId[] = [
  'shaku_2',
  'shaku_4',
  'shaku_6',
  'oki',
  'paranku',
  'chappa',
  'jangara',
  'fue',
  'chiki',
  'suzu',
  'uchiwa',
  'none',
];

const EYE_IDS: readonly FaceEyeStyle[] = FACE_EYE_OPTIONS;
const NOSE_IDS: readonly FaceNoseStyle[] = FACE_NOSE_OPTIONS;
const MOUTH_IDS: readonly FaceMouthStyle[] = FACE_MOUTH_OPTIONS;
const EYEBROW_IDS: readonly FaceEyebrowStyle[] = FACE_EYEBROW_OPTIONS;
const CHEEK_IDS: readonly FaceCheekStyle[] = FACE_CHEEK_OPTIONS;
const SHEET_PEEK_HEIGHT_PX = 78;

/**
 * 실시간 3D 캐릭터 커스터마이징 패널 컴포넌트 (Stitch 하단/우측 플로팅 드로어 적용)
 * - 왜 이렇게 구성하나요? 상단 45%의 3D 캐릭터 프리뷰 영역을 완전히 열어둔 채,
 *   아래쪽 반투명 화지 드로어에서 5개 탭(단체·얼굴·헤어·장식·북)을 한 손으로 넘기며
 *   실시간으로 캐릭터 외형과 표정을 조율하고 localStorage에 자동 저장하기 위함입니다.
 */
export function CharacterCustomizerPanel({
  appearance,
  onChangeAppearance,
  isPreviewPlaying,
  onTogglePreviewPlay,
  onRotatePreview,
  isSheetCollapsed,
  onSheetCollapsedChange,
  onClose,
}: Readonly<CharacterCustomizerPanelProps>) {
  const { lang, t } = useI18n();
  const [activeTab, setActiveTab] = useState<CustomizerTab>('group');
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [accCopyFeedback, setAccCopyFeedback] = useState<string | null>(null);
  // 모바일 바텀 시트의 실시간 드래그 위치를 추적하는 상태
  const [dragOffsetY, setDragOffsetY] = useState<number | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const sheetDragRef = useRef<{
    pointerId: number;
    startY: number;
    startCollapsed: boolean;
    maxCollapsePx: number;
    moved: boolean;
  } | null>(null);
  const stageRotateRef = useRef<{
    pointerId: number;
    lastX: number;
  } | null>(null);

  // ESC 키로 꾸미기 패널 닫기
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // 얼굴 세부 설정(눈·눈썹·코·입·볼)을 부분 업데이트하는 헬퍼 함수
  const updateFace = (patch: Partial<CharacterFaceConfig>) => {
    onChangeAppearance({
      ...appearance,
      face: {
        ...appearance.face,
        ...patch,
      },
    });
  };

  // 랜덤 스타일 생성 버튼 핸들러
  const handleRandomize = () => {
    onChangeAppearance(createRandomAppearance());
  };

  // 구글 시트용 얼굴 코드 복사 핸들러
  const handleCopyFaceCode = async () => {
    const faceCode = serializeFaceCode(appearance.face);
    try {
      await navigator.clipboard.writeText(faceCode);
      setCopyFeedback(t('customizer.copySuccess'));
    } catch {
      window.prompt(t('customizer.copyPrompt'), faceCode);
      setCopyFeedback(t('customizer.copyShown'));
    }
    window.setTimeout(() => setCopyFeedback(null), 2600);
  };

  // 장식 슬롯(귀·소매·안경·등·풀헬멧) 변경 핸들러
  const updateAccessorySlot = (slot: AccessorySlot, itemId: string | null) => {
    const nextAccessories: CharacterAccessoriesConfig = {
      ...(appearance.accessories ?? {}),
    };
    if (!itemId || itemId === 'none') {
      delete nextAccessories[slot];
    } else {
      nextAccessories[slot] = itemId;
    }
    onChangeAppearance({
      ...appearance,
      accessories: nextAccessories,
    });
  };

  // 장착한 모든 장식 초기화
  const handleClearAccessories = () => {
    onChangeAppearance({
      ...appearance,
      accessories: {},
    });
  };

  // 구글 시트용 장식 코드 복사 핸들러
  const handleCopyAccessoryCode = async () => {
    const accCode = serializeAccessoryCode(appearance.accessories);
    try {
      await navigator.clipboard.writeText(accCode);
      setAccCopyFeedback(t('customizer.copyAccessorySuccess'));
    } catch {
      window.prompt(t('customizer.copyAccessoryPrompt'), accCode);
      setAccCopyFeedback(t('customizer.copyAccessoryShown'));
    }
    window.setTimeout(() => setAccCopyFeedback(null), 2600);
  };

  // 슬라이더 우측 수치 표시를 위한 포맷 헬퍼 (배율은 %, 오프셋은 정수)
  const formatScalePct = (scale: number) => `${Math.round(scale * 100)}%`;

  /**
   * 3D 프리뷰 배경을 손가락/마우스로 좌우 드래그해 캐릭터를 360° 회전시키는 핸들러
   */
  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    stageRotateRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
    };
  };

  const handleStagePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = stageRotateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - drag.lastX;
    drag.lastX = event.clientX;
    if (Math.abs(deltaX) > 0) {
      onRotatePreview(deltaX * 0.012);
    }
  };

  const handleStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = stageRotateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    stageRotateRef.current = null;
  };

  /**
   * 모바일 바텀 시트 상단 손잡이를 드래그하거나 탭해 드로어를 내리고 올리는 핸들러
   */
  const handleGrabberPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 768) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const drawerHeight = drawerRef.current?.offsetHeight ?? 360;
    const maxCollapsePx = Math.max(drawerHeight - SHEET_PEEK_HEIGHT_PX, 120);
    sheetDragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startCollapsed: isSheetCollapsed,
      maxCollapsePx,
      moved: false,
    };
    setDragOffsetY(isSheetCollapsed ? maxCollapsePx : 0);
  };

  const handleGrabberPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaY = event.clientY - drag.startY;
    if (Math.abs(deltaY) > 6) {
      drag.moved = true;
    }
    const baseOffset = drag.startCollapsed ? drag.maxCollapsePx : 0;
    const clampedOffset = Math.min(Math.max(baseOffset + deltaY, 0), drag.maxCollapsePx);
    setDragOffsetY(clampedOffset);
  };

  const handleGrabberPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const deltaY = event.clientY - drag.startY;
    sheetDragRef.current = null;
    setDragOffsetY(null);

    // 단순 탭이면 접기/펼치기를 반전하고, 드래그면 방향과 거리 기준으로 스냅
    if (!drag.moved) {
      onSheetCollapsedChange(!drag.startCollapsed);
      return;
    }
    if (!drag.startCollapsed && deltaY > 48) {
      onSheetCollapsedChange(true);
    } else if (drag.startCollapsed && deltaY < -36) {
      onSheetCollapsedChange(false);
    }
  };

  const handleGrabberKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 768) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSheetCollapsedChange(!isSheetCollapsed);
    }
  };

  return (
    <div
      className="customizer-overlay"
      data-ui-interactive="true"
      role="dialog"
      aria-label={t('customizer.dialogAria')}
    >
      {/* 3D 프리뷰 빈 공간 좌우 드래그(터치 스와이프)로 캐릭터 360° 회전 */}
      <div
        className="customizer-stage-drag"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
      />

      {/* 상단 3D 캐릭터 회전 & 연주 포즈 플로팅 컨트롤 */}
      <div className="customizer-preview-controls">
        <div className="customizer-rotate-group">
          <button
            type="button"
            className="customizer-preview-btn"
            onClick={() => onRotatePreview(-Math.PI / 4)}
          >
            {t('customizer.rotateLeft')}
          </button>
          <button
            type="button"
            className="customizer-preview-btn"
            onClick={() => onRotatePreview('reset')}
          >
            {t('customizer.rotateReset')}
          </button>
          <button
            type="button"
            className="customizer-preview-btn"
            onClick={() => onRotatePreview(Math.PI / 4)}
          >
            {t('customizer.rotateRight')}
          </button>
        </div>
        <button
          type="button"
          className={`customizer-preview-btn ${isPreviewPlaying ? 'is-active' : ''}`}
          onClick={onTogglePreviewPlay}
        >
          {isPreviewPlaying ? t('customizer.poseBasic') : t('customizer.posePlay')}
        </button>
      </div>

      {/* 반투명 화지 커스터마이징 드로어 (모바일: 하단 둥근 시트 / PC: 우측 플로팅 카드) */}
      <aside
        ref={drawerRef}
        className={`customizer-drawer ${isSheetCollapsed ? 'is-collapsed' : ''} ${dragOffsetY !== null ? 'is-dragging' : ''}`}
        style={
          dragOffsetY !== null
            ? { transform: `translateY(${dragOffsetY}px)` }
            : undefined
        }
      >
        {/* 상단 바텀 시트 그래버 핸들 (모바일 터치 드래그/탭으로 시트 접기·펼치기) */}
        <div
          className="customizer-grabber-wrap"
          role="button"
          tabIndex={0}
          aria-expanded={!isSheetCollapsed}
          aria-label={t('customizer.title')}
          onPointerDown={handleGrabberPointerDown}
          onPointerMove={handleGrabberPointerMove}
          onPointerUp={handleGrabberPointerUp}
          onPointerCancel={handleGrabberPointerUp}
          onKeyDown={handleGrabberKeyDown}
        >
          <div className="customizer-grabber" />
        </div>

        {/* 드로어 헤더 (제목 + 랜덤 버튼 + 돌빛 원형 ✕ 닫기 버튼) */}
        <div className="customizer-header">
          <h2 className="customizer-title">{t('customizer.title')}</h2>

          <div className="customizer-header-actions">
            <button
              type="button"
              className="customizer-random-btn"
              onClick={handleRandomize}
              title={t('customizer.randomTitle')}
            >
              {t('customizer.randomBtn')}
            </button>
            <button
              type="button"
              className="stitch-circle-btn"
              onClick={onClose}
              aria-label={t('customizer.doneBtn')}
            >
              ✕
            </button>
          </div>
        </div>

        {/* 5개 카테고리 알약 탭 스트립 */}
        <div className="customizer-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'group'}
            className={`customizer-tab-btn ${activeTab === 'group' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('group')}
          >
            {t('customizer.tabGroup')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'face'}
            className={`customizer-tab-btn ${activeTab === 'face' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('face')}
          >
            {t('customizer.tabFace')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hair'}
            className={`customizer-tab-btn ${activeTab === 'hair' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('hair')}
          >
            {t('customizer.tabHair')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'accessory'}
            className={`customizer-tab-btn ${activeTab === 'accessory' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('accessory')}
          >
            {t('customizer.tabAccessory')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'instrument'}
            className={`customizer-tab-btn ${activeTab === 'instrument' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('instrument')}
          >
            {t('customizer.tabInstrument')}
          </button>
        </div>

        {/* 탭별 상세 선택 스크롤 영역 */}
        <div className="customizer-body">
          {/* 1) 단체 · 종족 · 法被 탭 */}
          {activeTab === 'group' && (
            <div className="customizer-section">
              <p className="customizer-hint">{t('customizer.groupHint')}</p>
              <div className="customizer-group-list">
                {TAIKO_GROUPS.map((rawGroup) => {
                  const group = localizeGroup(rawGroup, lang);
                  const isSelected = appearance.groupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      className={`customizer-group-card ${isSelected ? 'is-selected' : ''}`}
                      onClick={() =>
                        onChangeAppearance({
                          ...appearance,
                          groupId: group.id,
                        })
                      }
                    >
                      <span
                        className="customizer-group-swatch"
                        style={{
                          backgroundColor: group.happiColor,
                          borderColor: group.happiBorderColor,
                        }}
                      >
                        {group.species === 'rabbit' ? '🐰' : '🐢'}
                      </span>
                      <span className="customizer-group-info">
                        <span className="customizer-group-name">
                          {group.name}
                          <span className="customizer-species-tag">
                            {group.speciesLabel}
                          </span>
                        </span>
                        <span className="customizer-group-sub">
                          {group.affiliation} · {t('customizer.commonHappi')}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2) 2D CanvasTexture 얼굴 커스터마이징 탭 */}
          {activeTab === 'face' && (
            <div className="customizer-section">
              <div className="customizer-block">
                <div className="customizer-label">{t('customizer.eyesLabel')}</div>
                <div className="customizer-chip-grid customizer-chip-grid--4">
                  {EYE_IDS.map((eyeId) => (
                    <button
                      key={eyeId}
                      type="button"
                      className={`customizer-chip ${appearance.face.eyes === eyeId ? 'is-selected' : ''}`}
                      onClick={() => updateFace({ eyes: eyeId })}
                    >
                      {t(`customizer.eyes.${eyeId}`)}
                    </button>
                  ))}
                </div>
                <div className="customizer-sliders">
                  <label className="customizer-slider-row">
                    <span>{t('customizer.eyeScale')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={0.75}
                      max={1.3}
                      step={0.05}
                      value={appearance.face.eyeScale}
                      onChange={(e) => updateFace({ eyeScale: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">
                      {formatScalePct(appearance.face.eyeScale)}
                    </span>
                  </label>
                  <label className="customizer-slider-row">
                    <span>{t('customizer.eyeY')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={-12}
                      max={12}
                      step={1}
                      value={appearance.face.eyeY}
                      onChange={(e) => updateFace({ eyeY: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">{appearance.face.eyeY}</span>
                  </label>
                  <label className="customizer-slider-row">
                    <span>{t('customizer.eyeSpacing')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={-8}
                      max={8}
                      step={1}
                      value={appearance.face.eyeSpacing}
                      onChange={(e) => updateFace({ eyeSpacing: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">
                      {appearance.face.eyeSpacing}
                    </span>
                  </label>
                </div>
              </div>

              <div className="customizer-block">
                <div className="customizer-label">{t('customizer.eyebrowLabel')}</div>
                <div className="customizer-chip-grid customizer-chip-grid--3">
                  {EYEBROW_IDS.map((browId) => {
                    const currentBrow = appearance.face.eyebrows ?? 'none';
                    return (
                      <button
                        key={browId}
                        type="button"
                        className={`customizer-chip ${currentBrow === browId ? 'is-selected' : ''}`}
                        onClick={() => updateFace({ eyebrows: browId })}
                      >
                        {t(`customizer.eyebrows.${browId}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="customizer-block">
                <div className="customizer-label">{t('customizer.noseLabel')}</div>
                <div className="customizer-chip-grid customizer-chip-grid--3">
                  {NOSE_IDS.map((noseId) => (
                    <button
                      key={noseId}
                      type="button"
                      className={`customizer-chip ${appearance.face.nose === noseId ? 'is-selected' : ''}`}
                      onClick={() => updateFace({ nose: noseId })}
                    >
                      {t(`customizer.nose.${noseId}`)}
                    </button>
                  ))}
                </div>
                <div className="customizer-sliders">
                  <label className="customizer-slider-row">
                    <span>{t('customizer.noseScale')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={0.75}
                      max={1.3}
                      step={0.05}
                      value={appearance.face.noseScale}
                      onChange={(e) => updateFace({ noseScale: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">
                      {formatScalePct(appearance.face.noseScale)}
                    </span>
                  </label>
                  <label className="customizer-slider-row">
                    <span>{t('customizer.noseY')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={-10}
                      max={10}
                      step={1}
                      value={appearance.face.noseY}
                      onChange={(e) => updateFace({ noseY: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">{appearance.face.noseY}</span>
                  </label>
                </div>
              </div>

              <div className="customizer-block">
                <div className="customizer-label">{t('customizer.mouthLabel')}</div>
                <div className="customizer-chip-grid customizer-chip-grid--4">
                  {MOUTH_IDS.map((mouthId) => (
                    <button
                      key={mouthId}
                      type="button"
                      className={`customizer-chip ${appearance.face.mouth === mouthId ? 'is-selected' : ''}`}
                      onClick={() => updateFace({ mouth: mouthId })}
                    >
                      {t(`customizer.mouth.${mouthId}`)}
                    </button>
                  ))}
                </div>
                <div className="customizer-sliders">
                  <label className="customizer-slider-row">
                    <span>{t('customizer.mouthScale')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={0.75}
                      max={1.3}
                      step={0.05}
                      value={appearance.face.mouthScale}
                      onChange={(e) => updateFace({ mouthScale: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">
                      {formatScalePct(appearance.face.mouthScale)}
                    </span>
                  </label>
                  <label className="customizer-slider-row">
                    <span>{t('customizer.mouthY')}</span>
                    <input
                      type="range"
                      className="washi-slider"
                      min={-10}
                      max={10}
                      step={1}
                      value={appearance.face.mouthY}
                      onChange={(e) => updateFace({ mouthY: Number(e.target.value) })}
                    />
                    <span className="customizer-slider-val">{appearance.face.mouthY}</span>
                  </label>
                </div>

                <div className="customizer-label">{t('customizer.cheekLabel')}</div>
                <div className="customizer-chip-grid customizer-chip-grid--3">
                  {CHEEK_IDS.map((cheekId) => {
                    const currentCheek =
                      appearance.face.cheekStyle ??
                      (appearance.face.blush ? 'blush' : 'none');
                    return (
                      <button
                        key={cheekId}
                        type="button"
                        className={`customizer-chip ${currentCheek === cheekId ? 'is-selected' : ''}`}
                        onClick={() =>
                          updateFace({
                            cheekStyle: cheekId,
                            blush: cheekId === 'blush',
                          })
                        }
                      >
                        {t(`customizer.cheeks.${cheekId}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="customizer-sheet-helper">
                <button
                  type="button"
                  className="customizer-copy-btn"
                  onClick={() => void handleCopyFaceCode()}
                >
                  {t('customizer.copyFaceCodeBtn')}
                </button>
                {copyFeedback && (
                  <div className="customizer-copy-feedback">{copyFeedback}</div>
                )}
              </div>
            </div>
          )}

          {/* 3) 헤어 / 머리 장식 탭 */}
          {activeTab === 'hair' && (
            <div className="customizer-section">
              <p className="customizer-hint">{t('customizer.hairHint')}</p>
              <div className="customizer-chip-grid customizer-chip-grid--3">
                {HAIR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`customizer-chip ${
                      appearance.hair === opt.id ? 'is-selected' : ''
                    }`}
                    onClick={() =>
                      onChangeAppearance({
                        ...appearance,
                        hair: opt.id,
                      })
                    }
                  >
                    <span>{t(`customizer.hair.${opt.id}`)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4) 귀·소매·안경·등·풀헬멧 장식 탭 */}
          {activeTab === 'accessory' && (
            <div className="customizer-section">
              <p className="customizer-hint">{t('customizer.accessoryHint')}</p>
              {ACCESSORY_SLOTS.map((slot) => {
                const slotItems = getAccessoriesBySlot(slot, { guestOnly: true });
                const currentId = appearance.accessories?.[slot] ?? 'none';
                return (
                  <div key={slot} className="customizer-block">
                    <div className="customizer-label">
                      {t(`customizer.accessorySlots.${slot}`)}
                    </div>
                    <div className="customizer-chip-grid customizer-chip-grid--3">
                      <button
                        type="button"
                        className={`customizer-chip ${currentId === 'none' ? 'is-selected' : ''}`}
                        onClick={() => updateAccessorySlot(slot, 'none')}
                      >
                        {t('customizer.accessories.none')}
                      </button>
                      {slotItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`customizer-chip ${currentId === item.id ? 'is-selected' : ''}`}
                          onClick={() => updateAccessorySlot(slot, item.id)}
                        >
                          {t(`customizer.accessories.${item.id}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="customizer-sheet-helper">
                <button
                  type="button"
                  className="customizer-reset-btn"
                  onClick={handleClearAccessories}
                >
                  {t('customizer.clearAccessories')}
                </button>
                <button
                  type="button"
                  className="customizer-copy-btn"
                  onClick={() => void handleCopyAccessoryCode()}
                >
                  {t('customizer.copyAccessoryCodeBtn')}
                </button>
                {accCopyFeedback && (
                  <div className="customizer-copy-feedback">{accCopyFeedback}</div>
                )}
              </div>
            </div>
          )}

          {/* 5) 장비 타이코 / 악기 탭 */}
          {activeTab === 'instrument' && (
            <div className="customizer-section">
              <p className="customizer-hint">{t('customizer.instrumentHint')}</p>
              <div className="customizer-chip-grid customizer-chip-grid--2">
                {INSTRUMENT_IDS.map((instId) => (
                  <button
                    key={instId}
                    type="button"
                    className={`customizer-chip customizer-chip--instrument ${
                      appearance.equippedInstrument === instId ? 'is-selected' : ''
                    }`}
                    onClick={() =>
                      onChangeAppearance({
                        ...appearance,
                        equippedInstrument: instId,
                      })
                    }
                  >
                    <span className="customizer-inst-name">
                      {t(`customizer.instruments.${instId}.label`)}
                    </span>
                    <span className="customizer-inst-desc">
                      {t(`customizer.instruments.${instId}.desc`)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
