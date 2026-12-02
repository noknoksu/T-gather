/**
 * 회원탈퇴 전용 화면/통신 로직.
 *
 * - 브라우저 기본 confirm()/prompt() 대신 앱 프레임 안의 모달을 사용합니다.
 * - 현재 비밀번호와 주의사항 확인을 요구합니다.
 * - DB의 withdraw_my_account_v2 RPC가 true를 반환한 경우에만 로그인 상태를 지웁니다.
 * - 실패한 경우 계정/세션은 유지하고 모달에 오류를 표시합니다.
 *
 * 주의: 현재 프로젝트는 Supabase Auth가 아닌 자체 로그인 RPC를 사용합니다.
 * 실제 서비스에 배포하려면 서버 인증, RLS 및 요청 제한을 별도로 보강해야 합니다.
 */

/**
 * 마이페이지 회원탈퇴 모달의 이벤트를 한 번만 연결합니다.
 * @param {object} db - Supabase 클라이언트
 * @param {Function} getCurrentUser - common.js에서 제공하는 getUser 함수
 */
export function WithdrawDialog(db, getCurrentUser) {
    const $ = (id) => document.getElementById(id);
    const trigger = $('withdrawBtn');
    const overlay = $('withdrawDialog');
    const panel = $('withdrawDialogPanel');
    const form = $('withdrawForm');
    const password = $('withdrawPassword');
    const passwordToggle = $('withdrawPasswordToggle');
    const acknowledge = $('withdrawAcknowledge');
    const submit = $('withdrawSubmit');
    const errorMessage = $('withdrawError');
    const doneView = $('withdrawDone');
    const doneButton = $('withdrawDoneButton');
    const closeButtons = overlay?.querySelectorAll('[data-withdraw-close]');

    // 다른 화면에 이 파일이 로드되어도 오류를 발생시키지 않습니다.
    if (!trigger || !overlay || !panel || !form || !password || !acknowledge ||
        !submit || !errorMessage || !doneView || !doneButton) return;

    let kakaoMode = false;
    let busy = false;
    let completed = false;
    let previousFocus = null;

    /** 제출 가능 상태를 현재 입력값에 맞춰 갱신합니다. */
    function updateSubmitState() {
        submit.disabled = busy || completed || !acknowledge.checked || (!kakaoMode && !password.value);
    }

    /** 실패 메시지는 앱 모달 안에서만 표시합니다. */
    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.hidden = false;
    }

    function clearError() {
        errorMessage.textContent = '';
        errorMessage.hidden = true;
    }

    /** 열 때마다 비밀번호와 동의 상태를 초기화합니다. */
    function openDialog() {
        if (busy || completed) return;
        previousFocus = document.activeElement;
        form.reset();
        const member = getCurrentUser();
        kakaoMode = member?.login_provider === 'kakao' || String(member?.email || '').endsWith('@kakao.tgather.local');
        password.closest('.withdraw-password-field').style.display = kakaoMode ? 'none' : '';
        password.closest('.withdraw-password-field').hidden = kakaoMode;
        form.querySelector('label[for=withdrawPassword]').textContent = kakaoMode ? '카카오 계정으로 본인 확인 후 탈퇴합니다.' : '본인 확인을 위한 비밀번호';
        password.required = !kakaoMode;
        submit.textContent = kakaoMode ? '카카오 인증 후 계정 삭제' : '계정 영구 삭제';
        password.type = 'password';
        if (passwordToggle) {
            passwordToggle.textContent = '보기';
            passwordToggle.setAttribute('aria-pressed', 'false');
        }
        clearError();
        overlay.hidden = false;
        overlay.classList.add('is-open');
        panel.setAttribute('aria-busy', 'false');
        updateSubmitState();
        requestAnimationFrame(() => (kakaoMode ? acknowledge : password).focus({ preventScroll: true }));
    }

    /** 처리 중이 아닐 때만 취소를 허용합니다. */
    function closeDialog() {
        if (busy || completed) return;
        overlay.classList.remove('is-open');
        overlay.hidden = true;
        password.value = '';
        clearError();
        previousFocus?.focus?.({ preventScroll: true });
    }

    /** 중복 요청 및 처리 도중 닫기를 차단합니다. */
    function setBusy(value) {
        busy = value;
        panel.setAttribute('aria-busy', String(value));
        password.disabled = value;
        acknowledge.disabled = value;
        closeButtons?.forEach((button) => { button.disabled = value; });
        if (passwordToggle) passwordToggle.disabled = value;
        submit.textContent = value ? '탈퇴 처리 중…' : kakaoMode ? '카카오 인증 후 계정 삭제' : '계정 영구 삭제';
        updateSubmitState();
    }

    /** 탈퇴 성공 후 브라우저에 남은 로그인 정보만 정리합니다. */
    function clearLoginStorage() {
        const keys = [
            'user', 'tgather_user', 'loggedInUser',
            'currentUser', 'loginUser', 'userInfo', 'tgather_dev',
            'tgather_kakao_signup', 'tgather_write_draft', 'tgather_posts_adult', 'tgather_posts_minor'
        ];
        for (const storage of [sessionStorage, localStorage]) {
            for (const key of keys) {
                try { storage.removeItem(key); } catch (error) {
                    console.warn('로그인 상태 정리 실패:', key, error);
                }
            }
        }
    }

    /** DB 오류 원인에 맞는 사용자 친화적인 문구로 변환합니다. */
    function formatError(error) {
        if (error?.code === '23503') {
            return '연결된 데이터 정리에 실패했습니다. 변경된 내용은 저장되지 않았습니다. 관리자에게 문의해 주세요.';
        }
        if (error?.code === 'PGRST202' || error?.code === '42883') {
            return '회원탈퇴 서버 설정을 확인할 수 없습니다. 관리자에게 문의해 주세요.';
        }
        return '일시적으로 탈퇴 처리를 완료하지 못했습니다. 네트워크 상태를 확인한 후 다시 시도해 주세요.';
    }

    /** 사용자가 직접 확인 버튼을 눌렀을 때만 데이터 삭제를 요청합니다. */
    async function submitWithdrawal(event) {
        event.preventDefault();
        if (busy || completed) return;
        clearError();

        const user = getCurrentUser();
        if (!user?.user_id || !user?.login_id) {
            showError('로그인 정보를 확인할 수 없습니다. 다시 로그인해 주세요.');
            return;
        }
        if ((!kakaoMode && !password.value) || !acknowledge.checked) {
            showError('비밀번호를 입력하고 안내사항에 동의해 주세요.');
            updateSubmitState();
            return;
        }

        // 비밀번호는 세션 스토리지에 저장하거나 화면에 출력하지 않습니다.
        const enteredPassword = password.value;
        setBusy(true);
        try {
            if (kakaoMode) {
                const state = Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2, '0')).join('');
                const redirectUri = new URL('login.html', location.href).href;
                const response = await window.callApiProxy({ action: 'kakao-auth-url', redirectUri, state, reauthenticate: true });
                if (!response?.authUrl) throw new Error('카카오 인증 URL 오류');
                sessionStorage.setItem('tgather_kakao_withdraw', JSON.stringify({ state, userId: String(user.user_id) }));
                location.assign(response.authUrl);
                return;
            }
            const { data, error } = await db.rpc('withdraw_my_account_v2', {
                p_user_id: String(user.user_id),
                p_login_id: user.login_id,
                p_password: enteredPassword
            });
            if (error) throw error;
            if (data !== true) {
                showError('비밀번호가 일치하지 않습니다. 다시 확인해 주세요.');
                return;
            }

            // 서버에서 실제 삭제된 뒤에만 완료 상태로 전환합니다.
            clearLoginStorage();
            completed = true;
            password.value = '';
            form.hidden = true;
            doneView.hidden = false;
            panel.classList.add('is-complete');
            doneButton.focus({ preventScroll: true });
        } catch (error) {
            console.error('회원탈퇴 실패:', error);
            showError(formatError(error));
        } finally {
            if (!completed) setBusy(false);
        }
    }

    /** 키보드 사용자를 위한 Escape 및 모달 내부 탭 이동 처리. */
    function handleDialogKeydown(event) {
        if (overlay.hidden) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            closeDialog();
            return;
        }
        if (event.key !== 'Tab') return;
        const focusable = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled)')]
            .filter((element) => !element.closest('[hidden]'));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    trigger.addEventListener('click', openDialog);
    form.addEventListener('submit', submitWithdrawal);
    password.addEventListener('input', () => { clearError(); updateSubmitState(); });
    acknowledge.addEventListener('change', updateSubmitState);
    closeButtons?.forEach((button) => button.addEventListener('click', closeDialog));
    overlay.addEventListener('keydown', handleDialogKeydown);

    passwordToggle?.addEventListener('click', () => {
        const showPassword = password.type === 'password';
        password.type = showPassword ? 'text' : 'password';
        passwordToggle.textContent = showPassword ? '숨기기' : '보기';
        passwordToggle.setAttribute('aria-pressed', String(showPassword));
        password.focus({ preventScroll: true });
    });

    doneButton.addEventListener('click', () => location.replace('login.html'));
}
