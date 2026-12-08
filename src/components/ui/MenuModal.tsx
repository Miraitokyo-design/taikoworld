import { useEffect } from 'react';
import type {
  ScheduleEvent,
  SeasonThemeConfig,
  WorldEnvironmentConfig,
} from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';
import { formatShortDate } from '../../utils/scheduleUtils';

/**
 * MenuModal 컴포넌트가 받는 Props 타입
 */
interface MenuModalProps {
  /** 가장 가까운 예정 연주 1건 (스크린 리더 접근성 설명용) */
  nextEvent: ScheduleEvent | null;
  /** 등록된 타이코 곡 수 (스크린 리더 접근성 설명용) */
  songCount: number;
  /** 사용자가 선택할 수 있는 기본 배경 테마 목록 (잔디 공원, 연습실, 눈오는 들판, 노을 광장) */
  environments: WorldEnvironmentConfig[];
  /** 현재 선택된 기본 배경 테마 ID */
  selectedEnvironmentId: string;
  /** 운영자가 일괄 배포 중인 시즌 테마 (평상시에는 id === 'default') */
  deployedSeasonTheme: SeasonThemeConfig;
  /** 기본 배경 테마 변경 콜백 */
  onSelectEnvironment: (environmentId: string) => void;
  /** 직접 연주 소리 ON/OFF 여부 */
  isPlayerSoundOn: boolean;
  /** NPC 합주 소리 ON/OFF 여부 */
  isNpcSoundOn: boolean;
  /** 직접 연주 볼륨 (0.0 ~ 1.0) */
  playerVolume: number;
  /** NPC 합주 볼륨 (0.0 ~ 1.0) */
  npcVolume: number;
  /** 각 메뉴 항목 실행 콜백 */
  onOpenSchedule: () => void;
  onOpenMembers: () => void;
  onOpenSongs: () => void;
  onOpenTaikoGuide: () => void;
  onOpenCircle: () => void;
  onTogglePlayerSound: () => void;
  onToggleNpcSound: () => void;
  onChangePlayerVolume: (volume: number) => void;
  onChangeNpcVolume: (volume: number) => void;
  onClose: () => void;
}

/**
 * 언어 코드('ja' | 'ko' | 'en')에 맞는 원형 국기 SVG 아이콘을 반환하는 헬퍼 함수
 * - 왜 별도 SVG로 그리나요? OS마다 이모지 국기 모양이 들쭉날쭉하고 깨지는 환경이 있어
 *   원형 버튼 안에 정확한 비율의 일장기와 태극기(태극 문양 + 건곤감리 4괘)를 직접 그리기 위함입니다.
 */
function renderLanguageFlag(langId: string) {
  if (langId === 'ja') {
    return (
      <svg viewBox="0 0 36 36" className="menu-circle-option-svg" aria-hidden="true">
        <rect width="36" height="36" fill="#ffffff" />
        <circle cx="18" cy="18" r="7.8" fill="#bc002d" />
      </svg>
    );
  }
  if (langId === 'ko') {
    return (
      <svg viewBox="0 0 36 36" className="menu-circle-option-svg" aria-hidden="true">
        <rect width="36" height="36" fill="#ffffff" />
        {/* 중앙 태극 문양: 위쪽 빨강(#cd2e3a) · 아래쪽 파랑(#0047a0) */}
        <g transform="translate(18 18) rotate(36)">
          <circle cx="0" cy="0" r="6.2" fill="#0047a0" />
          <path
            d="M -6.2 0 A 6.2 6.2 0 0 1 6.2 0 A 3.1 3.1 0 0 0 0 0 A 3.1 3.1 0 0 1 -6.2 0 Z"
            fill="#cd2e3a"
          />
        </g>
        {/* 건(좌상): 실선 3개 */}
        <g transform="translate(18 18) rotate(-52)" fill="#1c1c18">
          <rect x="-2.8" y="-9.7" width="5.6" height="1.05" />
          <rect x="-2.8" y="-11.5" width="5.6" height="1.05" />
          <rect x="-2.8" y="-13.3" width="5.6" height="1.05" />
        </g>
        {/* 곤(우하): 끊긴 선 3개 */}
        <g transform="translate(18 18) rotate(128)" fill="#1c1c18">
          <rect x="-2.8" y="-9.7" width="2.35" height="1.05" />
          <rect x="0.45" y="-9.7" width="2.35" height="1.05" />
          <rect x="-2.8" y="-11.5" width="2.35" height="1.05" />
          <rect x="0.45" y="-11.5" width="2.35" height="1.05" />
          <rect x="-2.8" y="-13.3" width="2.35" height="1.05" />
          <rect x="0.45" y="-13.3" width="2.35" height="1.05" />
        </g>
        {/* 감(우상): 끊긴선 - 실선 - 끊긴선 */}
        <g transform="translate(18 18) rotate(52)" fill="#1c1c18">
          <rect x="-2.8" y="-9.7" width="2.35" height="1.05" />
          <rect x="0.45" y="-9.7" width="2.35" height="1.05" />
          <rect x="-2.8" y="-11.5" width="5.6" height="1.05" />
          <rect x="-2.8" y="-13.3" width="2.35" height="1.05" />
          <rect x="0.45" y="-13.3" width="2.35" height="1.05" />
        </g>
        {/* 리(좌하): 실선 - 끊긴선 - 실선 */}
        <g transform="translate(18 18) rotate(-128)" fill="#1c1c18">
          <rect x="-2.8" y="-9.7" width="5.6" height="1.05" />
          <rect x="-2.8" y="-11.5" width="2.35" height="1.05" />
          <rect x="0.45" y="-11.5" width="2.35" height="1.05" />
          <rect x="-2.8" y="-13.3" width="5.6" height="1.05" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 36 36" className="menu-circle-option-svg" aria-hidden="true">
      <rect width="36" height="36" fill="#ffffff" />
      <g fill="#b22234">
        <rect y="0" width="36" height="2.8" />
        <rect y="5.5" width="36" height="2.8" />
        <rect y="11" width="36" height="2.8" />
        <rect y="16.5" width="36" height="2.8" />
        <rect y="22" width="36" height="2.8" />
        <rect y="27.5" width="36" height="2.8" />
        <rect y="33" width="36" height="3" />
      </g>
      <rect width="18" height="19.3" fill="#3c3b6e" />
      <g fill="#ffffff">
        <circle cx="4.5" cy="4.5" r="1.1" />
        <circle cx="9.5" cy="4.5" r="1.1" />
        <circle cx="14.5" cy="4.5" r="1.1" />
        <circle cx="7" cy="9.5" r="1.1" />
        <circle cx="12" cy="9.5" r="1.1" />
        <circle cx="4.5" cy="14.5" r="1.1" />
        <circle cx="9.5" cy="14.5" r="1.1" />
        <circle cx="14.5" cy="14.5" r="1.1" />
      </g>
    </svg>
  );
}

/**
 * 3D 배경 테마 ID에 맞는 원형 미니어처 일러스트 SVG를 반환하는 헬퍼 함수
 */
function renderEnvironmentThumb(envId: string) {
  if (envId === 'park_grass') {
    return (
      <svg viewBox="0 0 28 28" className="menu-circle-option-svg" aria-hidden="true">
        <rect width="28" height="28" fill="#b8e4f9" />
        <circle cx="20" cy="7" r="3" fill="#ffd54f" />
        <path d="M0 18 Q14 14 28 18 L28 28 L0 28 Z" fill="#5cb85c" />
        <path d="M0 22 Q14 19 28 22 L28 28 L0 28 Z" fill="#3d8b40" />
      </svg>
    );
  }
  if (envId === 'practice_room') {
    return (
      <svg viewBox="0 0 28 28" className="menu-circle-option-svg" aria-hidden="true">
        <rect width="28" height="28" fill="#f3dfc1" />
        <rect x="0" y="19" width="28" height="9" fill="#b87d4b" />
        <line x1="0" y1="23" x2="28" y2="23" stroke="#8f5b31" strokeWidth="1" />
        <ellipse cx="14" cy="15" rx="5" ry="4" fill="#a62515" />
        <ellipse cx="14" cy="15" rx="3" ry="2.5" fill="#fcf9f2" />
      </svg>
    );
  }
  if (envId === 'snow_field') {
    return (
      <svg viewBox="0 0 28 28" className="menu-circle-option-svg" aria-hidden="true">
        <rect width="28" height="28" fill="#cfe4f2" />
        <path d="M0 19 Q10 15 18 18 T28 17 L28 28 L0 28 Z" fill="#ffffff" />
        <circle cx="7" cy="8" r="1.2" fill="#ffffff" />
        <circle cx="15" cy="6" r="1" fill="#ffffff" />
        <circle cx="21" cy="10" r="1.3" fill="#ffffff" />
        <circle cx="11" cy="12" r="1" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="menu-circle-option-svg" aria-hidden="true">
      <rect width="28" height="28" fill="#f59e6c" />
      <rect width="28" height="12" fill="#d96b52" />
      <circle cx="14" cy="16" r="4.5" fill="#ffe082" />
      <path d="M0 20 Q14 17 28 20 L28 28 L0 28 Z" fill="#59413d" />
    </svg>
  );
}

/**
 * 화면 좌측 상단 [메뉴] 버튼을 눌렀을 때 열리는 통합 메뉴 모달 컴포넌트
 * - Stitch 반투명 화지(Washi) 모달 껍질과 둥근 sticky 헤더, 돌빛(#d0cac0) 원형 닫기 버튼을 사용합니다.
 * - 5개 핵심 페이지 이동 행, 원형 국기 언어 선택, 원형 배경 테마 선택, 듀얼 채널 볼륨 슬라이더를 제공합니다.
 */
export function MenuModal({
  nextEvent,
  songCount,
  environments,
  selectedEnvironmentId,
  deployedSeasonTheme,
  onSelectEnvironment,
  isPlayerSoundOn,
  isNpcSoundOn,
  playerVolume,
  npcVolume,
  onOpenSchedule,
  onOpenMembers,
  onOpenSongs,
  onOpenTaikoGuide,
  onOpenCircle,
  onTogglePlayerSound,
  onToggleNpcSound,
  onChangePlayerVolume,
  onChangeNpcVolume,
  onClose,
}: Readonly<MenuModalProps>) {
  const { lang, setLang, t, languages } = useI18n();

  // ESC 키로 모달 닫기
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

  const effectivePlayerOn = isPlayerSoundOn && playerVolume > 0;
  const effectiveNpcOn = isNpcSoundOn && npcVolume > 0;

  // 스크린 리더용 부가 컨텍스트(화면엔 깔끔하게 1줄 제목만 표시)
  const scheduleAria = nextEvent
    ? `${t('menu.scheduleTitle')} — ${t('menu.scheduleNextPrefix', {
        date: formatShortDate(nextEvent.date, lang),
        title: nextEvent.title,
      })}`
    : `${t('menu.scheduleTitle')} — ${t('menu.scheduleFallbackDesc')}`;
  const songsAria = `${t('menu.songsTitle')} ${t('menu.songsCount', { count: songCount })}`;

  const chevronIcon = (
    <svg
      className="menu-item-chevron"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );

  return (
    <div
      className="modal-backdrop stitch-modal-backdrop"
      data-ui-interactive="true"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('menu.ariaLabel')}
    >
      <div
        className="modal-card stitch-modal-card menu-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 상단 고정 둥근 헤더 (주홍 포인트 바 + 제목 + 돌빛 원형 ✕ 버튼) */}
        <header className="stitch-modal-header">
          <div className="stitch-modal-title-group">
            <span className="stitch-modal-accent-bar" aria-hidden="true" />
            <h2 className="stitch-modal-title">{t('menu.title')}</h2>
          </div>
          <button
            type="button"
            className="stitch-circle-btn"
            onClick={onClose}
            aria-label={t('menu.closeAria')}
          >
            ✕
          </button>
        </header>

        <div className="stitch-modal-body">
          {/* 1) 핵심 페이지 이동 5개 행 */}
          <section className="menu-list" aria-label={t('menu.ariaLabel')}>
            <button
              type="button"
              className="menu-item-btn"
              onClick={onOpenSchedule}
              aria-label={scheduleAria}
            >
              <span className="menu-item-icon menu-item-icon--shu" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </span>
              <span className="menu-item-title">{t('menu.scheduleTitle')}</span>
              {chevronIcon}
            </button>

            <button
              type="button"
              className="menu-item-btn"
              onClick={onOpenMembers}
              aria-label={`${t('menu.membersTitle')} — ${t('menu.membersDesc')}`}
            >
              <span className="menu-item-icon menu-item-icon--kame" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <span className="menu-item-title">{t('menu.membersTitle')}</span>
              {chevronIcon}
            </button>

            <button
              type="button"
              className="menu-item-btn"
              onClick={onOpenSongs}
              aria-label={songsAria}
            >
              <span className="menu-item-icon menu-item-icon--ochre" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
              </span>
              <span className="menu-item-title">{t('menu.songsTitle')}</span>
              {chevronIcon}
            </button>

            <button
              type="button"
              className="menu-item-btn"
              onClick={onOpenTaikoGuide}
              aria-label={`${t('menu.taikoGuideTitle')} — ${t('menu.taikoGuideDesc')}`}
            >
              <span className="menu-item-icon menu-item-icon--parchment" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
              </span>
              <span className="menu-item-title">{t('menu.taikoGuideTitle')}</span>
              {chevronIcon}
            </button>

            <button
              type="button"
              className="menu-item-btn"
              onClick={onOpenCircle}
              aria-label={`${t('menu.circleTitle')} — ${t('menu.circleDesc')}`}
            >
              <span className="menu-item-icon menu-item-icon--shu-soft" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </span>
              <span className="menu-item-title">{t('menu.circleTitle')}</span>
              {chevronIcon}
            </button>
          </section>

          {/* 2) 언어 설정 (원형 국기 뱃지 행) */}
          <section className="menu-setting-row-card">
            <h3 className="menu-section-label">{t('language.heading')}</h3>
            <div className="menu-circle-option-group">
              {languages.map((option) => {
                const isActive = lang === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`menu-circle-option-btn ${isActive ? 'is-active' : ''}`}
                    onClick={() => setLang(option.id)}
                    aria-label={option.nativeLabel}
                    aria-pressed={isActive}
                    title={option.nativeLabel}
                  >
                    <span className="menu-circle-option-icon">
                      {renderLanguageFlag(option.id)}
                    </span>
                  </button>
                );
              })}
              {/* 추후 영어(en) 확장 예정용 예비 성조기 버튼 (클릭해도 언어가 바뀌지 않음) */}
              <button
                type="button"
                className="menu-circle-option-btn"
                onClick={() => {}}
                aria-disabled="true"
                aria-label="English (Coming soon)"
                title="English (Coming soon)"
              >
                <span className="menu-circle-option-icon">
                  {renderLanguageFlag('en')}
                </span>
              </button>
            </div>
          </section>

          {/* 3) 배경 테마 선택 (원형 일러스트 뱃지 + 시즌 진행 중 민트 알약) */}
          <section className="menu-setting-row-card">
            <div className="menu-env-meta">
              <h3 className="menu-section-label">{t('menu.environmentHeading')}</h3>
              {deployedSeasonTheme.id !== 'default' && (
                <span className="menu-season-pill">
                  <span className="menu-season-dot" aria-hidden="true" />
                  {deployedSeasonTheme.name}
                </span>
              )}
            </div>
            <div className="menu-circle-option-group">
              {environments.map((env) => {
                const isActive = selectedEnvironmentId === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    className={`menu-circle-option-btn ${isActive ? 'is-active' : ''}`}
                    onClick={() => onSelectEnvironment(env.id)}
                    aria-label={env.name}
                    aria-pressed={isActive}
                    title={env.name}
                  >
                    <span className="menu-circle-option-icon">
                      {renderEnvironmentThumb(env.id)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4) 듀얼 채널 사운드 & 음량 설정 */}
          <section className="menu-sound-card">
            <h3 className="menu-section-label">{t('menu.soundHeading')}</h3>

            <div className="menu-sound-channel">
              <div className="menu-sound-channel-head">
                <span className="menu-sound-channel-name">{t('sound.playerLabel')}</span>
                <button
                  type="button"
                  className={`menu-sound-toggle-btn ${effectivePlayerOn ? 'is-on' : 'is-off'}`}
                  onClick={onTogglePlayerSound}
                  aria-pressed={effectivePlayerOn}
                >
                  {effectivePlayerOn ? t('common.on') : t('common.off')}
                </button>
              </div>
              <div className="menu-sound-slider-row">
                <input
                  type="range"
                  className="washi-slider"
                  min={0}
                  max={100}
                  step={5}
                  value={isPlayerSoundOn ? Math.round(playerVolume * 100) : 0}
                  onChange={(e) => onChangePlayerVolume(Number(e.target.value) / 100)}
                  aria-label={t('sound.playerVolumeAria')}
                />
                <span className="menu-sound-pct">
                  {isPlayerSoundOn ? Math.round(playerVolume * 100) : 0}%
                </span>
              </div>
            </div>

            <div className="menu-sound-channel">
              <div className="menu-sound-channel-head">
                <span className="menu-sound-channel-name">{t('sound.npcLabel')}</span>
                <button
                  type="button"
                  className={`menu-sound-toggle-btn ${effectiveNpcOn ? 'is-on' : 'is-off'}`}
                  onClick={onToggleNpcSound}
                  aria-pressed={effectiveNpcOn}
                >
                  {effectiveNpcOn ? t('common.on') : t('common.off')}
                </button>
              </div>
              <div className="menu-sound-slider-row">
                <input
                  type="range"
                  className="washi-slider"
                  min={0}
                  max={100}
                  step={5}
                  value={isNpcSoundOn ? Math.round(npcVolume * 100) : 0}
                  onChange={(e) => onChangeNpcVolume(Number(e.target.value) / 100)}
                  aria-label={t('sound.npcVolumeAria')}
                />
                <span className="menu-sound-pct">
                  {isNpcSoundOn ? Math.round(npcVolume * 100) : 0}%
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
