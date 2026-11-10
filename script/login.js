/* ==========================================
   LOGIN JS  (login.html)
   Supabase 직접 호출(RPC) 방식으로 로그인 처리
========================================== */
import { db } from '../Connect_DB.js'; // Conect_DB.js 임포트

export async function handleLogin(e) {
    e.preventDefault();

    const userId = document.getElementById('loginId').value.trim();
    const password = document.getElementById('loginPw').value;

    if (!userId || !password) {
        showToast('아이디와 비밀번호를 입력해 주세요.');
        return;
    }

    const submitBtn = document.getElementById('loginSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = '로그인 중...';

    try {
        const { data, error } = await db.rpc('login_user', {
            p_login_id: userId,
            p_password: password
        });

        if (error) {
            console.error('로그인 DB 오류:', error);
            showToast('로그인 처리 중 오류가 발생했습니다.');
            return;
        }

        if (!data || data.length === 0) {
            showToast('아이디 또는 비밀번호가 틀립니다.');
            return;
        }

        console.log('로그인 성공:', data[0]);

        // 기존 auth.js 등의 saveUser 함수를 사용해 세션 저장
        // (saveUser 함수가 전역에 있다고 가정)
        if (typeof saveUser === 'function') {
            saveUser(data[0]);
        } else {
            sessionStorage.setItem('user', JSON.stringify(data[0]));
        }

        // 이용 안내 팝업 (guideline.js) 띄우기
        if (typeof showGuideline === 'function') {
            showGuideline();
        } else {
            document.getElementById('guidelineModal').classList.add('show');
            document.getElementById('guidelineModal').setAttribute('aria-hidden', 'false');
        }

    } catch (err) {
        console.error('로그인 시스템 오류:', err);
        showToast('로그인 중 문제가 발생했습니다.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '로그인';
    }
}
