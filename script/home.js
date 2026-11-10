/* ==========================================
    HOME JS  (home.html)
    성인용 / 미성년자용 게시글 저장소 키 분기 처리
========================================== */

(function () {
    // 1. 사용자 나이 데이터 안전하게 가져오기
    let userAge = 0;
    try {
        const possibleKeys = ['user', 'loggedInUser', 'currentUser', 'loginUser', 'userInfo', 'tgather_user'];
        let rawData = null;

        for (const key of possibleKeys) {
            rawData = localStorage.getItem(key) || sessionStorage.getItem(key);
            if (rawData) break;
        }

        if (rawData) {
            const parsed = JSON.parse(rawData);
            const userInfo = parsed.user || parsed;
            if (userInfo && typeof userInfo.age !== 'undefined') {
                userAge = Number(userInfo.age);
            }
        }
    } catch (e) {
        console.error('사용자 정보 파싱 오류:', e);
    }

    const isAdult = userAge >= 20;

    // ★ 핵심: 나이에 따라 읽어올 게시글 저장소 키를 완벽히 분리
    const POSTS_KEY = isAdult ? 'tgather_posts_adult' : 'tgather_posts_minor';

    const list = document.getElementById('postList');
    const tabs = document.querySelectorAll('.home-tab');
    const listTitle = document.getElementById('listTitle');
    const emptyBox = document.getElementById('postEmpty');

    const TITLES = isAdult ? { 
        all: '성인 전용 전체 게시글', 
        taxi: '성인 전용 택시 게시글', 
        info: '성인 전용 정보공유 게시글', 
        mine: '내가 쓴 글' 
    } : { 
        all: '미성년자 전용 전체 게시글', 
        taxi: '미성년자 전용 택시 게시글', 
        info: '미성년자 전용 정보공유 게시글', 
        mine: '내가 쓴 글' 
    };

    const EMPTY = {
        all: '아직 게시글이 없어요.',
        taxi: '택시 게시글이 없어요.',
        info: '정보공유 게시글이 없어요.',
        mine: '아직 작성한 글이 없어요.'
    };

    const HEART = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z"/></svg>';

    // ---------- 게시글 불러오기 ----------
    function loadPosts() {
        try { return JSON.parse(sessionStorage.getItem(POSTS_KEY)) || []; }
        catch (e) { return []; }
    }

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function makeCard(post) {
        const isTaxi = post.category === 'taxi';
        const card = el('article', 'post-card' + (isTaxi ? '' : ' no-badge'));
        card.dataset.category = post.category;
        card.dataset.mine = 'true';

        if (isTaxi) {
            card.appendChild(el('span', 'post-badge is-open', '모집중 1/' + post.capacity));
            card.appendChild(el('div', 'post-time', post.depart_time ? post.depart_time + ' 출발' : '시간 미정'));
        }

        card.appendChild(el('h3', 'post-title', post.title));

        const desc = post.content || (isTaxi ? post.departure + ' → ' + post.destination : '');
        if (desc) card.appendChild(el('p', 'post-desc', desc));

        const foot = el('div', 'post-foot');
        foot.appendChild(el('span', '', (isTaxi ? '택시' : '정보공유') + ' · 나 · 방금 전'));

        const stats = el('span', 'post-stats');
        const stat = el('span', 'post-stat');
        stat.innerHTML = HEART;
        stat.appendChild(document.createTextNode('0'));
        stats.appendChild(stat);
        foot.appendChild(stats);

        card.appendChild(foot);
        return card;
    }

    // 최신 글이 맨 위로 오도록 렌더링
    loadPosts()
        .sort((a, b) => b.created - a.created)
        .reverse()
        .forEach((post) => list.insertBefore(makeCard(post), list.firstChild));

    // ---------- 탭 필터링 ----------
    function applyFilter(filter) {
        let shown = 0;

        list.querySelectorAll('.post-card').forEach((card) => {
            const match = filter === 'all'
                || (filter === 'mine' ? card.dataset.mine === 'true' : card.dataset.category === filter);

            card.style.display = match ? '' : 'none';
            if (match) shown++;
        });

        listTitle.textContent = TITLES[filter];
        emptyBox.textContent = EMPTY[filter];
        emptyBox.hidden = shown > 0;
    }

    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
            applyFilter(tab.dataset.filter);
        });
    });

    let startTab = 'all';
    try {
        const q = new URLSearchParams(location.search).get('tab');
        if (q && TITLES[q]) startTab = q;
    } catch (e) {}

    tabs.forEach((t) => t.classList.toggle('is-active', t.dataset.filter === startTab));
    applyFilter(startTab);
})();