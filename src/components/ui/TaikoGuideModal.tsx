import { useEffect, useRef, useState } from 'react';
import type { TaikoGuideData, TaikoTrackDefinition } from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';
import { audioManager } from '../../systems/audioManager';

interface TaikoGuideModalProps {
  /** 현재 언어로 변환된 타이코 종류·지역 단체 소개 데이터 */
  guide: TaikoGuideData;
  /** 소리 미리듣기에 사용할 악기 음원 맵 */
  tracksById: Record<string, TaikoTrackDefinition>;
  /** 처음 열릴 때 기본으로 보여줄 탭 ('types' | 'groups') */
  initialTab?: 'types' | 'groups';
  /** 아지트에서 진입했을 때 강조 표시할 특정 지역 단체 ID */
  highlightedGroupId?: string | null;
  /** E 키로도 닫기를 허용할지 여부 (3D 아지트에서 E로 열었을 때 바로 E로 닫기 지원) */
  allowKeyEClose?: boolean;
  /** 메뉴로 돌아가기 콜백 (메뉴에서 진입했을 때만 버튼 표시) */
  onBackToMenu?: () => void;
  /** 모달 닫기 콜백 */
  onClose: () => void;
}

/**
 * 악기·단체 카드의 강조 띠와 역할 배지 색상을 순환해 반환하는 헬퍼
 * - 주홍(is-shu), 청록(is-kame), 황토(is-ochre) 순으로 Stitch 파스텔 톤을 고르게 배분합니다.
 */
function getAccentToneClass(index: number): 'is-shu' | 'is-kame' | 'is-ochre' {
  const tones = ['is-shu', 'is-kame', 'is-ochre'] as const;
  return tones[index % tones.length];
}

/**
 * [타이코 종류 · 지역 단체 소개] 안내 모달 컴포넌트
 */
export function TaikoGuideModal({
  guide,
  tracksById,
  initialTab = 'groups',
  highlightedGroupId = null,
  allowKeyEClose = false,
  onBackToMenu,
  onClose,
}: Readonly<TaikoGuideModalProps>) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'types' | 'groups'>(initialTab);
  // 소리 듣기 버튼의 재생 강조 상태('재생 중' 효과)를 잠깐 표시하기 위한 ID와 타이머
  const [playingSampleId, setPlayingSampleId] = useState<string | null>(null);
  const sampleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, highlightedGroupId]);

  useEffect(() => {
    return () => {
      if (sampleTimerRef.current !== null) {
        window.clearTimeout(sampleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'Escape' || (allowKeyEClose && event.code === 'KeyE')) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, allowKeyEClose]);

  /**
   * 악기 카드 우측 [소리 듣기] 클릭 시 샘플 타격음을 재생하고 0.6초간 버튼 강조 표시
   */
  const handlePlaySample = (itemId: string, trackId: string, sampleNote: string) => {
    const trackDef = tracksById[trackId];
    audioManager.playTrackNote(trackId, sampleNote, {
      soundUrl: trackDef?.audioFiles?.[sampleNote],
      isNpc: false,
      volume: 1,
    });

    setPlayingSampleId(itemId);
    if (sampleTimerRef.current !== null) {
      window.clearTimeout(sampleTimerRef.current);
    }
    sampleTimerRef.current = window.setTimeout(() => {
      setPlayingSampleId((prev) => (prev === itemId ? null : prev));
      sampleTimerRef.current = null;
    }, 600);
  };

  return (
    <div
      className="modal-backdrop stitch-modal-backdrop"
      data-ui-interactive="true"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('taikoGuide.dialogAria')}
    >
      <div
        className="modal-card stitch-modal-card guide-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 상단 고정 둥근 헤더: 제목(좌) + 메뉴 복귀/닫기 원형 버튼(우) */}
        <header className="stitch-modal-header">
          <h2 className="stitch-modal-title">{t('taikoGuide.title')}</h2>

          <div className="stitch-modal-header-actions">
            {onBackToMenu && (
              <button
                type="button"
                className="stitch-back-circle-btn"
                onClick={onBackToMenu}
                aria-label={t('common.backToMenu')}
                title={t('common.backToMenu')}
              >
                ←
              </button>
            )}
            <button
              type="button"
              className="stitch-circle-btn"
              onClick={onClose}
              aria-label={t('taikoGuide.closeAria')}
            >
              ✕
            </button>
          </div>
        </header>

        <div className="stitch-modal-body guide-modal-body">
          <p className="guide-intro">{guide.intro}</p>

          {/* 지역 타이코 단체 / 타이코 종류 2단 알약 전환 탭 */}
          <div className="guide-tabs" role="tablist" aria-label={t('taikoGuide.dialogAria')}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'groups'}
              className={`guide-tab-btn ${activeTab === 'groups' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('groups')}
            >
              {t('taikoGuide.tabGroups')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'types'}
              className={`guide-tab-btn ${activeTab === 'types' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('types')}
            >
              {t('taikoGuide.tabTypes')}
            </button>
          </div>

          {/* 탭 1: 타이코의 종류 */}
          {activeTab === 'types' ? (
            <div className="guide-list" role="tabpanel">
              {guide.instruments.map((item, index) => {
                const trackColor = item.trackId
                  ? tracksById[item.trackId]?.color ?? '#8c7b6b'
                  : '#8c7b6b';
                const toneClass = getAccentToneClass(index);
                const isPlayingSample = playingSampleId === item.id;

                return (
                  <article key={item.id} className="guide-instrument-card">
                    {/* 좌측 둥근 카드 곡선에 맞춰 클리핑되는 세로 색상 띠 */}
                    <span
                      className="guide-accent-bar"
                      style={{ backgroundColor: trackColor }}
                      aria-hidden="true"
                    />

                    <div className="guide-instrument-top">
                      <div className="guide-instrument-heading">
                        <span className="guide-instrument-name">{item.name}</span>
                        <span className="guide-instrument-reading">{item.reading}</span>
                      </div>

                      {item.trackId && item.sampleNote && (
                        <button
                          type="button"
                          className={`guide-sample-btn ${isPlayingSample ? 'is-playing' : ''}`}
                          onClick={() =>
                            handlePlaySample(item.id, item.trackId!, item.sampleNote!)
                          }
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                          </svg>
                          <span>{t('taikoGuide.listenSample')}</span>
                        </button>
                      )}
                    </div>

                    <div className="guide-instrument-tags">
                      <span className="guide-tag">
                        {t('taikoGuide.posturePrefix', { posture: item.posture })}
                      </span>
                      <span className="guide-tag">{item.soundsLabel}</span>
                      <span className={`guide-tag guide-tag--accent ${toneClass}`}>
                        {item.role}
                      </span>
                    </div>

                    <p className="guide-instrument-desc">{item.description}</p>
                  </article>
                );
              })}
            </div>
          ) : (
            /* 탭 2: 지역 타이코 단체 소개 (転太鼓舞, 鶴亀会 등) */
            <div className="guide-groups-list" role="tabpanel">
              {guide.localGroups.map((group, index) => {
                const isHighlighted = highlightedGroupId === group.id;
                const toneClass = getAccentToneClass(index);

                return (
                  <article
                    key={group.id}
                    className={`guide-group-card ${isHighlighted ? 'is-highlighted' : ''}`}
                  >
                    <span
                      className={`guide-accent-bar guide-accent-bar--${toneClass}`}
                      aria-hidden="true"
                    />
                    <div className="guide-group-top-row">
                      <span className="guide-group-affiliation">{group.affiliation}</span>
                      {isHighlighted && (
                        <span className="guide-group-here-badge">
                          {t('taikoGuide.hereBadge')}
                        </span>
                      )}
                    </div>
                    <div className="guide-group-title-row">
                      <span className="guide-group-name">{group.name}</span>
                      <span className="guide-group-reading">{group.reading}</span>
                    </div>
                    <div className="guide-group-tagline">{group.tagline}</div>
                    <p className="guide-group-desc">{group.description}</p>
                    <div className="guide-group-tags">
                      {group.tags.map((tag) => (
                        <span key={tag} className="guide-tag">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <p className="guide-edit-notice">{guide.editNotice}</p>

          {allowKeyEClose && (
            <div className="modal-key-hint">
              <span className="key-cap key-cap--dark">E</span> {t('common.or')}{' '}
              <span className="key-cap key-cap--dark">ESC</span>{' '}
              {t('common.closeWithKeyEOrEscPrefix')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
