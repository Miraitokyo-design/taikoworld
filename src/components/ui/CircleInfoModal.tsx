import { useEffect, useState } from 'react';
import type { CircleInfo, CircleLink } from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';

interface CircleInfoModalProps {
  /** 현재 언어로 변환된 서클 소개 및 문의 링크 데이터 */
  circle: CircleInfo;
  /** 메뉴로 돌아가기 콜백 (메뉴에서 진입했을 때 표시) */
  onBackToMenu?: () => void;
  /** 모달 닫기 콜백 */
  onClose: () => void;
}

/**
 * 외부 링크 타입별 단색 선형 SVG 아이콘 컴포넌트 (이모지 대신 깔끔한 16px 라인 아이콘 사용)
 */
function CircleLinkIcon({ type }: Readonly<{ type: CircleLink['type'] }>) {
  switch (type) {
    case 'instagram':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'university':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case 'chat':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="6 4 20 12 6 20 6 4" />
        </svg>
      );
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
  }
}

function isSafeExternalUrl(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://');
}

/**
 * HUD [서클/문의] 버튼을 눌렀을 때 열리는 서클 소개 & 링크·QR 모달 컴포넌트
 */
export function CircleInfoModal({
  circle,
  onBackToMenu,
  onClose,
}: Readonly<CircleInfoModalProps>) {
  const { t } = useI18n();
  const [instaQrFailed, setInstaQrFailed] = useState(false);
  const [siteQrFailed, setSiteQrFailed] = useState(false);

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

  const safeLinks = circle.links.filter((link) => isSafeExternalUrl(link.url));

  return (
    <div
      className="modal-backdrop stitch-modal-backdrop"
      data-ui-interactive="true"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${circle.name} ${t('circle.dialogAriaSuffix')}`}
    >
      <div
        className="modal-card stitch-modal-card circle-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 상단 고정 둥근 헤더: 주홍 도트 + 서클명(좌), ← 메뉴/✕ 닫기 원형 버튼(우) */}
        <header className="stitch-modal-header">
          <div className="stitch-modal-title-group">
            <span className="circle-title-dot" aria-hidden="true" />
            <h2 className="stitch-modal-title">{circle.name}</h2>
          </div>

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
              aria-label={t('circle.closeAria')}
            >
              ✕
            </button>
          </div>
        </header>

        <div className="stitch-modal-body circle-modal-body">
          {/* 1. 서클 설명 카드 */}
          <div className="circle-desc-box">
            <p className="circle-desc-text">{circle.description}</p>
          </div>

          {/* 2. 정기 연습 안내 배지 카드 */}
          <div className="circle-practice-box">
            <span className="circle-practice-label">{t('circle.practiceLabel')}</span>
            <span className="circle-practice-value">{circle.practiceInfo}</span>
          </div>

          {/* 3. 인스타그램 QR코드 & Taiko World 공유 QR코드 2열 배치 */}
          {(circle.instagramQr || circle.siteQr) && (
            <div className="circle-qr-row">
              {circle.instagramQr && (
                <div className="circle-qr-card">
                  <div className="circle-qr-box">
                    {!instaQrFailed ? (
                      <img
                        src={circle.instagramQr.imagePath}
                        alt={t('circle.instaQrAlt')}
                        className="circle-qr-image"
                        onError={() => setInstaQrFailed(true)}
                      />
                    ) : (
                      <div className="circle-qr-placeholder">
                        <span className="circle-qr-placeholder-icon" aria-hidden="true">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="7" height="7" />
                            <rect x="14" y="3" width="7" height="7" />
                            <rect x="3" y="14" width="7" height="7" />
                            <path d="M14 14h3v3h-3zM20 14v7M14 20h3" />
                          </svg>
                        </span>
                        <span className="circle-qr-placeholder-title">
                          {t('circle.instaQrFallback')}
                        </span>
                        <span className="circle-qr-placeholder-hint">
                          {`public${circle.instagramQr.imagePath}`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {circle.siteQr && (
                <div className="circle-qr-card">
                  <div className="circle-qr-box">
                    {!siteQrFailed ? (
                      <img
                        src={circle.siteQr.imagePath}
                        alt={t('circle.siteQrAlt')}
                        className="circle-qr-image"
                        onError={() => setSiteQrFailed(true)}
                      />
                    ) : (
                      <div className="circle-qr-placeholder">
                        <span className="circle-qr-placeholder-icon" aria-hidden="true">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                          </svg>
                        </span>
                        <span className="circle-qr-placeholder-title">
                          {t('circle.siteQrFallback')}
                        </span>
                        <span className="circle-qr-placeholder-hint">
                          public/images/site-qr.png
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. 외부 링크 버튼 목록 (유리 카드 + 파스텔 아이콘 타일) */}
          <div className="circle-links-section">
            <div className="circle-links-list">
              {safeLinks.map((link) => (
                <a
                  key={`${link.type}-${link.label}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`circle-link-btn circle-link-btn--${link.type}`}
                >
                  <span className={`circle-link-icon circle-link-icon--${link.type}`}>
                    <CircleLinkIcon type={link.type} />
                  </span>
                  <span className="circle-link-label">{link.label}</span>
                  <span className="circle-link-arrow" aria-hidden="true">
                    ↗
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
