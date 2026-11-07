
/* ==========================================
   T-GATHER FORM.JS
   회원가입 / 아이디 중복확인 / DB 초기화
========================================== */

let isIdChecked = false;
let checkedUserId = '';
let isSignupProcessing = false;
let isIdChecking = false;
let isDatabaseResetting = false;


// ==========================================
// 페이지 초기화
// ==========================================

document.addEventListener('DOMContentLoaded', () => {

    const idInput = document.getElementById('signupId');

    if (idInput) {
        idInput.addEventListener('input', () => {

            isIdChecked = false;
            checkedUserId = '';

            const badge = document.getElementById('idCheckBadge');

            if (badge) {
                badge.classList.remove('active');
                badge.style.display = 'none';
            }
        });
    }

});


// ==========================================
// 공통 API 요청
// ==========================================

async function requestAPI(url, options = {}) {

    const response = await fetch(url, options);

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.message || `서버 오류 (${response.status})`
        );
    }

    return data;
}


// ==========================================
// 1. 아이디 중복확인
// ==========================================

async function checkDuplicateId() {

    if (isIdChecking) return;

    const input = document.getElementById('signupId');
    const button = document.getElementById('checkIdBtn');
    const badge = document.getElementById('idCheckBadge');

    const userId = input.value.trim();

    if (!/^[a-zA-Z0-9]{6,12}$/.test(userId)) {
        showToast('아이디는 영문과 숫자 조합 6~12자로 입력해 주세요.');
        input.focus();
        return;
    }

    isIdChecking = true;
    button.disabled = true;

    try {

        const data = await requestAPI(
            `/api/check-id?user_id=${encodeURIComponent(userId)}`
        );

        if (input.value.trim() !== userId) {
            showToast('아이디가 변경되었습니다. 다시 확인해 주세요.');
            return;
        }

        if (data.exists) {

            isIdChecked = false;
            checkedUserId = '';

            badge.style.display = 'none';
            badge.classList.remove('active');

            showToast('이미 사용 중인 아이디입니다.');
            input.focus();

            return;
        }

        isIdChecked = true;
        checkedUserId = userId;

        badge.style.display = 'inline-flex';
        badge.classList.add('active');

        showToast('사용 가능한 아이디입니다.');

    } catch (error) {

        console.error('아이디 중복확인 오류:', error);
        showToast(error.message);

    } finally {

        isIdChecking = false;
        button.disabled = false;

    }
}


// ==========================================
// 2. 회원가입
// ==========================================

async function handleSignup(event) {

    event.preventDefault();

    if (isSignupProcessing) return;

    const nameInput = document.getElementById('signupName');
    const phoneInput = document.getElementById('signupPhone');
    const emailInput = document.querySelector('.signup-form input[type="email"]');
    const idInput = document.getElementById('signupId');
    const pwInput = document.getElementById('signupPw');
    const pwConfirmInput = document.getElementById('signupPwConfirm');
    const rrn1Input = document.getElementById('signupRrn1');
    const rrn2Input = document.getElementById('signupRrn2');
    const termsInput = document.getElementById('appTermsAgree');

    const submitButton = document.querySelector(
        '.signup-form button[type="submit"]'
    );

    const name = nameInput.value.trim();
    const phone = phoneInput.value.trim();
    const email = emailInput.value.trim();
    const userId = idInput.value.trim();
    const password = pwInput.value;
    const passwordConfirm = pwConfirmInput.value;
    const rrn1 = rrn1Input.value.trim();
    const rrn2 = rrn2Input.value.trim();

    if (!name) {
        showToast('이름을 입력해 주세요.');
        nameInput.focus();
        return;
    }

    if (!/^01[0-9]{8,9}$/.test(phone)) {
        showToast('올바른 전화번호를 입력해 주세요.');
        phoneInput.focus();
        return;
    }

    if (typeof isPhoneVerified === 'undefined' || !isPhoneVerified) {
        showToast('전화번호 본인인증을 진행해 주세요.');
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showToast('올바른 이메일 주소를 입력해 주세요.');
        emailInput.focus();
        return;
    }

    if (!/^[a-zA-Z0-9]{6,12}$/.test(userId)) {
        showToast('아이디는 영문과 숫자 조합 6~12자로 입력해 주세요.');
        idInput.focus();
        return;
    }

    if (!isIdChecked || checkedUserId !== userId) {
        showToast('아이디 중복확인을 진행해 주세요.');
        idInput.focus();
        return;
    }

    if (password.length < 8 || password.length > 72) {
        showToast('비밀번호는 8~72자로 입력해 주세요.');
        pwInput.focus();
        return;
    }

    if (password !== passwordConfirm) {
        showToast('비밀번호가 일치하지 않습니다.');
        pwConfirmInput.focus();
        return;
    }

    if (!/^[0-9]{6}$/.test(rrn1)) {
        showToast('주민등록번호 앞자리를 확인해 주세요.');
        rrn1Input.focus();
        return;
    }

    if (!/^[1-8][0-9]{6}$/.test(rrn2)) {
        showToast('주민등록번호 뒷자리를 확인해 주세요.');
        rrn2Input.focus();
        return;
    }

    if (!termsInput.checked) {
        showToast('개인정보 수집 및 이용에 동의해 주세요.');
        return;
    }

    const newUser = {
        user_id: userId,
        password: password,
        real_name: name,
        phone: phone,
        email: email,
        rrn1: rrn1,
        rrn2First: rrn2.charAt(0)
    };

    isSignupProcessing = true;
    submitButton.disabled = true;
    submitButton.textContent = '가입 처리 중...';

    try {

        const data = await requestAPI('/api/signup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newUser)
        });

        if (!data.success) {
            throw new Error(data.message || '회원가입에 실패했습니다.');
        }

        showToast('회원가입이 성공적으로 완료되었습니다!');

        setTimeout(() => {
            resetSignupForm();
        }, 1800);

    } catch (error) {

        console.error('회원가입 오류:', error);
        showToast(error.message);

    } finally {

        isSignupProcessing = false;
        submitButton.disabled = false;
        submitButton.textContent = '가입완료';

    }
}


// ==========================================
// 3. 회원가입 폼 초기화
// ==========================================

function resetSignupForm() {

    const form = document.querySelector('.signup-form');

    if (form) form.reset();

    isIdChecked = false;
    checkedUserId = '';

    const idBadge = document.getElementById('idCheckBadge');

    if (idBadge) {
        idBadge.classList.remove('active');
        idBadge.style.display = 'none';
    }

    if (typeof isPhoneVerified !== 'undefined') {
        isPhoneVerified = false;
    }

    const verifyBadge = document.getElementById('verifyBadge');

    if (verifyBadge) {
        verifyBadge.classList.remove('active');
    }

    const phoneInput = document.getElementById('signupPhone');
    const nameInput = document.getElementById('signupName');

    if (phoneInput) phoneInput.readOnly = false;
    if (nameInput) nameInput.readOnly = false;

    const verifyButton = document.getElementById('openVerifyModalBtn');

    if (verifyButton) {
        verifyButton.disabled = false;
        verifyButton.innerHTML =
            '<i class="fa-solid fa-shield-halved"></i> 본인인증';
    }

    if (typeof resetModalState === 'function') {
        resetModalState();
    }

    const modal = document.getElementById('verifyModal');

    if (modal) modal.classList.remove('active');

    document.getElementById('signupScreen').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');

}


// ==========================================
// 4. DB 초기화
// 기존 GET /api/reset-db 방식 유지
// ==========================================

async function resetDatabase() {

    if (isDatabaseResetting) return;

    const confirmed = confirm(
        '정말 모든 회원 데이터를 삭제하시겠습니까?\n\n' +
        '삭제된 회원정보는 복구할 수 없습니다.'
    );

    if (!confirmed) return;

    const button = document.getElementById('resetDatabaseBtn');

    isDatabaseResetting = true;

    if (button) {
        button.disabled = true;
        button.textContent = 'DB 초기화 중...';
    }

    try {

        console.log('DB 초기화 요청 시작');

        // 기존 서버 API의 GET 방식 사용
        const data = await requestAPI('/api/reset-db');

        if (!data.success) {
            throw new Error(data.message || 'DB 초기화에 실패했습니다.');
        }

        console.log('DB 초기화 성공:', data);

        // 아이디 중복확인 상태 초기화
        isIdChecked = false;
        checkedUserId = '';

        const badge = document.getElementById('idCheckBadge');

        if (badge) {
            badge.classList.remove('active');
            badge.style.display = 'none';
        }

        // 본인인증 상태 초기화
        if (typeof resetPhoneVerification === 'function') {
            resetPhoneVerification();
        } else if (typeof isPhoneVerified !== 'undefined') {
            isPhoneVerified = false;
        }

        const verifyBadge = document.getElementById('verifyBadge');

        if (verifyBadge) {
            verifyBadge.classList.remove('active');
        }

        const phoneInput = document.getElementById('signupPhone');
        const nameInput = document.getElementById('signupName');

        if (phoneInput) phoneInput.readOnly = false;
        if (nameInput) nameInput.readOnly = false;

        const verifyButton = document.getElementById('openVerifyModalBtn');

        if (verifyButton) {
            verifyButton.disabled = false;
            verifyButton.innerHTML =
                '<i class="fa-solid fa-shield-halved"></i> 본인인증';
        }

        showToast(
            data.message || '모든 회원 데이터가 삭제되었습니다.'
        );

    } catch (error) {

        console.error('DB 초기화 오류:', error);

        showToast(
            'DB 초기화 실패: ' + error.message
        );

    } finally {

        isDatabaseResetting = false;

        if (button) {
            button.disabled = false;
            button.innerHTML =
                '<i class="fa-solid fa-trash-can"></i> 테스트용 DB 초기화';
        }

    }
}
