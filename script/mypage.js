/* ==========================================
   MYPAGE JS
   - 로그인할 때 저장해 둔 정보로 먼저 그리고,
     서버(DB)에서 최신 회원정보를 가져와 다시 그립니다.
   - 사용자가 입력한 글자는 전부 textContent 로만 넣습니다.
   - 나이에 따라 성인용/미성년자용 게시글 개수 분기 처리
========================================== */

import { db } from '../Connect_DB.js';

(function () {
    const $ = (id) => document.getElementById(id);

    // ---------- 사용자 정보 및 나이에 따른 게시글 키 설정 ----------
    const user = getUser();
    
    let userAge = 0;
    if (user && typeof user.age !== 'undefined') {
        userAge = Number(user.age);
    } else {
        // user 객체에 age가 없을 경우 안전하게 스토리지에서 탐색
        try {
            const possibleKeys = ['user', 'loggedInUser', 'currentUser', 'loginUser', 'userInfo', 'tgather_user'];
            for (const key of possibleKeys) {
                const rawData = localStorage.getItem(key) || sessionStorage.getItem(key);
                if (rawData) {
                    const parsed = JSON.parse(rawData);
                    const userInfo = parsed.user || parsed;
                    if (userInfo && typeof userInfo.age !== 'undefined') {
                        userAge = Number(userInfo.age);
                        break;
                    }
                }
            }
        } catch (e) {}
    }

    // ★ 핵심: 성인이면 성인용 저장소, 미성년자면 미성년자용 저장소 키 선택
    const POSTS_KEY = userAge >= 20 ? 'tgather_posts_adult' : 'tgather_posts_minor';

    // ---------- 프로필 그리기 ----------

    function ageGenderText(user) {
        const parts = [];
        const age = Number(user.age);
        if (Number.isFinite(age) && age > 0) parts.push(Math.floor(age / 10) * 10 + '대');
        if (user.gender === '남성') parts.push('남');
        else if (user.gender === '여성') parts.push('여');
        return parts.join('/');
    }

    function renderProfile(user) {
        if (!user) return;

        // 닉네임이 없는 예전 계정은 아이디로 대신 보여줌
        $('profileName').textContent = user.nickname || user.user_id || '';
        $('profileSub').textContent = ageGenderText(user);

        const badge = $('profileBadge');
        if (user.is_verified === undefined) {
            badge.hidden = true;
        } else {
            badge.hidden = false;
            badge.classList.toggle('is-pending', !user.is_verified);
            badge.textContent = user.is_verified ? '✓ 본인인증 완료' : '본인인증 전';
        }
    }

    // ---------- 내 활동 숫자 ----------

    function countMyPosts(userId) {
        try {
            // 세션 스토리지 또는 로컬 스토리지방식에 맞춰 알맞은 저장소에서 가져옴
            const posts = JSON.parse(sessionStorage.getItem(POSTS_KEY) || localStorage.getItem(POSTS_KEY) || '[]');
            // author 정보가 일치하거나, 임시로 작성된 모든 내 글을 카운트
            return posts.filter((p) => !userId || p.author === userId || p.author === '').length;
        } catch (e) { return 0; }
    }

    function renderCounts(user) {
        $('countPosts').textContent = String(countMyPosts(user ? user.user_id : ''));

        // 채팅방 수 = 진행 중 (chat-data.js)
        const n = user && user.room_count ? Number(user.room_count) : 0;
        $('countRides').textContent = n ? '진행 중 ' + n : '';

        // TODO: 좋아요 기능/서버 API 가 생기면 실제 값으로 교체
        $('countLiked').textContent = '0';
    }

    // ---------- 서버(DB)에서 최신 정보 ----------

    async function loadFromServer(user) {
    if (!user || !user.user_id) return;

    const { data, error } = await db.rpc('get_my_profile', { p_user_id: user.user_id });

    if (error) { console.warn('내 정보 조회 실패:', error); return; }

    if (!data || data.length === 0) {
        showToast('회원 정보를 찾을 수 없어요. 다시 로그인해 주세요.');
        setTimeout(logout, 1200);
        return;
    }

    const r = data[0];
    const fresh = Object.assign({}, user, {
        login_id: r.out_login_id,
        real_name: r.out_real_name,
        nickname: r.out_nickname,
        gender: r.out_gender === 'M' ? '남성' : '여성',
        age: r.out_age,
        is_verified: r.out_is_verified,
        room_count: Number(r.out_room_count)
    });

    saveUser(fresh);
    renderProfile(fresh);
    renderCounts(fresh);
}

    // ---------- 버튼 연결 ----------

    function go(href) { location.href = href; }

    $('rowMyPosts').addEventListener('click', () => go('home.html?tab=mine'));
    $('rowMyRides').addEventListener('click', () => go('chat-list.html'));
    $('rowLiked').addEventListener('click', () => showToast('좋아요한 글은 준비 중이에요.'));
    $('profileEditBtn').addEventListener('click', () => showToast('프로필 수정은 준비 중이에요.'));
    $('withdrawBtn').addEventListener('click', () => showToast('회원탈퇴는 준비 중이에요.'));

    document.querySelectorAll('[data-soon]').forEach((btn) => {
        btn.addEventListener('click', () => showToast(btn.dataset.soon + '은(는) 준비 중이에요.'));
    });

    $('logoutBtn').addEventListener('click', () => {
        if (confirm('로그아웃 할까요?')) logout();
    });

    // ---------- 시작 ----------

    renderProfile(user);
    renderCounts(user);
    loadFromServer(user);
})();