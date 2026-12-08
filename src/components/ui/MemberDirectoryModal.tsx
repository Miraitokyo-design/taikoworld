import { useEffect } from 'react';
import type { MemberConfig } from '../../types/content';
import { useI18n } from '../../i18n/I18nContext';
import { localizeGroup } from '../../i18n/localizeData';
import { getTaikoGroupById } from '../../utils/characterAppearance';
import { MemberAvatar } from './MemberProfileModal';

/**
 * MemberDirectoryModal 컴포넌트가 받는 Props 타입
 */
interface MemberDirectoryModalProps {
  /** members.json 또는 구글 시트에서 불러온 전체 서클 멤버 목록 */
  members: MemberConfig[];
  /** 캐릭터 일러스트 카드를 선택했을 때 상세 프로필 카드를 여는 콜백 */
  onSelectMember: (member: MemberConfig) => void;
  /** 메뉴로 돌아가기 콜백 */
  onBackToMenu?: () => void;
  /** 모달 닫기 콜백 */
  onClose: () => void;
}

/**
 * 메뉴바의 [멤버 도감]에서 열리는 캐릭터 일러스트 도감 모달 컴포넌트
 * - 왜 이렇게 구성하나요? 3D 동물 캐릭터 마스코트 일러스트와 닉네임·소속 단체(転太鼓舞 / 鶴亀会)
 *   배지만 반투명 3열 카드 그리드로 깔끔하게 보여 주어, 한눈에 서클 멤버를 둘러보고
 *   눌렀을 때 상세 프로필 모달로 자연스럽게 이어지게 하기 위함입니다. (실명·실사진 미사용)
 */
export function MemberDirectoryModal({
  members,
  onSelectMember,
  onBackToMenu,
  onClose,
}: Readonly<MemberDirectoryModalProps>) {
  const { lang, t } = useI18n();

  // ESC 키로 도감 모달 닫기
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

  return (
    <div
      className="modal-backdrop stitch-modal-backdrop"
      data-ui-interactive="true"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('members.directoryAria')}
    >
      <div
        className="modal-card stitch-modal-card directory-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 상단 고정 둥근 헤더 (제목 + 돌빛 ← 메뉴 복귀 / ✕ 닫기 버튼) */}
        <header className="stitch-modal-header">
          <h2 className="stitch-modal-title">{t('members.directoryTitle')}</h2>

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
              aria-label={t('members.directoryCloseAria')}
            >
              ✕
            </button>
          </div>
        </header>

        {/* 일러스트 중심 3열(모바일) · 4열(넓은 화면) 멤버 그리드 */}
        <div className="stitch-modal-body directory-modal-body">
          <div className="directory-grid">
            {members.map((member) => {
              const group = localizeGroup(
                getTaikoGroupById(member.appearance.groupId),
                lang
              );
              // 거북이 단체(鶴亀会)는 청록(kame), 토끼 단체(転太鼓舞)는 주홍(shu) 톤으로 구분합니다.
              const toneClass =
                group.species === 'turtle'
                  ? 'directory-card-btn--kame'
                  : 'directory-card-btn--shu';

              return (
                <button
                  key={member.id}
                  type="button"
                  className={`directory-card-btn ${toneClass}`}
                  onClick={() => onSelectMember(member)}
                  aria-label={`${member.nickname} (${group.name})`}
                >
                  <div className="directory-card-avatar">
                    <MemberAvatar member={member} size="small" />
                  </div>
                  <span className="directory-card-name">{member.nickname}</span>
                  <span className="directory-card-group">{group.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
