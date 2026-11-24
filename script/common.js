/* ==========================================
    COMMON JS (모든 페이지 공통 유틸리티)
    - 토스트 메시지 알림 처리
    - sessionStorage 기반 사용자 로그인 정보 관리
    - 개발자 모드 및 로그인 검증(requireLogin)
    - 하단 네비게이션 바 동적 라우팅
========================================== */

// ---------- 토스트 메시지 ----------
/**
 * 화면 하단 등에 일시적으로 알림 메시지를 띄우는 함수
 * @param {string} message - 표시할 텍스트 메시지
 */
function showToast(message) {
    const toast = document.getElementById('toastMsg');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    // 기존 타이머를 초기화하여 중첩 호출 시 알림이 자연스럽게 유지되도록 처리
    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}


// ---------- 로그인 정보 (sessionStorage 관리) ----------
const USER_KEY = 'tgather_user';

/**
 * 로그인한 사용자 정보를 세션 스토리지에 저장하는 함수
 * @param {Object} user - 사용자 정보 객체
 */
function saveUser(user) {
    try { 
        sessionStorage.setItem(USER_KEY, JSON.stringify(user)); 
    } catch (e) {
        console.error('사용자 정보 저장 실패:', e);
    }
}

/**
 * 세션 스토리지에서 현재 로그인한 사용자 정보를 가져오는 함수
 * @returns {Object|null} 파싱된 사용자 객체 또는 null
 */
function getUser() {
    try { 
        return JSON.parse(sessionStorage.getItem(USER_KEY)); 
    } catch (e) { 
        return null; 
    }
}

/**
 * 로그아웃 처리 함수 (세션 정보 삭제 후 로그인 페이지로 이동)
 */
function logout() {
    try { 
        sessionStorage.removeItem(USER_KEY); 
    } catch (e) {}
    location.href = 'login.html';
}

/**
 * 로그인 필수 페이지 접근 제어 함수 (비로그인 시 로그인 페이지로 강제 이동)
 * - URL 파라미터에 'dev=1'이 포함되거나 개발 모드인 경우 우회 허용
 */
function requireLogin() {
    try {
        if (new URLSearchParams(location.search).get('dev') === '1') {
            sessionStorage.setItem('tgather_dev', '1');
        }
        if (sessionStorage.getItem('tgather_dev') === '1') return;
    } catch (e) {}

    // 사용자 정보가 없으면 로그인 페이지로 대체 이동(replace)
    if (!getUser()) {
        location.replace('login.html');
    }
}


// ---------- 하단 메뉴 ----------
/**
 * 하단 네비게이션 바 버튼들의 클릭 이벤트 바인딩 및 페이지 이동 처리 함수
 */
function wireBottomNav() {
    document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
        btn.addEventListener('click', () => {
            const href = btn.dataset.href;
            if (!href) return showToast('준비 중이에요.');

            // 현재 페이지 파일명 추출 후, 다른 페이지일 때만 이동 수행
            const here = location.pathname.split('/').pop() || 'index.html';
            if (here !== href) {
                location.href = href;
            }
        });
    });
}

// DOM이 완전히 로드된 후 하단 네비게이션 바 이벤트 초기화
document.addEventListener('DOMContentLoaded', () => {
    wireBottomNav();
});
// ---------- 모바일 가상 키보드/뷰포트 보정 ----------
/**
 * iOS Safari 및 일부 Android 브라우저는 소프트 키보드가 열려도
 * 100dvh 높이를 줄이지 않습니다. 입력창이 실제로 활성화되고
 * visualViewport가 유의미하게 줄어든 경우에만 앱 프레임을 축소합니다.
 * 키보드를 닫으면 자동으로 원래 전체 높이로 복원됩니다.
 */
document.addEventListener('DOMContentLoaded', () => {
    const viewport = window.visualViewport;
    const app = document.querySelector('.app-container');
    if (!viewport || !app) return;

    function adjustForKeyboard() {
        const isPhoneLayout = window.matchMedia(
            '(max-width: 600px), ((pointer: coarse) and (max-width: 1000px))'
        ).matches;
        const active = document.activeElement;
        const isEditing = active && (
            active.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea, select') ||
            active.isContentEditable
        );
        const keyboardOpened = isPhoneLayout && isEditing &&
            viewport.scale <= 1.05 &&
            (window.innerHeight - viewport.height > 140);

        if (keyboardOpened) {
            app.style.setProperty('--tg-viewport-height', `${Math.round(viewport.height)}px`);
        } else {
            app.style.removeProperty('--tg-viewport-height');
        }
    }

    viewport.addEventListener('resize', adjustForKeyboard);
    window.addEventListener('resize', adjustForKeyboard);
    document.addEventListener('focusin', adjustForKeyboard);
    document.addEventListener('focusout', () => {
        // 포커스가 다른 입력창으로 이동하는 경우를 위해 다음 프레임에서 판정
        requestAnimationFrame(adjustForKeyboard);
    });
    adjustForKeyboard();
});
