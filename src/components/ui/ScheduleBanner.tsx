import type { ScheduleEvent } from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';
import { formatMonthDay } from '../../utils/scheduleUtils';

/**
 * ScheduleBanner 컴포넌트가 받는 Props 타입
 */
interface ScheduleBannerProps {
  /** 오늘 기준 가장 가까운 예정 연주 1건 (없으면 null) */
  nextEvent: ScheduleEvent | null;
  /** 배너 클릭/터치 시 상세 캘린더 모달을 여는 콜백 */
  onOpenCalendar: () => void;
}

/**
 * 화면 상단 정중앙에 반투명 알약 형태로 표시되는 최단 연주 일정 배너 컴포넌트
 * - 왜 이렇게 구성하나요? 좁은 모바일 화면에서도 좌측 [メニュー]·우측 [소리] 버튼 사이에서
 *   날짜 뱃지(`12/20`)와 공연 제목만 간결하게 보여 주어 3D 광장 시야를 가리지 않기 위함입니다.
 */
export function ScheduleBanner({
  nextEvent,
  onOpenCalendar,
}: Readonly<ScheduleBannerProps>) {
  // 현재 언어의 번역 함수를 가져옵니다.
  const { t } = useI18n();

  return (
    <button
      type="button"
      className="schedule-banner"
      onClick={onOpenCalendar}
      aria-label={t('schedule.bannerAria')}
    >
      {nextEvent ? (
        <>
          <span className="schedule-banner-date-pill">
            {formatMonthDay(nextEvent.date)}
          </span>
          <span className="schedule-banner-text">{nextEvent.title}</span>
        </>
      ) : (
        <span className="schedule-banner-text">{t('schedule.bannerFallback')}</span>
      )}
    </button>
  );
}
