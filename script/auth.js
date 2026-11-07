
/* ==========================================
   AUTH JS
   T-Gather 개발용 휴대폰 인증
========================================== */

let isPhoneVerified = false;

let selectedCarrier = '';

let currentAuthCode = '';

let timerInterval = null;

let verificationExpiresAt = 0;

let verifiedPhone = '';

let verifiedName = '';


// ======================================
// 초기 이벤트 등록
// ======================================

document.addEventListener('DOMContentLoaded', () => {

    // 본인인증 모달 열기
    document.getElementById('openVerifyModalBtn')
        .addEventListener('click', openVerifyModal);

    // 모달 닫기
    document.getElementById('closeModalBtn')
        .addEventListener('click', closeVerifyModal);

    // 통신사 선택
    document.querySelectorAll('.carrier-btn').forEach(btn => {

        btn.addEventListener('click', () => {
            selectCarrier(btn);
        });

    });

    // 전체 약관
    document.getElementById('checkAllTerms')
        .addEventListener('change', function() {

            document.querySelectorAll('.sub-term').forEach(cb => {

                cb.checked = this.checked;

            });

        });

    // 개별 약관
    document.querySelectorAll('.sub-term').forEach(cb => {

        cb.addEventListener('change', updateAllTerms);

    });

    // 인증번호 발송
    document.getElementById('requestSmsBtn')
        .addEventListener('click', requestSmsCode);

    // 인증번호 자동입력
    document.getElementById('autoFillCodeBtn')
        .addEventListener('click', autoFillCode);

    // 인증 확인
    document.getElementById('verifySmsBtn')
        .addEventListener('click', verifySmsCode);

    // 재발송
    document.getElementById('resendSmsBtn')
        .addEventListener('click', requestSmsCode);

    // 이름 변경 시 인증 초기화
    document.getElementById('signupName')
        .addEventListener('input', invalidatePhoneVerification);

    // 전화번호 변경 시 인증 초기화
    document.getElementById('signupPhone')
        .addEventListener('input', invalidatePhoneVerification);

    // 배경 클릭 시 모달 닫기
    document.getElementById('verifyModal')
        .addEventListener('click', (e) => {

            if (e.target.id === 'verifyModal') {
                closeVerifyModal();
            }

        });

});


// ======================================
// 본인인증 모달 열기
// ======================================

async function openVerifyModal() {

    if (isPhoneVerified) {

        showToast('이미 본인인증이 완료되었습니다.');

        return;

    }

    const nameInput = document.getElementById('signupName');

    const phoneInput = document.getElementById('signupPhone');

    const name = nameInput.value.trim();

    const phone = phoneInput.value.trim();

    if (!name) {

        showToast('이름을 먼저 입력해 주세요.');

        nameInput.focus();

        return;

    }

    if (!/^01[0-9]{8,9}$/.test(phone)) {

        showToast('올바른 전화번호를 입력해 주세요.');

        phoneInput.focus();

        return;

    }

    const trigger = document.getElementById('openVerifyModalBtn');

    trigger.disabled = true;

    try {

        const response = await fetch(
            `/api/check-phone?phone=${encodeURIComponent(phone)}`
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(data.message || '전화번호 확인에 실패했습니다.');

        }

        if (data.exists) {

            showToast('이미 가입된 전화번호입니다.');

            phoneInput.focus();

            return;

        }

        resetModalState();

        document.getElementById('verifyModal')
            .classList.add('active');

    } catch (err) {

        console.error(err);

        showToast(err.message || '전화번호 확인 중 오류가 발생했습니다.');

    } finally {

        trigger.disabled = false;

    }

}


// ======================================
// 모달 닫기
// ======================================

function closeVerifyModal() {

    document.getElementById('verifyModal')
        .classList.remove('active');

    clearInterval(timerInterval);

    timerInterval = null;

}


// ======================================
// 통신사 선택
// ======================================

function selectCarrier(btn) {

    document.querySelectorAll('.carrier-btn').forEach(b => {

        b.classList.remove('selected');

    });

    btn.classList.add('selected');

    selectedCarrier = btn.textContent.trim();

}


// ======================================
// 약관 전체 선택 상태
// ======================================

function updateAllTerms() {

    const terms = [
        ...document.querySelectorAll('.sub-term')
    ];

    const allChecked =
        terms.length > 0 &&
        terms.every(cb => cb.checked);

    document.getElementById('checkAllTerms')
        .checked = allChecked;

}


// ======================================
// 인증번호 발송
// ======================================

function requestSmsCode() {

    if (!selectedCarrier) {

        showToast('통신사를 선택해 주세요.');

        return;

    }

    const terms = [
        ...document.querySelectorAll('.sub-term')
    ];

    if (terms.length === 0 || !terms.every(cb => cb.checked)) {

        showToast('모든 필수 약관에 동의해 주세요.');

        return;

    }

    const phone = document.getElementById('signupPhone')
        .value.trim();

    if (!/^01[0-9]{8,9}$/.test(phone)) {

        showToast('전화번호를 다시 확인해 주세요.');

        return;

    }

    // 개발용 인증번호 생성
    currentAuthCode = String(
        Math.floor(100000 + Math.random() * 900000)
    );

    // 3분 유효시간
    verificationExpiresAt = Date.now() + 180000;

    document.getElementById('modalStep1')
        .style.display = 'none';

    document.getElementById('modalStep2')
        .style.display = 'block';

    document.getElementById('generatedCodeDisplay')
        .textContent = currentAuthCode;

    document.getElementById('testCodeToast')
        .style.display = 'flex';

    document.getElementById('smsCodeInput')
        .value = '';

    startTimer();

    showToast('개발용 인증번호가 생성되었습니다.');

}


// ======================================
// 인증번호 자동 입력
// ======================================

function autoFillCode() {

    if (!currentAuthCode) {

        showToast('인증번호가 없습니다.');

        return;

    }

    document.getElementById('smsCodeInput')
        .value = currentAuthCode;

}


// ======================================
// 인증 타이머
// ======================================

function startTimer() {

    clearInterval(timerInterval);

    const display = document.getElementById('timerDisplay');

    function updateTimer() {

        const remaining = Math.max(
            0,
            Math.ceil((verificationExpiresAt - Date.now()) / 1000)
        );

        const minutes = Math.floor(remaining / 60);

        const seconds = remaining % 60;

        display.textContent =
            String(minutes).padStart(2, '0') +
            ':' +
            String(seconds).padStart(2, '0');

        if (remaining <= 0) {

            clearInterval(timerInterval);

            timerInterval = null;

            currentAuthCode = '';

            display.textContent = '만료됨';

            showToast('인증번호가 만료되었습니다. 다시 발송해 주세요.');

        }

    }

    updateTimer();

    timerInterval = setInterval(updateTimer, 1000);

}


// ======================================
// 인증번호 확인
// ======================================

function verifySmsCode() {

    const inputCode = document.getElementById('smsCodeInput')
        .value.trim();

    if (!/^[0-9]{6}$/.test(inputCode)) {

        showToast('6자리 인증번호를 입력해 주세요.');

        return;

    }

    if (
        !currentAuthCode ||
        Date.now() >= verificationExpiresAt
    ) {

        clearInterval(timerInterval);

        timerInterval = null;

        currentAuthCode = '';

        showToast('인증번호가 만료되었습니다.');

        return;

    }

    if (inputCode !== currentAuthCode) {

        showToast('인증번호가 일치하지 않습니다.');

        return;

    }

    // 개발용 인증 완료
    isPhoneVerified = true;

    verifiedPhone = document.getElementById('signupPhone')
        .value.trim();

    verifiedName = document.getElementById('signupName')
        .value.trim();

    clearInterval(timerInterval);

    timerInterval = null;

    currentAuthCode = '';

    const phoneInput = document.getElementById('signupPhone');

    const nameInput = document.getElementById('signupName');

    phoneInput.readOnly = true;

    nameInput.readOnly = true;

    const trigger = document.getElementById('openVerifyModalBtn');

    trigger.innerHTML =
        '<i class="fa-solid fa-check"></i> 인증완료';

    trigger.disabled = true;

    document.getElementById('verifyBadge')
        .classList.add('active');

    document.getElementById('verifyModal')
        .classList.remove('active');

    showToast('개발용 본인인증이 완료되었습니다.');

}


// ======================================
// 인증 모달 초기화
// ======================================

function resetModalState() {

    selectedCarrier = '';

    currentAuthCode = '';

    verificationExpiresAt = 0;

    clearInterval(timerInterval);

    timerInterval = null;

    document.querySelectorAll('.carrier-btn').forEach(btn => {

        btn.classList.remove('selected');

    });

    document.getElementById('checkAllTerms')
        .checked = false;

    document.querySelectorAll('.sub-term').forEach(cb => {

        cb.checked = false;

    });

    document.getElementById('modalStep1')
        .style.display = 'block';

    document.getElementById('modalStep2')
        .style.display = 'none';

    document.getElementById('smsCodeInput')
        .value = '';

    document.getElementById('testCodeToast')
        .style.display = 'none';

    document.getElementById('timerDisplay')
        .textContent = '03:00';

}


// ======================================
// 인증 상태 초기화
// ======================================

function resetPhoneVerification() {

    isPhoneVerified = false;

    verifiedPhone = '';

    verifiedName = '';

    resetModalState();

    const phoneInput = document.getElementById('signupPhone');

    const nameInput = document.getElementById('signupName');

    phoneInput.readOnly = false;

    nameInput.readOnly = false;

    const trigger = document.getElementById('openVerifyModalBtn');

    trigger.disabled = false;

    trigger.innerHTML =
        '<i class="fa-solid fa-shield-halved"></i> 본인인증';

    document.getElementById('verifyBadge')
        .classList.remove('active');

}


// ======================================
// 이름 또는 전화번호 변경 감지
// ======================================

function invalidatePhoneVerification() {

    if (!isPhoneVerified) return;

    resetPhoneVerification();

    showToast('정보가 변경되어 인증을 다시 진행해 주세요.');

}
