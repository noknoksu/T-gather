/* ==========================================
    MYPAGE JS (마이페이지 화면 관리)
    - 로그인한 사용자 정보 기반 프로필 및 활동 통계 초기 렌더링
    - Supabase RPC(get_my_profile)를 통한 최신 회원정보 동기화
    - 사용자 나이에 따른 성인용/미성년자용 게시글 개수 분기 처리
    - 메뉴 버튼 및 로그아웃 이벤트 바인딩
========================================== */

import { db } from '../Connect_DB.js';
import { WithdrawDialog } from './withdraw.js';

(function () {
    // DOM 엘리먼트 조회를 위한 단축 함수
    const $ = (id) => document.getElementById(id);

    // ---------- 사용자 정보 및 나이에 따른 게시글 키 설정 ----------
    const user = getUser(); // common.js의 getUser() 함수 활용
    
    let userAge = 0;
    if (user && typeof user.age !== 'undefined') {
        userAge = Number(user.age);
    } else {
        // user 객체에 age가 없을 경우 안전하게 세션/로컬 스토리지에서 다중 탐색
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

    // ★ 핵심: 나이에 따라 성인용(20세 이상) 또는 미성년자용 게시글 저장소 키 분기
    const POSTS_KEY = userAge >= 20 ? 'tgather_posts_adult' : 'tgather_posts_minor';

    // ---------- 프로필 그리기 ----------

    /**
     * 사용자의 나이와 성별을 조합하여 텍스트로 반환하는 함수 (예: 20대/남)
     * @param {Object} user - 사용자 정보 객체
     * @returns {string} 포맷팅된 연령/성별 문자열
     */
    function ageGenderText(user) {
        const parts = [];
        const age = Number(user.age);
        if (Number.isFinite(age) && age > 0) parts.push(Math.floor(age / 10) * 10 + '대');
        if (user.gender === '남성') parts.push('남');
        else if (user.gender === '여성') parts.push('여');
        return parts.join('/');
    }

    /**
     * 마이페이지 상단 프로필 영역에 사용자 정보를 렌더링하는 함수
     * @param {Object} user - 사용자 정보 객체
     */
    function renderProfile(user) {
        if (!user) return;

        // 닉네임이 없는 경우 아이디로 대체 표시 (textContent를 사용하여 XSS 방지)
        $('profileName').textContent = user.nickname || user.user_id || '';
        $('profileSub').textContent = ageGenderText(user);

        // 본인인증 여부 배지 설정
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

    /**
     * 사용자가 작성한 게시글 개수를 계산하는 함수
     * @param {string} userId - 사용자 ID
     * @returns {number} 작성한 글 개수
     */
    function countMyPosts(userId) {
        try {
            // 세션 및 로컬 스토리지에서 나이대에 맞는 게시글 목록 조회
            const posts = JSON.parse(sessionStorage.getItem(POSTS_KEY) || localStorage.getItem(POSTS_KEY) || '[]');
            // 작성자 정보가 일치하거나 임시로 작성된 내 글 필터링
            return posts.filter((p) => !userId || p.author === userId || p.author === '').length;
        } catch (e) { return 0; }
    }

    /**
     * 마이페이지 내 활동 통계 수치 렌더링 함수
     * @param {Object} user - 사용자 정보 객체
     */
    function renderCounts(user) {
        $('countPosts').textContent = '…';

        // 진행 중인 채팅방 수 표시 (참여 중인 채팅방 카운트)
        const n = user && user.room_count ? Number(user.room_count) : 0;
        $('countRides').textContent = n ? '진행 중 ' + n : '';

        // 좋아요한 글 개수 초기화 (추후 기능 확장용)
        $('countLiked').textContent = '0';
    }

    // ---------- 서버(DB)에서 최신 정보 동기화 ----------

    /**
     * Supabase RPC('get_my_profile')를 호출하여 서버로부터 최신 회원 정보를 불러오는 함수
     * @param {Object} user - 현재 사용자 객체
     */
    async function loadFromServer(user) {
        if (!user || !user.user_id) return;

        const { data, error } = await db.rpc('get_my_profile', { p_user_id: user.user_id });

        if (error) { 
            console.warn('내 정보 조회 실패:', error); 
            return; 
        }

        if (!data || data.length === 0) {
            showToast('회원 정보를 찾을 수 없어요. 다시 로그인해 주세요.');
            setTimeout(logout, 1200);
            return;
        }

        const r = data[0];
        // 회원 연령은 user_mst.birth_date를 기준으로 만 나이 계산합니다.
        let birthDate = user.birth_date || null;
        try {
            const { data: member, error: memberError } = await db.from('user_mst')
                .select('birth_date').eq('user_id', user.user_id).maybeSingle();
            if (memberError) throw memberError;
            birthDate = member?.birth_date || birthDate;
        } catch (birthError) {
            console.warn('생년월일 조회 실패:', birthError);
        }
        let calculatedAge = Number(r.out_age);
        const birthMatch = String(birthDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (birthMatch) {
            const by = Number(birthMatch[1]), bm = Number(birthMatch[2]), bd = Number(birthMatch[3]);
            const today = new Date();
            calculatedAge = today.getFullYear() - by;
            if (today.getMonth() < bm - 1 || (today.getMonth() === bm - 1 && today.getDate() < bd)) calculatedAge--;
        }
        // 서버에서 받아온 최신 데이터와 기존 세션 데이터 병합
        const fresh = Object.assign({}, user, {
            login_id: r.out_login_id,
            real_name: r.out_real_name,
            nickname: r.out_nickname,
            gender: r.out_gender === 'M' ? '남성' : '여성',
            age: calculatedAge,
            birth_date: birthDate,
            audience_group: calculatedAge >= 20 ? 'adult' : 'minor',
            is_verified: r.out_is_verified,
            room_count: Number(r.out_room_count)
        });

        // 세션 스토리지 갱신 및 화면 재렌더링
        saveUser(fresh);
        renderProfile(fresh);
        renderCounts(fresh);
        loadPostCount(fresh);
    }


    async function loadPostCount(user) {
        const countEl = $('countPosts');
        if (!countEl || !user || !user.user_id) { if (countEl) countEl.textContent = '0'; return; }
        try {
            const { count, error } = await db.from('post_mst')
                .select('post_id', { count: 'exact', head: true })
                .eq('author_id', user.user_id);
            if (error) throw error;
            countEl.textContent = String(count ?? 0);
        } catch (error) {
            console.warn('작성한 글 개수 조회 실패:', error);
            countEl.textContent = '0';
        }
    }

    // ---------- 버튼 및 이벤트 연결 ----------

    function go(href) { location.href = href; }

    // 마이페이지 메뉴 행 클릭 이벤트 바인딩
    $('rowMyPosts').addEventListener('click', () => go('home.html?tab=mine'));
    $('rowMyRides').addEventListener('click', () => go('chat-list.html'));
    $('rowLiked').addEventListener('click', () => showToast('좋아요한 글은 준비 중이에요.'));
    $('profileEditBtn').addEventListener('click', () => showToast('프로필 수정은 준비 중이에요.'));
    // 회원탈퇴는 withdraw.js에서 앱 내부 경고창·비밀번호 확인·RPC 삭제를 전담합니다.
    new WithdrawDialog(db, getUser);

    // 준비 중인 기능 공통 처리
    document.querySelectorAll('[data-soon]').forEach((btn) => {
        btn.addEventListener('click', () => showToast(btn.dataset.soon + '은(는) 준비 중이에요.'));
    });

    // 로그아웃 버튼 이벤트
    $('logoutBtn').addEventListener('click', () => {
        if (confirm('로그아웃 할까요?')) logout();
    });

    // ---------- 초기 실행 진입점 ----------
    renderProfile(user);
    renderCounts(user);
    loadPostCount(user);
    loadFromServer(user);
})();