/* ==========================================
   WRITE JS
   글쓰기 화면: 열기 / 닫기 / 카테고리(택1) 전환 / 입력 확인
   (main.js 뒤에 불러오세요)
========================================== */

(function () {
    const screen = document.getElementById('writeScreen');
    if (!screen) return;

    const form = document.getElementById('writeForm');
    const chips = screen.querySelectorAll('.write-chip');
    const taxiFields = document.getElementById('writeTaxiFields');
    const infoFields = document.getElementById('writeInfoFields');
    const timeSelect = document.getElementById('writeTime');
    const timeUndecided = document.getElementById('writeTimeUndecided');
    const photoBtn = document.getElementById('writePhotoBtn');
    const photoInput = document.getElementById('writePhotoInput');

    let category = 'taxi';

    // 출발 시간 선택지: 00:00 ~ 23:30 (30분 간격), 기본값 14:30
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

    // 카테고리 전환 (택시 / 정보공유 중 하나만)
    function setCategory(next) {
        category = next;
        chips.forEach((c) => c.classList.toggle('is-active', c.dataset.category === next));
        taxiFields.hidden = next !== 'taxi';
        infoFields.hidden = next !== 'info';
    }

    chips.forEach((chip) => {
        chip.addEventListener('click', () => setCategory(chip.dataset.category));
    });

    // 시간 미정이면 시간 선택 잠금
    timeUndecided.addEventListener('change', () => {
        timeSelect.disabled = timeUndecided.checked;
    });

    // 지도 선택 (아직 미구현)
    screen.querySelectorAll('.write-map-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            showToast(btn.dataset.map + ' 지도 선택은 준비 중이에요.');
        });
    });

    // 사진 선택 + 미리보기
    photoBtn.addEventListener('click', () => photoInput.click());

    photoInput.addEventListener('change', () => {
        const file = photoInput.files[0];
        const old = photoBtn.querySelector('img');
        if (old) old.remove();
        if (!file) { photoBtn.firstChild.textContent = '+'; return; }

        const img = document.createElement('img');
        img.alt = '선택한 사진';
        img.src = URL.createObjectURL(file);
        photoBtn.appendChild(img);
    });

    // 열기 / 닫기
    function openWrite() {
        form.reset();
        timeSelect.disabled = false;
        timeSelect.value = '14:30';
        const img = photoBtn.querySelector('img');
        if (img) img.remove();
        setCategory('taxi');
        screen.classList.remove('hidden');
        form.scrollTop = 0;
    }

    function closeWrite() {
        screen.classList.add('hidden');
    }

    // 홈의 "+ 글쓰기" 버튼
    document.querySelectorAll('.fab').forEach((btn) => btn.addEventListener('click', openWrite));
    document.getElementById('writeBackBtn').addEventListener('click', closeWrite);

    // 등록하기
    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const title = document.getElementById('writeTitle').value.trim();
        if (!title) return showToast('제목을 입력해 주세요.');

        let post;

        if (category === 'taxi') {
            const from = document.getElementById('writeFrom').value.trim();
            const to = document.getElementById('writeTo').value.trim();
            if (!from) return showToast('출발지를 입력해 주세요.');
            if (!to) return showToast('도착지를 입력해 주세요.');

            post = {
                category: 'taxi',
                title,
                departure: from,
                destination: to,
                capacity: Number(document.getElementById('writeCapacity').value),
                depart_time: timeUndecided.checked ? null : timeSelect.value,
                content: document.getElementById('writeContentTaxi').value.trim()
            };
        } else {
            const content = document.getElementById('writeContentInfo').value.trim();
            if (!content) return showToast('내용을 입력해 주세요.');

            post = {
                category: 'info',
                title,
                content,
                has_photo: photoInput.files.length > 0
            };
        }

        // TODO: 서버에 게시글 저장 API가 생기면 여기서 fetch('/api/posts', ...) 로 보내기
        console.log('글쓰기 등록:', post);
        showToast('글이 등록되었어요.');
        closeWrite();
    });
})();
