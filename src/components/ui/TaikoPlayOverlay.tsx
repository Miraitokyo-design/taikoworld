import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { InstrumentConfig } from '../../types/world';
import type { TaikoHitType } from '../../systems/audioManager';
import { useI18n } from '../../i18n/I18nContext';

/**
 * TaikoPlayOverlay 컴포넌트가 받는 Props 타입
 */
interface TaikoPlayOverlayProps {
  /** 현재 연주 중인 악기 설정 데이터 */
  instrument: InstrumentConfig;
  /** 북 중앙(don) 또는 테두리(ka)를 쳤을 때 호출되는 콜백 */
  onHit: (hitType: TaikoHitType) => void;
  /** [戻る/돌아가기] 또는 Space/ESC 키로 탐색 화면으로 복귀하는 콜백 */
  onExit: () => void;
}

/** 화면에 잠깐 떠올랐다가 사라지는 타격 텍스트 이펙트 항목 */
interface HitEffect {
  id: number;
  type: TaikoHitType;
  label: string;
}

/** 타격 지점에서 퍼져나가는 충격파 물결 이펙트 항목 */
interface HitRipple {
  id: number;
  type: TaikoHitType;
  xPct: number;
  yPct: number;
}

/**
 * 솔로 타이코 연주 모드 전용 오버레이 UI 컴포넌트
 * - 왜 이렇게 구성하나요? 상단 제목과 안내 문구를 최소화해 화면 위쪽 65%의 3D 북 시야를
 *   완전히 열어두고, 아래쪽 반원형 동심원 패드에서 북 가죽(ドン)과 나무 테두리(カッ)를
 *   손가락이나 키보드(F/J, D/K)로 직관적으로 연타할 수 있게 하기 위함입니다.
 */
export function TaikoPlayOverlay({
  instrument,
  onHit,
  onExit,
}: Readonly<TaikoPlayOverlayProps>) {
  const { t } = useI18n();
  const [effects, setEffects] = useState<HitEffect[]>([]);
  const [ripples, setRipples] = useState<HitRipple[]>([]);
  const [activeFlash, setActiveFlash] = useState<TaikoHitType | null>(null);

  const effectIdRef = useRef(0);
  const flashTimerRef = useRef<number | null>(null);
  const cleanupTimersRef = useRef<Set<number>>(new Set());

  // 컴포넌트가 닫힐 때 대기 중인 타이머들을 안전하게 정리합니다.
  useEffect(() => {
    const timers = cleanupTimersRef.current;
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  // 타격 실행 + 텍스트 팝업 + 충격파 물결 이펙트 생성 공통 함수
  const triggerHit = useCallback(
    (hitType: TaikoHitType, xPct = 50, yPct = 24) => {
      onHit(hitType);

      setActiveFlash(hitType);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setActiveFlash(null);
      }, 110);

      const nextId = ++effectIdRef.current;
      const label =
        hitType === 'don' ? t('taikoPlay.donPop') : t('taikoPlay.kaPop');

      // 최근 6개까지 유지해 빠른 연타 시에도 DOM이 과도하게 쌓이지 않게 합니다.
      setEffects((prev) => [...prev.slice(-5), { id: nextId, type: hitType, label }]);
      setRipples((prev) => [...prev.slice(-7), { id: nextId, type: hitType, xPct, yPct }]);

      const effectTimer = window.setTimeout(() => {
        cleanupTimersRef.current.delete(effectTimer);
        setEffects((prev) => prev.filter((item) => item.id !== nextId));
      }, 650);
      const rippleTimer = window.setTimeout(() => {
        cleanupTimersRef.current.delete(rippleTimer);
        setRipples((prev) => prev.filter((item) => item.id !== nextId));
      }, 480);

      cleanupTimersRef.current.add(effectTimer);
      cleanupTimersRef.current.add(rippleTimer);
    },
    [onHit, t]
  );

  // PC 키보드 단축키(F/J: 돈, D/K: 카, Space/ESC: 나가기) 등록
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;

      if (event.code === 'KeyF' || event.code === 'KeyJ') {
        event.preventDefault();
        triggerHit('don', 50, 26);
      } else if (event.code === 'KeyD' || event.code === 'KeyK') {
        event.preventDefault();
        triggerHit('ka', 50, 12);
      } else if (event.code === 'Space' || event.code === 'Escape') {
        event.preventDefault();
        onExit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [triggerHit, onExit]);

  // 터치/클릭 지점 좌표를 패드 기준 백분율(%)로 계산해 물결 위치를 맞춥니다.
  const getPointerPercent = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { xPct: 50, yPct: 24 };
    }
    const xPct = Math.max(8, Math.min(92, ((event.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(4, Math.min(80, ((event.clientY - rect.top) / rect.height) * 100));
    return { xPct, yPct };
  };

  const handleRimPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const { xPct, yPct } = getPointerPercent(event);
    triggerHit('ka', xPct, yPct);
  };

  const handleCenterPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const { xPct, yPct } = getPointerPercent(event);
    triggerHit('don', xPct, yPct);
  };

  const rimRipples = ripples.filter((r) => r.type === 'ka');
  const skinRipples = ripples.filter((r) => r.type === 'don');

  return (
    <div className="taiko-play-overlay" data-ui-interactive="true">
      {/* 1. 상단 최소 플로팅 알약 (좌측 악기 이름만 배치해 우측 소리 버튼·중앙 3D 시야 유지) */}
      <div className="taiko-play-header">
        <div className="taiko-play-title">
          <span className="taiko-play-title-dot" aria-hidden="true" />
          <span>{instrument.name}</span>
        </div>
      </div>

      {/* 2. 하단 반원형 타격 패드 + 바로 위 플로팅 조작 힌트 & 돌아가기 알약 */}
      <div className="taiko-pad-area">
        {/* 타격 시 3D 북 아래쪽에 떠오르는 "ドン！" / "カッ！" 피드백 */}
        <div className="taiko-effect-layer" aria-hidden="true">
          {effects.map((effect) => (
            <span
              key={effect.id}
              className={`taiko-hit-pop taiko-hit-pop--${effect.type}`}
            >
              {effect.label}
            </span>
          ))}
        </div>

        {/* 반원 패드 바로 위 한 줄 플로팅 조작 & 돌아가기 알약 바 */}
        <div className="taiko-control-row">
          <div className="taiko-hint-pill">
            <span className="taiko-hint-don">{t('taikoPlay.centerMain')}</span>
            <span className="taiko-hint-keys">（F/J）</span>
            <span> · </span>
            <span className="taiko-hint-ka">{t('taikoPlay.rimLabel')}</span>
            <span className="taiko-hint-keys">（D/K）</span>
          </div>

          <button type="button" className="taiko-exit-btn" onClick={onExit}>
            <span>{t('taikoPlay.exitButton')}</span>
            <kbd className="taiko-exit-kbd">Space</kbd>
          </button>
        </div>

        {/* 동심원 반원형 2존 타격 패드 */}
        <div className="taiko-pad-frame">
          {/* 바깥 나무 테두리 아치 (カッ / Ka) — 중첩 role="button"을 피하기 위해 group 역할 사용 */}
          <div
            role="group"
            aria-label={t('taikoPlay.rimAria')}
            className={`taiko-rim-pad ${activeFlash === 'ka' ? 'is-active' : ''}`}
            onPointerDown={handleRimPointerDown}
          >
            <span className="taiko-ripple-layer" aria-hidden="true">
              {rimRipples.map((ripple) => (
                <span
                  key={ripple.id}
                  className="taiko-ripple taiko-ripple--ka"
                  style={{ left: `${ripple.xPct}%`, top: `${ripple.yPct}%` }}
                />
              ))}
            </span>
            <span className="taiko-rim-label">{t('taikoPlay.rimLabel')}</span>

            {/* 안쪽 가죽 반원 (ドン！ / Don) */}
            <div
              role="button"
              tabIndex={0}
              aria-label={t('taikoPlay.centerAria')}
              className={`taiko-center-pad ${activeFlash === 'don' ? 'is-active' : ''}`}
              onPointerDown={handleCenterPointerDown}
            >
              <span className="taiko-skin-seam" aria-hidden="true" />
              <span className="taiko-ripple-layer" aria-hidden="true">
                {skinRipples.map((ripple) => (
                  <span
                    key={ripple.id}
                    className="taiko-ripple taiko-ripple--don"
                    style={{ left: `${ripple.xPct}%`, top: `${ripple.yPct}%` }}
                  />
                ))}
              </span>
              <span className="taiko-center-main">{t('taikoPlay.donPop')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
