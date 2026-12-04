/* ==========================================
    GUIDELINE JS (login.html 전용 안내 팝업 관리)
    - 로그인 성공 직후 "게시글 작성 전 필수 안내" 팝업 노출
    - 모달 외부 클릭 시 닫히지 않도록 제한
    - 확인 또는 닫기 버튼 클릭 시 홈(home.html) 페이지로 이동
========================================== */

/**
 * 안내 팝업 모달을 활성화하고 스크롤 위치를 상단으로 초기화하는 함수
 */
function showGuideline() {
    const modal = document.getElementById('guidelineModal');
    if (!modal) return;
    
    // 모달 활성화 클래스 추가 및 웹 접근성 속성 변경
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    
    // 모달 내용 영역의 스크롤을 최상단으로 리셋
    const modalContent = modal.querySelector('.modal');
    if (modalContent) {
        modalContent.scrollTop = 0;
    }
}

/**
 * 확인 또는 닫기 버튼 클릭 시 홈 화면으로 이동하는 함수
 */
function goHome() {
    location.href = 'home.html';
}

// DOM이 완전히 로드된 후 안내 팝업 관련 이벤트 리스너 등록
document.addEventListener('DOMContentLoaded', () => {
    // 확인 버튼과 닫기(X) 버튼 모두 클릭 시 홈(home.html)으로 이동하도록 설정
    const confirmBtn = document.getElementById('confirmGuideline');
    const closeBtn = document.getElementById('closeGuideline');

    if (confirmBtn) {
        confirmBtn.addEventListener('click', goHome);
    }
    
    if (closeBtn) {
        closeBtn.addEventListener('click', goHome);
    }
});