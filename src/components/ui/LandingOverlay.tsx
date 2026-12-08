import { useI18n } from '../../i18n/I18nContext';

/**
 * LandingOverlay 컴포넌트가 받는 Props 타입
 */
interface LandingOverlayProps {
  /** 사용자가 [월드 입장] 버튼을 눌렀을 때 실행되는 콜백 */
  onEnter: () => void;
}

/**
 * 첫 방문 시 3D 광장 위에 반투명 카드로 표시되는 입장 화면(Landing) 컴포넌트
 * - 왜 이렇게 구성하나요? 3D 공원 배경이 뒤로 은은하게 비치는 컴팩트한 화지(和紙) 카드 안에서
 *   언어 전환(日本語/한국어)과 오디오 활성화를 한 번의 탭으로 자연스럽게 연결하기 위함입니다.
 * - 입장 버튼을 클릭하는 순간 브라우저 오디오 정책에 따라 Web Audio API 사운드가 안전하게 켜집니다.
 */
export function LandingOverlay({ onEnter }: Readonly<LandingOverlayProps>) {
  // 다국어 컨텍스트에서 현재 언어, 언어 변경 함수, 번역 함수, 지원 언어 목록을 가져옵니다.
  const { lang, setLang, t, languages } = useI18n();

  return (
    <div className="landing-overlay" data-ui-interactive="true">
      <section className="landing-card" aria-labelledby="landing-card-title">
        {/* 상단 알약형 언어 전환 스위치 (日本語 / 한국어) */}
        <div
          className="landing-lang-row"
          role="tablist"
          aria-label="Language switch"
        >
          {languages.map((option) => {
            const isActive = lang === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`landing-lang-pill ${isActive ? 'is-active' : ''}`}
                onClick={() => setLang(option.id)}
              >
                {option.nativeLabel}
              </button>
            );
          })}
        </div>

        {/* 북과 북채(바치)를 형상화한 미니멀 브랜드 엠블럼 */}
        <div className="landing-emblem" aria-hidden="true">
          <svg
            fill="none"
            viewBox="0 0 32 32"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle
              cx="16"
              cy="17"
              fill="currentColor"
              fillOpacity="0.14"
              r="10"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle
              cx="16"
              cy="17"
              r="6.5"
              stroke="currentColor"
              strokeDasharray="2 2"
              strokeWidth="1.5"
            />
            <path
              d="M8 8L13 13M24 8L19 13"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <circle cx="8" cy="8" fill="currentColor" r="1.5" />
            <circle cx="24" cy="8" fill="currentColor" r="1.5" />
          </svg>
        </div>

        {/* 메인 입장 헤드라인 */}
        <h1 id="landing-card-title" className="landing-title">
          {t('landing.title')}
        </h1>

        {/* 브라우저 오디오를 켜는 첫 사용자 동작(CTA) */}
        <button
          type="button"
          className="landing-enter-btn"
          onClick={onEnter}
        >
          {t('landing.enterButton')}
        </button>

        {/* 입장 시 소리 활성화 안내 (외부 아이콘 폰트 대신 인라인 SVG 사용) */}
        <div className="landing-audio-note">
          <svg
            className="landing-audio-icon"
            fill="none"
            viewBox="0 0 24 24"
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
          <span>{t('landing.audioNote')}</span>
        </div>
      </section>
    </div>
  );
}
