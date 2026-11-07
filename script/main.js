
/* ==========================================
   MAIN JS
   T-Gather 초기화 및 화면 관리
========================================== */

document.addEventListener('DOMContentLoaded', () => {

    const splashScreen = document.getElementById('splashScreen');
    const loginScreen = document.getElementById('loginScreen');
    const signupScreen = document.getElementById('signupScreen');

    const goToSignupBtn = document.getElementById('goToSignupBtn');
    const backToLoginBtn = document.getElementById('backToLoginBtn');

    // 초기 화면 설정
    loginScreen.classList.remove('hidden');
    signupScreen.classList.add('hidden');

    // 스플래시 화면 종료
    setTimeout(() => {
        splashScreen.classList.add('hidden');
    }, 2500);

    // 서버 연결 확인
    checkServerConnection();

    // 로그인 -> 회원가입
    goToSignupBtn.addEventListener('click', () => {

        loginScreen.classList.add('hidden');
        signupScreen.classList.remove('hidden');

    });

    // 회원가입 -> 로그인
    backToLoginBtn.addEventListener('click', () => {

        signupScreen.classList.add('hidden');
        loginScreen.classList.remove('hidden');

    });

    // 로그인 폼
    document.getElementById('loginForm')
        .addEventListener('submit', handleLogin);

    // 회원가입 폼
    document.getElementById('signupForm')
        .addEventListener('submit', handleSignup);

    // 약관 링크
    document.getElementById('serviceTermsLink')
        .addEventListener('click', (e) => {

            e.preventDefault();
            showToast('서비스 이용약관 내용을 확인해 주세요.');

        });

    document.getElementById('privacyTermsLink')
        .addEventListener('click', (e) => {

            e.preventDefault();
            showToast('개인정보 수집 및 이용 안내를 확인해 주세요.');

        });

});


// ======================================
// 서버 연결 확인
// ======================================

async function checkServerConnection() {

    try {

        const response = await fetch('/api/health');

        if (!response.ok) {
            throw new Error('서버 응답 오류');
        }

        const data = await response.json();

        console.log('서버 연결 성공:', data.message);

    } catch (err) {

        console.error('서버 연결 실패:', err);

        showToast('서버 연결을 확인해 주세요.');

    }

}


// ======================================
// 공통 토스트 메시지
// ======================================

function showToast(message) {

    const toast = document.getElementById('toastMsg');

    if (!toast) return;

    toast.textContent = message;

    toast.classList.add('show');

    clearTimeout(window.toastTimer);

    window.toastTimer = setTimeout(() => {

        toast.classList.remove('show');

    }, 2500);

}


// ======================================
// 로그인
// ======================================

async function handleLogin(e) {

    e.preventDefault();

    const userId = document.getElementById('loginId')
        .value.trim();

    const password = document.getElementById('loginPw')
        .value;

    if (!userId || !password) {

        showToast('아이디와 비밀번호를 입력해 주세요.');

        return;

    }

    const submitBtn = document.getElementById('loginSubmitBtn');

    submitBtn.disabled = true;
    submitBtn.textContent = '로그인 중...';

    try {

        const response = await fetch('/api/login', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                user_id: userId,
                password: password
            })

        });

        const data = await response.json();

        if (!response.ok) {

            showToast(data.message || '로그인에 실패했습니다.');

            return;

        }

        showToast(`${data.user.real_name}님 환영합니다!`);

        console.log('로그인 성공:', data.user);

        showGuidelineOrEnter(userId);

    } catch (err) {

        console.error('로그인 오류:', err);

        showToast('서버에 연결할 수 없습니다.');

    } finally {

        submitBtn.disabled = false;
        submitBtn.textContent = '로그인';

    }

}
