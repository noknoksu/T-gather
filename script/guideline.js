/* ==========================================
   GUIDELINE JS
   로그인 성공 -> 이용 안내 팝업(앱을 켤 때마다 한 번) -> (확인) -> 홈 화면
   (main.js 뒤에 불러오세요)
========================================== */

// 이번에 앱(페이지)을 켠 뒤 안내를 이미 확인했는지.
// 변수에만 저장하므로 앱을 새로 켜거나 새로고침하면 다시 팝업이 뜸.
let guidelineConfirmed = false;

let guidelineUserId = '';

function enterHome() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('homeScreen').classList.remove('hidden');
    document.getElementById('loginPw').value = '';
}

// 로그인 성공 시 호출: 처음이면 팝업, 이미 확인했으면 바로 홈
function showGuidelineOrEnter(userId) {
    guidelineUserId = userId;

    if (guidelineConfirmed) {
        enterHome();
        return;
    }

    const modal = document.getElementById('guidelineModal');
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    modal.querySelector('.modal').scrollTop = 0;
}

function closeGuidelineAndEnterHome() {
    const modal = document.getElementById('guidelineModal');
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');

    guidelineConfirmed = true;
    enterHome();
}

document.addEventListener('DOMContentLoaded', () => {
    // 확인 버튼과 X 버튼 모두 홈으로 들어감 (바깥 영역 클릭으로는 안 닫힘)
    document.getElementById('confirmGuideline').addEventListener('click', closeGuidelineAndEnterHome);
    document.getElementById('closeGuideline').addEventListener('click', closeGuidelineAndEnterHome);
});
