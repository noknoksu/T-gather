/* ==========================================
    T-GATHER SIGNUP JS (회원가입 화면 전용)
    - 이름 검증 강화: 숫자가 포함된 이름(예: 김경서12) 및 특수문자/자음 단독 입력 완벽 차단
    - 브라우저 기본 HTML validation pattern 강제 제거 (1자리 뒷자리 에러 해결)
    - 이름 readOnly/disabled 상태 강제 해제 (수정 불가능 현상 수정)
    - 99년생 이하 1-2 / 00년생 이상 3-4 성별코드 매핑 검증
    - Supabase RPC 연동 및 세션 데이터 동기화
========================================== */

let isIdChecked = false;
let checkedUserId = '';
let isSignupProcessing = false;
let isIdChecking = false;
let isNicknameChecked = false;
let checkedNickname = '';
let isNicknameChecking = false;
let kakaoSignupInfo = null;

/** 카카오 로그인으로부터 전달된 가입 대기 정보를 읽어옵니다. */
function loadKakaoSignupInfo() {
    try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('from') !== 'kakao') {
            sessionStorage.removeItem('tgather_kakao_signup');
            return null;
        }
        const raw = sessionStorage.getItem('tgather_kakao_signup');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.login_id) return null;
        return parsed;
    } catch (e) {
        return null;
    }
}

/** 카카오 계정용 임의 비밀번호를 생성합니다. */
function generateKakaoPassword() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        const arr = new Uint32Array(24);
        window.crypto.getRandomValues(arr);
        return 'Kk!' + Array.from(arr, (n) => chars[n % chars.length]).join('');
    }
    let out = 'Kk!';
    for (let i = 0; i < 24; i++) {
        out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
}

// ==========================================
// 보조 함수: 이름 입력창 잠금 상태 강제 해제
// ==========================================
function unlockNameInput() {
    const nameInput = document.getElementById('signupName');
    if (nameInput) {
        nameInput.readOnly = false;
        nameInput.disabled = false;
        nameInput.removeAttribute('readonly');
        nameInput.removeAttribute('disabled');
        nameInput.style.pointerEvents = 'auto';
        nameInput.style.backgroundColor = '#ffffff';
    }
}

// ==========================================
// 페이지 초기화 및 HTML 검증 속성 강제 교정
// ==========================================
document.addEventListener('DOMContentLoaded', () => {

    // 1. 이름 입력창 강제 해제
    unlockNameInput();

    const nameInput = document.getElementById('signupName');
    if (nameInput) {
        nameInput.addEventListener('focus', unlockNameInput);
        nameInput.addEventListener('click', unlockNameInput);
    }

    // 2. 주민번호 입력란 HTML pattern 제거 및 maxlength 지정
    const rrn2Input = document.getElementById('signupRrn2') || document.getElementById('signupRrnBack');
    if (rrn2Input) {
        rrn2Input.removeAttribute('pattern');
        rrn2Input.setAttribute('maxlength', '1');
    }

    const rrn1Input = document.getElementById('signupRrn1') || document.getElementById('signupRrnFront');
    if (rrn1Input) {
        rrn1Input.removeAttribute('pattern');
        rrn1Input.setAttribute('maxlength', '6');
    }

    // 아이디 입력 변경 시 중복확인 초기화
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

    // 닉네임 입력 변경 시 중복확인 초기화
    const nicknameInput = document.getElementById('signupNickname');
    if (nicknameInput) {
        nicknameInput.addEventListener('input', () => {
            isNicknameChecked = false;
            checkedNickname = '';

            const badge = document.getElementById('nicknameCheckBadge');
            if (badge) {
                badge.classList.remove('active');
                badge.style.display = 'none';
            }
        });
    }

    // 3. 카카오 연동 회원가입 모드 초기화 (카카오 프로필명 -> 이름 칸 자동 채움, 익명 닉네임은 직접 설정, 이메일/ID/PW 생략)
    kakaoSignupInfo = loadKakaoSignupInfo();
    if (kakaoSignupInfo) {
        const banner = document.getElementById('kakaoSignupBanner');
        if (banner) banner.hidden = false;

        const titleEl = document.querySelector('.signup-title');
        if (titleEl) titleEl.textContent = '카카오 간편 회원가입';

        const backBtn = document.getElementById('backToLoginBtn');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                try { sessionStorage.removeItem('tgather_kakao_signup'); } catch (e) {}
            });
        }

        // 카카오 프로필명(profile_nickname)은 실명인 경우가 많으므로 이름(signupName)에 자동 입력하고,
        // 커뮤니티 익명성 보장을 위해 닉네임(signupNickname)은 비워 두어 사용자가 직접 정하도록 처리
        const kakaoRealName = String(kakaoSignupInfo.real_name || '').trim();
        if (kakaoRealName && nameInput && !nameInput.value) {
            unlockNameInput();
            nameInput.value = kakaoRealName;
        }
        if (nicknameInput) {
            nicknameInput.value = '';
        }

        // 카카오에서 제공되지 않는 이메일(권한 없음) 및 일반 아이디·비밀번호 입력란은 숨기고 내부 값으로 처리
        ['emailFormGroup', 'idFormGroup', 'pwFormGroup', 'pwConfirmFormGroup'].forEach((groupId) => {
            const group = document.getElementById(groupId);
            if (group) group.style.display = 'none';
        });
        ['signupEmail', 'signupId', 'signupPw', 'signupPwConfirm'].forEach((fieldId) => {
            const field = document.getElementById(fieldId);
            if (field) field.removeAttribute('required');
        });
    }

});

// ==========================================
// 보조 함수: 만 나이 계산
// ==========================================
function calculateAgeFromBirth(birthStr) {
    if (!birthStr) return 0;
    let cleaned = String(birthStr).replace(/[^0-9]/g, '');
    if (cleaned.length < 8) return 0;

    const birthYear = parseInt(cleaned.substring(0, 4), 10);
    const birthMonth = parseInt(cleaned.substring(4, 6), 10) - 1;
    const birthDay = parseInt(cleaned.substring(6, 8), 10);

    const today = new Date();
    let age = today.getFullYear() - birthYear;
    const monthDiff = today.getMonth() - birthMonth;

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDay)) {
        age--;
    }
    return age;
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
    if (button) button.disabled = true;

    try {
        const dbClient = window.db || window.supabase;
        if (!dbClient) throw new Error('데이터베이스 연결을 확인할 수 없습니다.');

        const { data: available, error } = await dbClient.rpc('check_login_id', { p_login_id: userId });
        if (error) throw new Error(error.message);
        
        const data = { exists: !available };

        if (input.value.trim() !== userId) {
            showToast('아이디가 변경되었습니다. 다시 확인해 주세요.');
            return;
        }

        if (data.exists) {
            isIdChecked = false;
            checkedUserId = '';

            if (badge) {
                badge.style.display = 'none';
                badge.classList.remove('active');
            }

            showToast('이미 사용 중인 아이디입니다.');
            input.focus();
            return;
        }

        isIdChecked = true;
        checkedUserId = userId;

        if (badge) {
            badge.style.display = 'inline-flex';
            badge.classList.add('active');
        }

        showToast('사용 가능한 아이디입니다.');

    } catch (error) {
        console.error('아이디 중복확인 오류:', error);
        showToast(error.message || '아이디 중복확인 중 오류가 발생했습니다.');
    } finally {
        isIdChecking = false;
        if (button) button.disabled = false;
    }
}

// ==========================================
// 1-2. 닉네임 중복확인
// ==========================================
async function checkDuplicateNickname() {
    if (isNicknameChecking) return;

    const input = document.getElementById('signupNickname');
    const button = document.getElementById('checkNicknameBtn');
    const badge = document.getElementById('nicknameCheckBadge');

    const nickname = input.value.trim();

    if (nickname.length < 2 || nickname.length > 12) {
        showToast('닉네임은 2~12자로 입력해 주세요.');
        input.focus();
        return;
    }

    isNicknameChecking = true;
    if (button) button.disabled = true;

    try {
        const dbClient = window.db || window.supabase;
        if (!dbClient) throw new Error('데이터베이스 연결을 확인할 수 없습니다.');

        const { data: available, error } = await dbClient.rpc('check_nickname', { p_nickname: nickname });
        if (error) throw new Error(error.message);
        
        const data = { exists: !available };

        if (input.value.trim() !== nickname) {
            showToast('닉네임이 변경되었습니다. 다시 확인해 주세요.');
            return;
        }

        if (data.exists) {
            isNicknameChecked = false;
            checkedNickname = '';

            if (badge) {
                badge.style.display = 'none';
                badge.classList.remove('active');
            }

            showToast('이미 사용 중인 닉네임입니다.');
            input.focus();
            return;
        }

        isNicknameChecked = true;
        checkedNickname = nickname;

        if (badge) {
            badge.style.display = 'inline-flex';
            badge.classList.add('active');
        }

        showToast('사용 가능한 닉네임입니다.');

    } catch (error) {
        console.error('닉네임 중복확인 오류:', error);
        showToast(error.message || '닉네임 중복확인 중 오류가 발생했습니다.');
    } finally {
        isNicknameChecking = false;
        if (button) button.disabled = false;
    }
}

// ==========================================
// 2. 회원가입 제출 처리
// ==========================================
async function handleSignup(event) {
    if (event) event.preventDefault();

    if (isSignupProcessing) return;

    // DOM 폼 입력 요소 참조
    const nameInput = document.getElementById('signupName');
    const phoneInput = document.getElementById('signupPhone');
    const emailInput = document.querySelector('.signup-form input[type="email"]') || document.getElementById('signupEmail');
    const idInput = document.getElementById('signupId');
    const pwInput = document.getElementById('signupPw');
    const pwConfirmInput = document.getElementById('signupPwConfirm');
    const nicknameInput = document.getElementById('signupNickname');
    const rrn1Input = document.getElementById('signupRrn1') || document.getElementById('signupRrnFront');
    const rrn2Input = document.getElementById('signupRrn2') || document.getElementById('signupRrnBack');
    const termsInput = document.getElementById('appTermsAgree') || document.getElementById('checkAllTerms');

    const submitButton = document.querySelector('.signup-form button[type="submit"]') || document.getElementById('signupSubmitBtn');

    // 입력값 추출
    const name = nameInput ? nameInput.value.trim() : '';
    const nickname = nicknameInput ? nicknameInput.value.trim() : '';
    const phone = phoneInput ? phoneInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const userId = idInput ? idInput.value.trim() : '';
    const password = pwInput ? pwInput.value : '';
    const passwordConfirm = pwConfirmInput ? pwConfirmInput.value : '';
    const rrn1 = rrn1Input ? rrn1Input.value.trim() : '';
    const rrn2 = rrn2Input ? rrn2Input.value.trim() : '';

    // ★ 1. [이름 정교 검증]: 숫자가 들어가면(예: 김경서12) 바로 차단
    // 순수 완성형 한글(2~5자) 또는 순수 영문(2~20자)만 허용
    const koreanNameRegex = /^[가-힣]{2,5}$/;
    const englishNameRegex = /^[a-zA-Z\s]{2,20}$/;

    if (!name || (!koreanNameRegex.test(name) && !englishNameRegex.test(name))) {
        showToast('이름을 다시 입력해주세요.');
        if (nameInput) {
            unlockNameInput();
            nameInput.focus();
        }
        return;
    }

    // 2. [주민번호 앞자리 생년월일 검증]
    if (!/^[0-9]{6}$/.test(rrn1)) {
        showToast('주민등록번호 앞자리 6자리를 확인해 주세요.');
        if (rrn1Input) rrn1Input.focus();
        return;
    }

    const yy = parseInt(rrn1.substring(0, 2), 10);
    const mm = parseInt(rrn1.substring(2, 4), 10);
    const dd = parseInt(rrn1.substring(4, 6), 10);

    if (mm < 1 || mm > 12) {
        showToast('올바른 생년월일 6자리를 입력해 주세요.');
        if (rrn1Input) rrn1Input.focus();
        return;
    }

    const isBorn2000s = yy >= 0 && yy <= 26;
    const yearPrefix = isBorn2000s ? '20' : '19';
    const fullYear = parseInt(yearPrefix + rrn1.substring(0, 2), 10);

    const maxDaysInMonth = new Date(fullYear, mm, 0).getDate();
    if (dd < 1 || dd > maxDaysInMonth) {
        showToast('올바른 생년월일 6자리를 입력해 주세요.');
        if (rrn1Input) rrn1Input.focus();
        return;
    }

    const birthDateObj = new Date(fullYear, mm - 1, dd);
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    if (birthDateObj > today) {
        showToast('주민번호 앞자리를 다시 확인해 주세요.');
        if (rrn1Input) rrn1Input.focus();
        return;
    }

    // 3. [주민번호 뒷자리 성별코드 검증] (1999년생까지 1-2 / 2000년생부터 3-4)
    const g = rrn2.charAt(0);
    if (!g || !/^[1-4]$/.test(g)) {
        showToast('주민번호 뒷자리를 다시 입력해주세요.');
        if (rrn2Input) rrn2Input.focus();
        return;
    }

    if (!isBorn2000s && (g !== '1' && g !== '2')) {
        showToast('주민번호 뒷자리를 다시 입력해주세요.');
        if (rrn2Input) rrn2Input.focus();
        return;
    }

    if (isBorn2000s && (g !== '3' && g !== '4')) {
        showToast('주민번호 뒷자리를 다시 입력해주세요.');
        if (rrn2Input) rrn2Input.focus();
        return;
    }

    // 4. [전화번호 및 본인인증]
    if (!/^01[0-9]{8,9}$/.test(phone)) {
        showToast('올바른 전화번호를 입력해 주세요.');
        if (phoneInput) phoneInput.focus();
        return;
    }

    if (typeof isPhoneVerified === 'undefined' || !isPhoneVerified) {
        showToast('전화번호 본인인증을 진행해 주세요.');
        return;
    }

    // 5. [닉네임 검증]
    if (nickname.length < 2 || nickname.length > 12) {
        showToast('닉네임은 2~12자로 입력해 주세요.');
        if (nicknameInput) nicknameInput.focus();
        return;
    }

    if (!isNicknameChecked || checkedNickname !== nickname) {
        showToast('닉네임 중복확인을 진행해 주세요.');
        if (nicknameInput) nicknameInput.focus();
        return;
    }

    // 6. [이메일, 아이디, 비밀번호]
    const isKakaoMode = Boolean(kakaoSignupInfo && kakaoSignupInfo.login_id);
    const finalLoginId = isKakaoMode ? kakaoSignupInfo.login_id : userId;
    const finalPassword = isKakaoMode ? generateKakaoPassword() : password;
    const finalEmail = isKakaoMode
        ? `${kakaoSignupInfo.login_id}@kakao.tgather.local`
        : email;

    if (!isKakaoMode) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showToast('올바른 이메일 주소를 입력해 주세요.');
            if (emailInput) emailInput.focus();
            return;
        }

        if (!/^[a-zA-Z0-9]{6,12}$/.test(userId)) {
            showToast('아이디는 영문과 숫자 조합 6~12자로 입력해 주세요.');
            if (idInput) idInput.focus();
            return;
        }

        if (!isIdChecked || checkedUserId !== userId) {
            showToast('아이디 중복확인을 진행해 주세요.');
            if (idInput) idInput.focus();
            return;
        }

        if (password.length < 8 || password.length > 72) {
            showToast('비밀번호는 8~72자로 입력해 주세요.');
            if (pwInput) pwInput.focus();
            return;
        }

        if (password !== passwordConfirm) {
            showToast('비밀번호가 일치하지 않습니다.');
            if (pwConfirmInput) pwConfirmInput.focus();
            return;
        }
    }

    if (termsInput && !termsInput.checked) {
        showToast('개인정보 수집 및 이용에 동의해 주세요.');
        return;
    }

    isSignupProcessing = true;
    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = '가입 처리 중...';
    }

    const birthMonthStr = String(mm).padStart(2, '0');
    const birthDayStr = String(dd).padStart(2, '0');
    const birth = `${fullYear}-${birthMonthStr}-${birthDayStr}`;
    const gender = (g === '1' || g === '3') ? 'M' : 'F';
    const age = calculateAgeFromBirth(birth);

    try {
        const dbClient = window.db || window.supabase;
        if (!dbClient) throw new Error('데이터베이스 연결을 확인할 수 없습니다.');

        const { error } = await dbClient.rpc('signup_user', {
            p_login_id:   finalLoginId,
            p_password:   finalPassword,
            p_real_name:  name,
            p_birth_date: birth,
            p_gender:     gender,
            p_phone:      phone,
            p_email:      finalEmail,
            p_nickname:   nickname,
            p_is_verified: isPhoneVerified
        });

        if (error) {
            if (error.message && error.message.includes('uk_user_mst_email')) {
                showToast('이미 사용 중인 이메일입니다. 다른 이메일을 입력해 주세요.');
                return;
            }
            if (error.message && error.message.includes('uk_user_mst_login_id')) {
                showToast(isKakaoMode ? '이미 가입된 카카오 계정입니다. 로그인 화면에서 다시 시작해 주세요.' : '이미 사용 중인 아이디입니다.');
                return;
            }
            if (error.message && error.message.includes('uk_user_mst_phone')) {
                showToast('이미 가입된 전화번호입니다.');
                return;
            }
            throw new Error(error.message);
        }

        // 가입 직후 DB에서 생성된 user_id까지 함께 조회하여 세션 정합성 보장
        let createdUserId = null;
        try {
            const { data: createdMember } = await dbClient
                .from('user_mst')
                .select('user_id')
                .eq('login_id', finalLoginId)
                .maybeSingle();
            if (createdMember && createdMember.user_id !== undefined) {
                createdUserId = createdMember.user_id;
            }
        } catch (e) {}

        const newUserObj = {
            ...(createdUserId !== null ? { user_id: createdUserId } : {}),
            login_id: finalLoginId,
            real_name: name,
            name: name,
            nickname: nickname,
            email: finalEmail,
            phone: phone,
            gender: gender === 'M' ? '남성' : '여성',
            is_verified: isPhoneVerified,
            birth_date: birth,
            age: age,
            audience_group: age >= 20 ? 'adult' : 'minor',
            ...(isKakaoMode ? { login_provider: 'kakao' } : {})
        };

        const userStr = JSON.stringify(newUserObj);
        sessionStorage.setItem('user', userStr);
        sessionStorage.setItem('tgather_user', userStr);
        localStorage.setItem('user', userStr);
        localStorage.setItem('tgather_user', userStr);

        if (isKakaoMode) {
            try { sessionStorage.removeItem('tgather_kakao_signup'); } catch (e) {}
            showToast('카카오 회원가입이 완료되었습니다!');
            setTimeout(() => {
                location.href = 'login.html?kakao_joined=1';
            }, 900);
            return;
        }

        showToast('회원가입이 성공적으로 완료되었습니다!');

        setTimeout(() => {
            resetSignupForm();
        }, 1800);

    } catch (error) {
        console.error('회원가입 오류:', error);
        showToast(error.message || '회원가입 중 오류가 발생했습니다.');
    } finally {
        isSignupProcessing = false;
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = '가입완료';
        }
    }
}

// ==========================================
// 3. 회원가입 폼 초기화 함수
// ==========================================
function resetSignupForm() {
    const form = document.querySelector('.signup-form');
    if (form) form.reset();

    isIdChecked = false;
    checkedUserId = '';

    isNicknameChecked = false;
    checkedNickname = '';

    const nicknameBadge = document.getElementById('nicknameCheckBadge');
    if (nicknameBadge) {
        nicknameBadge.classList.remove('active');
        nicknameBadge.style.display = 'none';
    }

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
    if (phoneInput) phoneInput.readOnly = false;
    
    unlockNameInput();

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

    location.href = 'login.html';
}

