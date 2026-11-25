/* ==========================================
    LOGIN JS (login.html 로그인 화면 관리)
    - Supabase 직접 호출(RPC) 방식을 이용한 사용자 로그인 인증
    - 카카오 OAuth 2.0 REST API 기반 카카오 로그인 및 간편 회원가입 연동
    - 입력값 유효성 검증 및 토스트 알림 처리
    - 로그인 성공 시 사용자 세션 저장(birth_date 및 age 완벽 보장) 및 이용 안내 팝업(guideline.js) 연동
========================================== */

import { db } from '../Connect_DB.js'; // Supabase 클라이언트 임포트

/** 생년월일(YYYY-MM-DD)을 기준으로 만 나이를 계산합니다. */
function calculateAge(birthStr) {
    if (!birthStr) return null;
    const match = String(birthStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    const birth = new Date(year, month - 1, day);
    if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) return null;
    const today = new Date();
    let age = today.getFullYear() - year;
    if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) age--;
    return age >= 0 ? age : null;
}

/** 토스트 또는 alert로 메시지를 표시합니다. */
function notify(message) {
    if (typeof showToast === 'function') {
        showToast(message);
    } else {
        alert(message);
    }
}

/** 로그인 완료된 사용자 객체를 스토리지에 저장하고 이용 안내 모달을 띄웁니다. */
function finalizeLoginSession(userObj) {
    const userJsonStr = JSON.stringify(userObj);
    sessionStorage.setItem('user', userJsonStr);
    sessionStorage.setItem('tgather_user', userJsonStr);
    localStorage.setItem('user', userJsonStr);
    localStorage.setItem('tgather_user', userJsonStr);

    // 로그인 성공 직후 게시글 작성 전 필수 이용 안내 팝업(guideline.js) 노출
    if (typeof showGuideline === 'function') {
        showGuideline();
    } else {
        const guidelineModal = document.getElementById('guidelineModal');
        if (guidelineModal) {
            guidelineModal.classList.add('active');
            guidelineModal.setAttribute('aria-hidden', 'false');
        } else {
            location.href = 'home.html';
        }
    }
}

/** 현재 페이지 기준 카카오 Redirect URI를 반환합니다. */
function getKakaoRedirectUri() {
    if (typeof CONFIG !== 'undefined' && CONFIG.KAKAO_REDIRECT_URI) {
        return CONFIG.KAKAO_REDIRECT_URI;
    }
    return `${window.location.origin}${window.location.pathname}`;
}

/**
 * '카카오톡으로 시작하기' 버튼 클릭 핸들러
 * - 카카오 OAuth 2.0 인가 코드 요청
 */
export function handleKakaoStart() {
    if (typeof CONFIG === 'undefined' || !CONFIG.KAKAO_REST_API_KEY) {
        notify('카카오 REST API 키 설정(config.js)을 확인할 수 없습니다.');
        return;
    }

    if (window.location.protocol === 'file:') {
        notify('카카오 로그인은 로컬 웹 서버(http://localhost 등) 환경에서 실행해 주세요.');
        return;
    }

    const kakaoBtn = document.getElementById('kakaoStartBtn');
    if (kakaoBtn) {
        kakaoBtn.disabled = true;
        kakaoBtn.textContent = '카카오 로그인 연결 중...';
    }

    try {
        sessionStorage.removeItem('tgather_kakao_signup');
    } catch (e) {}

    const authUrl = new URL('https://kauth.kakao.com/oauth/authorize');
    authUrl.searchParams.set('client_id', CONFIG.KAKAO_REST_API_KEY);
    authUrl.searchParams.set('redirect_uri', getKakaoRedirectUri());
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'profile_nickname');
    window.location.href = authUrl.toString();
}

/**
 * 카카오 인가 코드로 액세스 토큰 및 사용자 프로필을 조회한 뒤
 * 기존 회원 로그인 또는 회원가입(signup.html) 자동 채움 이동을 수행합니다.
 */
async function processKakaoCallback(code) {
    const kakaoBtn = document.getElementById('kakaoStartBtn');
    const loginBtn = document.getElementById('loginSubmitBtn');

    if (kakaoBtn) {
        kakaoBtn.disabled = true;
        kakaoBtn.textContent = '카카오 계정 확인 중...';
    }
    if (loginBtn) {
        loginBtn.disabled = true;
    }

    try {
        if (typeof CONFIG === 'undefined' || !CONFIG.KAKAO_REST_API_KEY) {
            throw new Error('config.js에 KAKAO_REST_API_KEY가 설정되어 있지 않습니다.');
        }

        const redirectUri = getKakaoRedirectUri();

        // 1. 인가 코드(code)를 액세스 토큰으로 교환
        const tokenParams = new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: CONFIG.KAKAO_REST_API_KEY,
            redirect_uri: redirectUri,
            code
        });
        if (CONFIG.KAKAO_CLIENT_SECRET) {
            tokenParams.set('client_secret', CONFIG.KAKAO_CLIENT_SECRET);
        }

        const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'
            },
            body: tokenParams.toString()
        });

        const tokenData = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !tokenData.access_token) {
            console.error('카카오 토큰 발급 오류:', tokenData);
            if (tokenData.error_code === 'KOE006') {
                notify(`카카오 콘솔에 Redirect URI(${redirectUri})를 등록해 주세요.`);
            } else if (tokenData.error_code === 'KOE320') {
                notify('카카오 인증 코드가 만료되었습니다. 다시 시도해 주세요.');
            } else if (tokenData.error_code === 'KOE010') {
                notify('카카오 앱 Client Secret 설정을 확인해 주세요.');
            } else {
                notify('카카오 인증 토큰 발급에 실패했습니다.');
            }
            return;
        }

        // 2. 액세스 토큰으로 카카오 사용자 정보 조회
        const profileRes = await fetch('https://kapi.kakao.com/v2/user/me', {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
                'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'
            }
        });

        const kakaoUser = await profileRes.json().catch(() => ({}));
        if (!profileRes.ok || !kakaoUser.id) {
            console.error('카카오 사용자 정보 조회 오류:', kakaoUser);
            notify('카카오 프로필 정보를 불러오지 못했습니다.');
            return;
        }

        // 카카오에서 기본 제공되는 고유 회원번호(id)와 허가된 프로필명(profile_nickname -> 실명 입력란 기본값용)만 사용
        // DB user_mst.login_id 컬럼 길이 제한(VARCHAR(12))에 맞춰 'k' + 고유번호(최대 11자리)로 12자 이내 보장
        const kakaoId = String(kakaoUser.id);
        const kakaoLoginId = `k${kakaoId}`.slice(0, 12);
        const account = kakaoUser.kakao_account || {};
        const profile = account.profile || kakaoUser.properties || {};
        const kakaoProfileName = String(profile.nickname || '').trim();

        // 3. Supabase user_mst에서 카카오 고유 login_id로 기존 회원 조회
        const { data: member, error: kakaoIdErr } = await db
            .from('user_mst')
            .select('user_id, login_id, real_name, birth_date, gender, phone_number, email, is_verified, nickname')
            .eq('login_id', kakaoLoginId)
            .maybeSingle();

        if (kakaoIdErr) throw kakaoIdErr;

        // 4-A. 이미 가입된 회원인 경우 즉시 세션 생성 및 이용 안내 팝업 노출
        if (member) {
            const calculatedAge = calculateAge(member.birth_date);
            if (calculatedAge === null) {
                notify('회원 생년월일 정보를 확인할 수 없습니다. 관리자에게 문의해 주세요.');
                return;
            }

            const userObj = {
                user_id: member.user_id,
                login_id: member.login_id,
                real_name: member.real_name,
                name: member.real_name,
                nickname: member.nickname,
                email: member.email,
                phone: member.phone_number,
                gender: member.gender === 'M' ? '남성' : (member.gender === 'F' ? '여성' : member.gender),
                is_verified: member.is_verified,
                birth_date: member.birth_date,
                age: calculatedAge,
                audience_group: calculatedAge >= 20 ? 'adult' : 'minor',
                login_provider: 'kakao'
            };

            console.log('카카오 로그인 성공 & 사용자 정보 동기화 완료:', userObj);
            finalizeLoginSession(userObj);
            return;
        }

        // 4-B. 미가입 신규 카카오 사용자인 경우 로그인 ID와 프로필명(이름 칸 자동입력용)을 담아 회원가입 페이지로 이동
        sessionStorage.setItem('tgather_kakao_signup', JSON.stringify({
            login_id: kakaoLoginId,
            real_name: kakaoProfileName
        }));

        notify('처음 오셨네요! 추가 정보를 입력해 가입을 완료해 주세요.');
        setTimeout(() => {
            location.href = 'signup.html?from=kakao';
        }, 700);
    } catch (err) {
        console.error('카카오 로그인 처리 오류:', err);
        notify('카카오 로그인 처리 중 오류가 발생했습니다.');
    } finally {
        if (kakaoBtn) {
            kakaoBtn.disabled = false;
            kakaoBtn.textContent = '카카오톡으로 시작하기';
        }
        if (loginBtn) {
            loginBtn.disabled = false;
        }
    }
}

/**
 * login.html 초기 진입 시 카카오 리다이렉트 파라미터(?code=, ?error=, ?kakao_joined=1)를 확인합니다.
 */
export async function initKakaoLogin() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const oauthError = params.get('error');
    const oauthErrorDesc = params.get('error_description');
    const kakaoJoined = params.get('kakao_joined');

    // 주소창의 일회성 쿼리 파라미터 정리 (새로고침 시 인가 코드 재사용 에러 KOE320 방지)
    if (code || oauthError || kakaoJoined) {
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    if (kakaoJoined === '1') {
        const saved = typeof getUser === 'function' ? getUser() : null;
        if (saved) {
            notify('카카오 계정 가입이 완료되었습니다!');
            finalizeLoginSession(saved);
        }
        return;
    }

    if (oauthError) {
        console.warn('카카오 인가 응답 오류:', oauthError, oauthErrorDesc);
        if (oauthError === 'access_denied') {
            notify('카카오 로그인이 취소되었습니다.');
        } else {
            notify('카카오 인증에 실패했습니다. 설정을 확인해 주세요.');
        }
        return;
    }

    if (code) {
        await processKakaoCallback(code);
    }
}

/**
 * 로그인 폼 제출 이벤트 핸들러 함수 (Supabase RPC 연동)
 * @param {Event} e submit 이벤트 객체
 */
export async function handleLogin(e) {
    e.preventDefault();

    // 입력된 아이디와 비밀번호 취득 및 공백 제거
    const userId = document.getElementById('loginId').value.trim();
    const password = document.getElementById('loginPw').value;

    // 빈 값 검증
    if (!userId || !password) {
        notify('아이디와 비밀번호를 입력해 주세요.');
        return;
    }

    // 제출 버튼 비활성화 및 로딩 상태 텍스트 변경
    const submitBtn = document.getElementById('loginSubmitBtn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '로그인 중...';
    }

    try {
        // Supabase RPC('login_user')를 호출하여 인증 수행
        const { data, error } = await db.rpc('login_user', {
            p_login_id: userId,
            p_password: password
        });

        if (error) {
            console.error('로그인 DB 오류:', error);
            notify('로그인 처리 중 오류가 발생했습니다.');
            return;
        }

        // 일치하는 사용자 정보가 없는 경우
        if (!data || data.length === 0) {
            notify('아이디 또는 비밀번호가 틀립니다.');
            return;
        }

        let userObj = { ...data[0] };

        // 연령 구분의 단일 기준은 user_mst.birth_date입니다. RPC의 오래된 age 값은 사용하지 않습니다.
        try {
            const resolvedUserId = userObj.user_id ?? userObj.id;
            let userQuery = db.from('user_mst').select('user_id, birth_date, nickname');
            if (resolvedUserId !== undefined && resolvedUserId !== null) {
                userQuery = userQuery.eq('user_id', resolvedUserId);
            } else {
                userQuery = userQuery.eq('login_id', userId);
            }
            const { data: userData, error: userError } = await userQuery.maybeSingle();
            if (userError) throw userError;
            if (!userData?.birth_date) throw new Error('회원 생년월일(birth_date)을 확인할 수 없습니다.');
            userObj.user_id = userData.user_id ?? resolvedUserId;
            userObj.birth_date = userData.birth_date;
            if (userData.nickname) userObj.nickname = userData.nickname;
        } catch (fetchErr) {
            console.error('회원 생년월일 조회 실패:', fetchErr);
            notify('회원 생년월일을 확인할 수 없습니다. 관리자에게 문의해 주세요.');
            return;
        }

        const calculatedAge = calculateAge(userObj.birth_date);
        if (calculatedAge === null) {
            notify('회원 생년월일 형식이 올바르지 않습니다.');
            return;
        }
        userObj.age = calculatedAge;
        userObj.audience_group = calculatedAge >= 20 ? 'adult' : 'minor';

        console.log('로그인 성공 & 사용자 정보 동기화 완료:', userObj);
        finalizeLoginSession(userObj);

    } catch (err) {
        console.error('로그인 시스템 오류:', err);
        notify('로그인 중 문제가 발생했습니다.');
    } finally {
        // 로그인 처리 완료 후 버튼 상태 복구
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '로그인';
        }
    }
}
