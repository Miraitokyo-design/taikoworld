import { useEffect, useRef, useState } from 'react';
import type { MemberConfig, SongConfig } from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';
import { getTaikoGroupById } from '../../utils/characterAppearance';
import { sanitizeIllustrationUrl } from '../../utils/memberSheetLoader';

interface MemberProfileModalProps {
  /** 클릭/터치 또는 E 키로 선택된 서클 NPC 멤버 데이터 */
  member: MemberConfig;
  /** 연주 가능 곡 제목을 표시하기 위한 전체 곡 목록 */
  songs: SongConfig[];
  /** 이전 화면(서클 멤버 목록)으로 돌아가기 콜백 */
  onBack?: () => void;
  /** 프로필 카드 닫기 콜백 */
  onClose: () => void;
}

/**
 * 실제 2D 캐릭터 일러스트 파일(public/images/characters/*.webp)이 아직 없을 때
 * 멤버의 소속 단체(토끼/거북이 종족 + 하피 색상)와 헤어 스타일에 맞춰 그려주는 SVG 임시 일러스트
 */
function PlaceholderCharacterPortrait({ member }: Readonly<{ member: MemberConfig }>) {
  const group = getTaikoGroupById(member.appearance.groupId);
  const { hair } = member.appearance;
  const color = group.happiColor;

  return (
    <svg
      viewBox="0 0 120 120"
      className="member-portrait-svg"
      role="img"
      aria-label={`${member.nickname} 임시 캐릭터 일러스트`}
    >
      {/* 따뜻한 원형 배경 */}
      <circle cx="60" cy="60" r="58" fill="#fff5e4" />
      <circle cx="60" cy="60" r="52" fill={color} opacity="0.16" />

      {/* 거북이 종족일 때 어깨 뒤로 살짝 보이는 등껍질 */}
      {group.species === 'turtle' && (
        <ellipse cx="60" cy="94" rx="40" ry="22" fill={group.accentColor} />
      )}

      {/* 단체 공통 하피 상의 */}
      <path d="M24 118 C26 88, 38 78, 60 78 C82 78, 94 88, 96 118 Z" fill={color} />
      {/* 하피 깃 포인트 */}
      <path
        d="M48 79 L60 98 L72 79"
        fill="none"
        stroke={group.happiBorderColor}
        strokeWidth="4.5"
      />

      {/* 토끼 종족일 때 머리 위로 올라온 긴 귀 */}
      {group.species === 'rabbit' && (
        <g>
          <ellipse cx="47" cy="24" rx="7" ry="18" transform="rotate(-10 47 24)" fill={group.bodyColor} />
          <ellipse cx="47" cy="25" rx="3.5" ry="12" transform="rotate(-10 47 25)" fill={group.accentColor} />
          <ellipse cx="73" cy="24" rx="7" ry="18" transform="rotate(10 73 24)" fill={group.bodyColor} />
          <ellipse cx="73" cy="25" rx="3.5" ry="12" transform="rotate(10 73 25)" fill={group.accentColor} />
        </g>
      )}

      {/* 얼굴 (종족 피부/털 색상) */}
      <circle cx="60" cy="56" r="24" fill={group.bodyColor} />

      {/* 파츠별 머리 스타일 */}
      {hair === 'hair_bun' && (
        <g>
          <circle cx="60" cy="28" r="9" fill="#3a2f2a" />
          <rect x="50" y="33" width="20" height="4.5" rx="2.2" fill={color} />
        </g>
      )}
      {hair === 'hair_cap' && (
        <g>
          <path d="M38 46 C40 31, 80 31, 82 46 Z" fill={color} />
          <rect x="36" y="44" width="48" height="5.5" rx="2.7" fill={group.happiBorderColor} />
        </g>
      )}
      {hair === 'hair_spiky' && (
        <g>
          <polygon points="45,38 52,24 58,36" fill="#2f2a28" />
          <polygon points="56,36 65,23 73,38" fill="#2f2a28" />
          <rect x="36" y="39" width="48" height="5.5" rx="2.7" fill={group.obiColor} />
        </g>
      )}
      {hair === 'hair_bob' && (
        <g>
          <path d="M36 52 C38 35, 82 35, 84 52 L80 46 L40 46 Z" fill="#46342a" />
          <rect x="34" y="48" width="7" height="18" rx="3.5" fill="#46342a" />
          <rect x="79" y="48" width="7" height="18" rx="3.5" fill="#46342a" />
        </g>
      )}
      {hair === 'hair_hachimaki' && (
        <rect x="36" y="38" width="48" height="6.5" rx="3.2" fill="#e04f3e" />
      )}

      {/* 눈, 볼터치, 미소 */}
      <circle cx="51" cy="57" r="3.2" fill="#2b2623" />
      <circle cx="69" cy="57" r="3.2" fill="#2b2623" />
      <ellipse cx="44" cy="63" rx="4.2" ry="2.4" fill="#ff9b9b" opacity="0.55" />
      <ellipse cx="76" cy="63" rx="4.2" ry="2.4" fill="#ff9b9b" opacity="0.55" />
      <path
        d="M54 65 Q60 71 66 65"
        fill="none"
        stroke="#6b4432"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 로드 실패/성공이 이미 확인된 캐릭터 일러스트 URL 캐시 (모달 재열기·StrictMode 시 깜박임/깨짐 방지) */
const failedIllustrationUrls = new Set<string>();
const loadedIllustrationUrls = new Set<string>();

/**
 * 멤버 프로필 카드와 멤버 도감 목록에서 공용으로 사용하는 원형 캐릭터 아바타 컴포넌트
 * - 실제 일러스트 파일이 완전히 로드되기 전까지는 SVG 초상화를 먼저 표시해 깨진 이미지 아이콘을 원천 차단하고,
 *   URL 단위로 성공/실패를 기억해 React StrictMode나 캐시 응답에서도 안정적으로 동작합니다.
 */
export function MemberAvatar({
  member,
  size = 'large',
}: Readonly<{
  member: MemberConfig;
  size?: 'small' | 'large';
}>) {
  const src = sanitizeIllustrationUrl(member.illustration ?? '');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(() =>
    src && loadedIllustrationUrls.has(src) ? src : null
  );
  const [failedSrc, setFailedSrc] = useState<string | null>(() =>
    !src || failedIllustrationUrls.has(src) ? src : null
  );
  const group = getTaikoGroupById(member.appearance.groupId);

  const isFailed = !src || failedIllustrationUrls.has(src) || failedSrc === src;
  const isLoaded =
    Boolean(src) &&
    !isFailed &&
    (loadedIllustrationUrls.has(src) || loadedSrc === src);

  // 브라우저 캐시에서 이미 로드 완료/실패한 이미지가 onLoad/onError 이벤트를 건너뛰는 경우 즉시 상태 판별
  useEffect(() => {
    if (isFailed || isLoaded) return;
    const img = imgRef.current;
    if (!img || !img.complete) return;

    if (img.naturalWidth > 0) {
      loadedIllustrationUrls.add(src);
      setLoadedSrc(src);
    } else {
      failedIllustrationUrls.add(src);
      setFailedSrc(src);
    }
  }, [src, isFailed, isLoaded]);

  return (
    <div
      className={`member-avatar-frame ${
        size === 'small' ? 'member-avatar-frame--small' : ''
      }`}
      style={{ borderColor: group.happiColor }}
    >
      {!isLoaded && <PlaceholderCharacterPortrait member={member} />}
      {!isFailed && (
        <img
          ref={imgRef}
          src={src}
          alt={`${member.nickname} 캐릭터 일러스트`}
          className="member-portrait-img"
          style={{ display: isLoaded ? 'block' : 'none' }}
          onLoad={(event) => {
            if (event.currentTarget.naturalWidth > 0) {
              loadedIllustrationUrls.add(src);
              setLoadedSrc(src);
            } else {
              failedIllustrationUrls.add(src);
              setFailedSrc(src);
            }
          }}
          onError={() => {
            failedIllustrationUrls.add(src);
            setFailedSrc(src);
          }}
        />
      )}
    </div>
  );
}

/**
 * 3D 공간의 NPC 멤버를 클릭/터치하거나 멤버 도감에서 선택했을 때 열리는 미니 프로필 카드 모달
 * - 상단 우측의 뒤로가기(←) 및 닫기(✕) 원형 버튼과 바깥 영역 클릭으로 제어합니다.
 * @param props.member - 선택된 멤버 정보 객체
 * @param props.onBack - 멤버 목록으로 돌아가기 핸들러
 * @param props.onClose - 팝업 닫기 핸들러
 */
export function MemberProfileModal({
  member,
  songs,
  onBack,
  onClose,
}: Readonly<MemberProfileModalProps>) {
  const { t } = useI18n();

  const { profile } = member;
  const group = getTaikoGroupById(member.appearance.groupId);
  // 소속 단체(거북이: 청록 kame, 토끼: 주홍 shu)에 맞춰 프로필 배지 및 링 색상 톤을 결정합니다.
  const groupTone = group.species === 'turtle' ? 'kame' : 'shu';
  const memberSongs = songs.filter((song) => member.playableSongs.includes(song.id));

  return (
    <div
      className="modal-backdrop stitch-modal-backdrop"
      data-ui-interactive="true"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${member.nickname}${t('members.profileAriaSuffix')}`}
    >
      <div
        className="modal-card stitch-modal-card member-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 우측 상단 플로팅 뒤로가기(←) · 닫기(✕) 원형 버튼 그룹 */}
        <div className="stitch-modal-header-actions member-actions-floating">
          {onBack && (
            <button
              type="button"
              className="stitch-back-circle-btn"
              onClick={onBack}
              aria-label={t('members.directoryTitle')}
              title={t('members.directoryTitle')}
            >
              ←
            </button>
          )}
          <button
            type="button"
            className="stitch-circle-btn"
            onClick={onClose}
            aria-label={t('members.profileCloseAria')}
          >
            ✕
          </button>
        </div>

        <div className="stitch-modal-body member-modal-body">
          {/* 1. 중앙 정렬 히어로 프로필 헤더 */}
          <header className="member-hero-header">
            <div className={`member-avatar-ring member-avatar-ring--${groupTone}`}>
              <MemberAvatar member={member} size="large" />
            </div>

            <div className={`member-role-badge member-role-badge--${groupTone}`}>
              <span>{group.species === 'rabbit' ? '🐰' : '🐢'}</span>
              <span>
                {group.name} · {member.role}
              </span>
            </div>

            <h2 className="member-nickname">{member.nickname}</h2>
            <p className="member-exp-text">
              {profile.experience}
              {profile.status ? ` / ${profile.status}` : ''}
            </p>
          </header>

          {/* 2. 멤버 한마디 인용 말풍선 */}
          <div className="member-oneliner-bubble">
            <span className="member-quote-mark member-quote-mark--open" aria-hidden="true">
              “
            </span>
            <p className="member-oneliner-text">{profile.oneLiner}</p>
            <span className="member-quote-mark member-quote-mark--close" aria-hidden="true">
              ”
            </span>
          </div>

          {/* 3. 통합 반투명 아이보리 상세 정보 카드 (성격 · 특징 · 좋아하는 타이코 · 연주 가능 곡) */}
          <dl className="member-profile-list">
            <div className="member-profile-row">
              <dt className="member-profile-label">{t('members.personalityLabel')}</dt>
              <dd className="member-profile-value">{profile.personality}</dd>
            </div>
            <div className="member-profile-row">
              <dt className="member-profile-label">{t('members.traitsLabel')}</dt>
              <dd className="member-profile-value">{profile.traits}</dd>
            </div>
            <div className="member-profile-row">
              <dt className="member-profile-label">{t('members.favoriteTaikoLabel')}</dt>
              <dd className="member-profile-value">
                <span className="member-taiko-badge">{profile.favoriteTaiko}</span>
              </dd>
            </div>
            {memberSongs.length > 0 && (
              <div className="member-profile-row member-profile-row--stack">
                <dt className="member-profile-label">{t('members.playableSongsLabel')}</dt>
                <dd className="member-profile-value">
                  <div className="member-song-chips">
                    {memberSongs.map((song) => (
                      <span key={song.id} className="member-song-chip">
                        {song.title.split(' (')[0]}
                      </span>
                    ))}
                  </div>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}
