/* ==========================================
    WRITE JS (write.html 게시글 작성 화면 관리)
    - Supabase(post_mst 테이블) 직접 연동 버전
========================================== */

function savePostLocal(post) {
    try {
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
        } catch (e) {}

        const POSTS_KEY = userAge >= 20 ? 'tgather_posts_adult' : 'tgather_posts_minor';
        const posts = JSON.parse(sessionStorage.getItem(POSTS_KEY) || '[]');
        
        let userId = '';
        try {
            if (typeof getUser === 'function') {
                const user = getUser();
                userId = user ? user.user_id : '';
            }
        } catch (err) {}

        posts.push(Object.assign({ id: Date.now(), created: Date.now(), author: userId }, post));
        sessionStorage.setItem(POSTS_KEY, JSON.stringify(posts));
    } catch (e) {}
}

(function () {
    const DRAFT_KEY = 'tgather_write_draft';

    const form = document.getElementById('writeForm');
    const chips = document.querySelectorAll('.write-chip');
    const taxiFields = document.getElementById('writeTaxiFields');
    const infoFields = document.getElementById('writeInfoFields');
    const titleInput = document.getElementById('writeTitle');
    const writeFromInput = document.getElementById('writeFrom');
    const writeToInput = document.getElementById('writeTo');
    const capacitySelect = document.getElementById('writeCapacity');
    const timeSelect = document.getElementById('writeTime');
    const timeUndecided = document.getElementById('writeTimeUndecided');
    const contentTaxiInput = document.getElementById('writeContentTaxi');
    const contentInfoInput = document.getElementById('writeContentInfo');
    const photoBtn = document.getElementById('writePhotoBtn');
    const photoInput = document.getElementById('writePhotoInput');

    let category = 'taxi';
    let startPoint = null; // { name, lat, lng }
    let endPoint = null;   // { name, lat, lng }

    if (timeSelect) {
        for (let h = 0; h < 24; h++) {
            ['00', '30'].forEach((m) => {
                const v = String(h).padStart(2, '0') + ':' + m;
                const opt = document.createElement('option');
                opt.value = v;
                opt.textContent = v;
                if (v === '14:30') opt.selected = true;
                timeSelect.appendChild(opt);
            });
        }
    }

    function setCategory(next) {
        category = next;
        chips.forEach((c) => c.classList.toggle('is-active', c.dataset.category === next));
        if (taxiFields) taxiFields.hidden = next !== 'taxi';
        if (infoFields) infoFields.hidden = next !== 'info';
    }

    // 작성 중인 내용 임시 저장 (지도 이동 후 복귀 시 이어서 작성 가능하도록 유지)
    function saveDraft() {
        try {
            const draft = {
                category,
                title: titleInput ? titleInput.value : '',
                from: writeFromInput ? writeFromInput.value : '',
                to: writeToInput ? writeToInput.value : '',
                startPoint,
                endPoint,
                capacity: capacitySelect ? capacitySelect.value : '2',
                time: timeSelect ? timeSelect.value : '14:30',
                timeUndecided: timeUndecided ? timeUndecided.checked : false,
                contentTaxi: contentTaxiInput ? contentTaxiInput.value : '',
                contentInfo: contentInfoInput ? contentInfoInput.value : ''
            };
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        } catch (e) {}
    }

    // 저장된 임시 작성 데이터 복원
    function restoreDraft() {
        try {
            const raw = sessionStorage.getItem(DRAFT_KEY);
            if (!raw) return;
            const draft = JSON.parse(raw);
            if (!draft || typeof draft !== 'object') return;

            if (draft.category) setCategory(draft.category);
            if (titleInput && typeof draft.title === 'string') titleInput.value = draft.title;
            if (writeFromInput && typeof draft.from === 'string') writeFromInput.value = draft.from;
            if (writeToInput && typeof draft.to === 'string') writeToInput.value = draft.to;
            if (draft.startPoint) startPoint = draft.startPoint;
            if (draft.endPoint) endPoint = draft.endPoint;
            if (capacitySelect && draft.capacity) capacitySelect.value = draft.capacity;
            if (timeSelect && draft.time) timeSelect.value = draft.time;
            if (timeUndecided && typeof draft.timeUndecided === 'boolean') {
                timeUndecided.checked = draft.timeUndecided;
                if (timeSelect) timeSelect.disabled = draft.timeUndecided;
            }
            if (contentTaxiInput && typeof draft.contentTaxi === 'string') contentTaxiInput.value = draft.contentTaxi;
            if (contentInfoInput && typeof draft.contentInfo === 'string') contentInfoInput.value = draft.contentInfo;
        } catch (e) {}
    }

    function clearDraft() {
        try {
            sessionStorage.removeItem(DRAFT_KEY);
        } catch (e) {}
    }

    // 1) 기존 임시저장 내용 먼저 복원
    restoreDraft();

    // 2) 지도 화면(map.html)에서 전달된 출발지/목적지 파라미터가 있으면 우선 반영
    const urlParams = new URLSearchParams(location.search);
    const fromParam = urlParams.get('from');
    const toParam = urlParams.get('to');
    if (writeFromInput && fromParam !== null && fromParam !== '') {
        writeFromInput.value = fromParam;
        if (!startPoint || startPoint.name !== fromParam) startPoint = null;
    }
    if (writeToInput && toParam !== null && toParam !== '') {
        writeToInput.value = toParam;
        if (!endPoint || endPoint.name !== toParam) endPoint = null;
    }
    if (fromParam !== null || toParam !== null) {
        saveDraft();
    }

    chips.forEach((chip) => chip.addEventListener('click', () => {
        setCategory(chip.dataset.category);
        saveDraft();
    }));

    if (timeUndecided && timeSelect) {
        timeUndecided.addEventListener('change', () => {
            timeSelect.disabled = timeUndecided.checked;
            saveDraft();
        });
    }

    // 입력값 변경 시마다 임시 저장 갱신
    [titleInput, writeFromInput, writeToInput, capacitySelect, timeSelect, contentTaxiInput, contentInfoInput].forEach((el) => {
        if (!el) return;
        el.addEventListener('input', () => {
            if (el === writeFromInput && startPoint && writeFromInput.value.trim() !== startPoint.name) {
                startPoint = null;
            }
            if (el === writeToInput && endPoint && writeToInput.value.trim() !== endPoint.name) {
                endPoint = null;
            }
            saveDraft();
        });
        el.addEventListener('change', saveDraft);
    });

    // "지도에서 선택" 버튼 클릭 시 작성 중인 내용을 저장하고 map.html로 이동
    document.querySelectorAll('.write-map-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            saveDraft();
            const params = new URLSearchParams();
            const fromVal = writeFromInput ? writeFromInput.value.trim() : '';
            const toVal = writeToInput ? writeToInput.value.trim() : '';
            if (fromVal) params.set('from', fromVal);
            if (toVal) params.set('to', toVal);
            if (btn.dataset.map) params.set('target', btn.dataset.map);
            const query = params.toString();
            location.href = query ? `map.html?${query}` : 'map.html';
        });
    });

    // 카카오맵 Places 키워드 검색 연동 (map.html과 동일한 방식)
    let placesService = null;
    let kakaoReadyCallbacks = [];
    let userCoords = { lat: 35.7898, lng: 129.3320 }; // GPS 미허용 시 기본값(경주)

    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            },
            () => {},
            { timeout: 5000, maximumAge: 60000 }
        );
    }

    async function initKakaoPlaces() {
        try {
            let kakaoJsKey = (typeof CONFIG !== 'undefined' && CONFIG.KAKAO_API_KEY) || '';
            if (!kakaoJsKey && typeof window.getPublicConfig === 'function') {
                const pub = await window.getPublicConfig();
                kakaoJsKey = pub.kakaoJsKey || '';
            }
            if (!kakaoJsKey) return;

            const kakaoScript = document.createElement('script');
            kakaoScript.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(kakaoJsKey)}&libraries=services&autoload=false`;
            kakaoScript.onload = () => {
                kakao.maps.load(() => {
                    placesService = new kakao.maps.services.Places();
                    kakaoReadyCallbacks.forEach((cb) => cb(placesService));
                    kakaoReadyCallbacks = [];
                });
            };
            document.head.appendChild(kakaoScript);
        } catch (err) {
            console.error('카카오 지도 SDK 키 로드 실패:', err);
        }
    }

    function withPlaces(callback) {
        if (placesService) {
            callback(placesService);
        } else {
            kakaoReadyCallbacks.push(callback);
        }
    }

    function bindPlaceSearch(type, inputEl, btnId, listId) {
        const searchBtn = document.getElementById(btnId);
        const listEl = document.getElementById(listId);
        if (!inputEl || !listEl) return;

        function search() {
            const keyword = inputEl.value.trim();
            if (!keyword) return;
            withPlaces((ps) => {
                const defaultCenter = new kakao.maps.LatLng(userCoords.lat, userCoords.lng);
                ps.keywordSearch(keyword, (data, status) => {
                    listEl.innerHTML = '';
                    if (status !== kakao.maps.services.Status.OK) {
                        listEl.innerHTML = '<li class="none">검색 결과가 없습니다</li>';
                        listEl.style.display = 'block';
                        return;
                    }
                    data.slice(0, 5).forEach((p) => {
                        const li = document.createElement('li');
                        const nameEl = document.createElement('b');
                        nameEl.textContent = p.place_name;
                        const addrEl = document.createElement('span');
                        addrEl.textContent = p.road_address_name || p.address_name;
                        li.append(nameEl, addrEl);
                        li.addEventListener('click', () => {
                            inputEl.value = p.place_name;
                            const point = { name: p.place_name, lat: Number(p.y), lng: Number(p.x) };
                            if (type === 'start') {
                                startPoint = point;
                            } else {
                                endPoint = point;
                            }
                            listEl.style.display = 'none';
                            saveDraft();
                        });
                        listEl.appendChild(li);
                    });
                    listEl.style.display = 'block';
                }, { location: defaultCenter, size: 5 });
            });
        }

        if (searchBtn) {
            searchBtn.addEventListener('click', search);
        }
        inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                search();
            }
        });
    }

    initKakaoPlaces();
    bindPlaceSearch('start', writeFromInput, 'writeFromSearchBtn', 'writeFromResults');
    bindPlaceSearch('end', writeToInput, 'writeToSearchBtn', 'writeToResults');

    if (photoBtn && photoInput) {
        photoBtn.addEventListener('click', () => photoInput.click());
        photoInput.addEventListener('change', () => {
            const file = photoInput.files[0];
            const old = photoBtn.querySelector('img');
            if (old) old.remove();
            if (!file) return;

            const img = document.createElement('img');
            img.alt = '선택한 사진';
            img.src = URL.createObjectURL(file);
            photoBtn.appendChild(img);
        });
    }

    const backBtn = document.getElementById('writeBackBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            clearDraft();
            location.href = 'home.html';
        });
    }

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const title = document.getElementById('writeTitle').value.trim();
            if (!title) return showToast('제목을 입력해 주세요.');

            let post;
            let serverPayload;

            let currentUser = null;
            try {
                if (typeof getUser === 'function') {
                    currentUser = getUser();
                }
            } catch (err) {}

            const authorId = currentUser ? (currentUser.user_id || currentUser.id) : null;
            if (authorId === null || authorId === undefined || authorId === '') return showToast('회원 정보를 확인할 수 없습니다. 다시 로그인해 주세요.');
            // 세션의 age가 아니라 DB에 저장된 생년월일로 매번 연령대를 판정합니다.
            let birthDate = null;
            try {
                const { data: member, error: memberError } = await window.db
                    .from('user_mst').select('birth_date').eq('user_id', authorId).maybeSingle();
                if (memberError) throw memberError;
                birthDate = member?.birth_date || null;
            } catch (memberError) {
                console.error('회원 생년월일 조회 실패:', memberError);
                return showToast('회원 생년월일을 확인할 수 없습니다.');
            }
            const birthMatch = String(birthDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (!birthMatch) return showToast('회원 생년월일 정보가 올바르지 않습니다.');
            const by = Number(birthMatch[1]), bm = Number(birthMatch[2]), bd = Number(birthMatch[3]);
            const birth = new Date(by, bm - 1, bd);
            if (birth.getFullYear() !== by || birth.getMonth() !== bm - 1 || birth.getDate() !== bd) return showToast('회원 생년월일 정보가 올바르지 않습니다.');
            const today = new Date();
            let memberAge = today.getFullYear() - by;
            if (today.getMonth() < bm - 1 || (today.getMonth() === bm - 1 && today.getDate() < bd)) memberAge--;
            if (memberAge < 0) return showToast('회원 생년월일 정보가 올바르지 않습니다.');
            const audienceGroup = memberAge >= 20 ? 'adult' : 'minor';

            if (category === 'taxi') {
                const from = document.getElementById('writeFrom').value.trim();
                const to = document.getElementById('writeTo').value.trim();
                if (!from) return showToast('출발지를 입력해 주세요.');
                if (!to) return showToast('도착지를 입력해 주세요.');

                const timeVal = timeUndecided.checked ? null : timeSelect.value;
                let departAtTimestamp = null;
                if (timeVal) {
                    const today = new Date().toISOString().split('T')[0];
                    departAtTimestamp = `${today}T${timeVal}:00`;
                }

                post = {
                    category: 'taxi',
                    title,
                    departure: from,
                    destination: to,
                    capacity: Number(document.getElementById('writeCapacity').value),
                    depart_time: timeUndecided.checked ? '시간 미정' : timeVal,
                    content: document.getElementById('writeContentTaxi').value.trim(),
                    created: Date.now()
                };

                // Supabase post_mst 테이블 컬럼 구조 매핑
                serverPayload = {
                    author_id: Number(authorId),
                    audience_group: audienceGroup,
                    category: 'taxi',
                    title: post.title,
                    content: post.content,
                    origin_name: post.departure,
                    dest_name: post.destination,
                    depart_at: departAtTimestamp,
                    max_members: post.capacity,
                    status: 'OPEN'
                };
            } else {
                const content = document.getElementById('writeContentInfo').value.trim();
                if (!content) return showToast('내용을 입력해 주세요.');

                post = { 
                    category: 'info', 
                    title, 
                    content, 
                    has_photo: photoInput && photoInput.files.length > 0,
                    created: Date.now()
                };

                serverPayload = {
                    author_id: Number(authorId),
                    audience_group: audienceGroup,
                    category: 'info',
                    title: post.title,
                    content: content,
                    status: 'OPEN'
                };
            }

            // ★ 중요: window.db 존재 여부 검증
            if (!window.db) {
                return showToast('데이터베이스 연결을 확인할 수 없습니다.');
            }

            try {
                // ★ 실제 Supabase 테이블명인 post_mst로 정확히 요청
                const { data, error } = await window.db
                    .from('post_mst')
                    .insert([serverPayload]);

                if (error) {
                    console.error('Supabase 에러:', error);
                    throw error;
                }

                // 로컬 백업은 통계의 원본으로 사용하지 않으며, 기존 화면 호환용으로만 유지
                savePostLocal(post);
                clearDraft();

                showToast('글이 등록되었어요.');
                setTimeout(() => { location.href = 'home.html'; }, 800);

            } catch (err) {
                console.error('서버 통신 오류:', err);
                showToast(err?.message?.includes('audience_group') ? 'Supabase 설정 SQL을 먼저 실행해 주세요.' : '서버 통신 중 오류가 발생했습니다.');
            }
        });
    }
})();