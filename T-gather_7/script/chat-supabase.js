
import { db } from '../Connect_DB.js';
import { parseSettle, makeSettleCard, initSettle } from './settle.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 2500;

const user = getUser();
const roomId = Number(new URLSearchParams(location.search).get('id'));

let lastMessageId = 0;
let otherLastRead = 0;
let sending = false;
let otherAvatar = '??';
let roomClosed = false;
let polling = false;
let otherLeft = false;


// ==========================================
// 입력창 잠금
// ==========================================

function lockInput() {
    const input = $('chatInput');

    input.disabled = true;
    input.placeholder = '상대방이 나간 채팅방이에요.';
    $('chatSendBtn').disabled = true;
}


// ==========================================
// 시간 표시
// ==========================================

function formatTime(ts) {
    const iso = /(Z|[+-]\d\d:?\d\d)$/.test(ts) ? ts : ts + 'Z';

    return new Date(iso).toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
}


const PERSON_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>';


// ==========================================
// 메시지 생성
// ==========================================

function makeRow(m) {

    if ((m.out_content || '').trim() === '[[LEFT]]') {

        otherLeft = true;

        const note = document.createElement('div');
        note.className = 'chat-system-note';
        note.textContent = '상대방이 채팅방을 나갔어요.';

        return note;
    }

    const mine = Number(m.out_sender_id) === Number(user.user_id);

    const row = document.createElement('div');
    row.className = 'chat-row ' + (mine ? 'my' : 'opponent');

    if (!mine) {

        const av = document.createElement('div');
        av.className = 'chat-small-avatar';
        av.innerHTML = PERSON_ICON;

        row.appendChild(av);
    }

    // 상대가 아직 읽지 않은 메시지 표시
    if (mine && Number(m.out_message_id) > otherLastRead) {

        const unread = document.createElement('span');
        unread.className = 'chat-unread';
        unread.dataset.messageId = m.out_message_id;
        unread.textContent = '1';

        row.appendChild(unread);
    }

    const content = document.createElement('div');
    content.className = 'chat-content';

    const time = document.createElement('span');
    time.className = 'chat-bubble-time';

    const settle = parseSettle(m.out_content);

    if (settle) {

        time.textContent = formatTime(m.out_sent_at) + (mine ? ' · 전송됨' : '');

        content.append(makeSettleCard(settle), time);
        content.classList.add('is-settle');

    } else {

        const bubble = document.createElement('div');
        bubble.className = 'chat-bubble';

        const text = document.createElement('span');
        text.className = 'chat-bubble-text';
        text.textContent = m.out_content;

        time.textContent = formatTime(m.out_sent_at);

        bubble.append(text, time);
        content.appendChild(bubble);
    }

    row.appendChild(content);

    return row;
}


// ==========================================
// 읽음 표시
// ==========================================

function applyReadMarks() {

    document.querySelectorAll('.chat-unread').forEach((el) => {

        if (Number(el.dataset.messageId) <= otherLastRead) {
            el.remove();
        }

    });
}


async function refreshReadStatus() {

    const { data, error } = await db.rpc('get_chat_read_status', {
        p_user_id: user.user_id,
        p_room_id: roomId
    });

    if (error) {
        console.error('읽음 상태 조회 실패:', error);
        return;
    }

    otherLastRead = Number(data) || 0;

    applyReadMarks();
}


// ==========================================
// 채팅방 게시글 정보 접기 / 펼치기
// ==========================================

function initChatHeaderCollapse() {

    const toggleBtn = $('chatHeaderToggle');
    const toggleText = $('chatHeaderToggleText');
    const headerExtra = $('chatHeaderExtra');

    // HTML 요소가 없으면 실행하지 않음
    if (!toggleBtn || !toggleText || !headerExtra) {
        console.warn('채팅방 접기 버튼 HTML을 확인해 주세요.');
        return;
    }

    const header = toggleBtn.closest('.chat-user-header');

    if (!header) {
        return;
    }

    // 이벤트 중복 등록 방지
    if (toggleBtn.dataset.collapseReady === 'true') {
        return;
    }

    // 접기 / 펼치기 상태 변경
    function setCollapsed(isCollapsed) {

        // 게시글과 버튼 영역 숨기기
        headerExtra.hidden = isCollapsed;

        // CSS 상태 변경
        header.classList.toggle('is-collapsed', isCollapsed);

        // 접근성 상태 변경
        toggleBtn.setAttribute(
            'aria-expanded',
            String(!isCollapsed)
        );

        // 버튼 설명 변경
        toggleBtn.setAttribute(
            'aria-label',
            isCollapsed ? '게시글 정보 펼치기' : '게시글 정보 접기'
        );

        // 버튼 글자 변경
        toggleText.textContent = isCollapsed
            ? ''
            : '';
    }

    // 최초에는 펼쳐진 상태
    setCollapsed(false);

    // 접기 / 펼치기 버튼 클릭
    toggleBtn.addEventListener('click', () => {

        const currentlyCollapsed = headerExtra.hidden;

        setCollapsed(!currentlyCollapsed);

    });

    // 중복 등록 방지 표시
    toggleBtn.dataset.collapseReady = 'true';
}


// ==========================================
// 채팅방 정보 불러오기
// ==========================================

async function loadHeader() {

    const { data, error } = await db.rpc('get_chat_room', {
        p_user_id: user.user_id,
        p_room_id: roomId
    });

    if (error || !data || data.length === 0) {

        showToast('채팅방을 찾을 수 없거나 참여자가 아닙니다.');

        setTimeout(() => {
            location.href = 'chat-list.html';
        }, 1200);

        return false;
    }

    const r = data[0];

    const nick = r.out_other_nickname || '상대방';
    const gender = r.out_other_gender === 'M' ? '남' : '여';

    otherAvatar = nick.slice(0, 2);

    $('chatRoomAvatar').innerHTML = PERSON_ICON;

    $('chatRoomName').textContent =
        `${nick}/${r.out_other_age_group}대/${gender}`;

    $('chatRoomTime').textContent = formatTime(r.out_last_active);

    $('chatRoomPost').textContent = r.out_post_title;

    const desc = $('chatRoomDesc');

    desc.textContent = r.out_post_content || '';
    desc.hidden = !r.out_post_content;


    // 신고 버튼
    const reportBtn = $('chatReportBtn');

    if (reportBtn) {

        reportBtn.addEventListener('click', () => {

            const query = new URLSearchParams({
                room_id: String(roomId),
                author: nick
            });

            location.href = `report.html?${query.toString()}`;

        });

        reportBtn.hidden = false;
    }


    // 게시글 클릭 시 상세 페이지 이동
    const postBox = document.querySelector('.chat-post-box');

    if (postBox && r.out_post_id) {

        postBox.style.cursor = 'pointer';

        postBox.addEventListener('click', () => {

            location.href = `detail.html?id=${r.out_post_id}`;

        });
    }

    return true;
}


// ==========================================
// 메시지 불러오기
// ==========================================

async function pollMessages() {

    if (roomClosed || polling) return;

    polling = true;

    try {

        const { data: room, error: roomError } = await db.rpc(
            'get_chat_room',
            {
                p_user_id: user.user_id,
                p_room_id: roomId
            }
        );

        if (roomError) return;

        if (!room?.length) {

            roomClosed = true;

            $('chatMessages').replaceChildren();

            lockInput();

            location.replace('chat-list.html');

            return;
        }

        const { data, error } = await db.rpc('get_chat_messages', {
            p_user_id: user.user_id,
            p_room_id: roomId,
            p_after_id: lastMessageId
        });

        if (error) {
            console.error(error);
            return;
        }

        if (!data || data.length === 0) return;

        const box = $('chatMessages');

        const first = lastMessageId === 0;

        const nearBottom =
            box.scrollHeight - box.scrollTop - box.clientHeight < 80;

        data.forEach((m) => {

            box.appendChild(makeRow(m));

            lastMessageId = Math.max(
                lastMessageId,
                Number(m.out_message_id)
            );

        });

        applyReadMarks();

        if (otherLeft) {
            lockInput();
        }

        if (first || nearBottom) {
            box.scrollTop = box.scrollHeight;
        }

        // 메시지 읽음 처리
        await db.rpc('mark_chat_read', {
            p_user_id: user.user_id,
            p_room_id: roomId
        });

    } finally {

        polling = false;

    }
}


// ==========================================
// 메시지 전송
// ==========================================

async function sendMessage() {

    if (sending || otherLeft || roomClosed) return;

    const input = $('chatInput');

    const text = input.value.trim();

    if (!text) return;

    sending = true;

    $('chatSendBtn').disabled = true;

    const { error } = await db.rpc('send_chat_message', {
        p_user_id: user.user_id,
        p_room_id: roomId,
        p_content: text
    });

    sending = false;

    $('chatSendBtn').disabled = false;

    if (error) {

        showToast(error.message);

        return;
    }

    input.value = '';

    input.focus();

    await pollMessages();
}


// ==========================================
// 채팅방 초기화
// ==========================================

async function init() {

    if (!user) {
        location.replace('login.html');
        return;
    }

    if (!roomId) {
        location.replace('chat-list.html');
        return;
    }

    // 채팅방 정보 불러오기
    if (!(await loadHeader())) return;

    // 게시글 접기 / 펼치기 기능 실행
    initChatHeaderCollapse();

    // 정산하기 팝업
    initSettle({
        user,
        roomId,
        afterSend: pollMessages
    });

    // 읽음 상태 확인
    await refreshReadStatus();

    // 첫 메시지 불러오기
    await pollMessages();

    // 주기적으로 메시지 확인
    setInterval(async () => {

        await pollMessages();

        if (!roomClosed) {
            await refreshReadStatus();
        }

    }, POLL_MS);


    // 메시지 전송 버튼
    $('chatSendBtn').addEventListener('click', sendMessage);

    // Enter 키로 전송
    $('chatInput').addEventListener('keydown', (e) => {

        if (e.key === 'Enter' && !e.isComposing) {

            e.preventDefault();

            sendMessage();
        }

    });


    // 뒤로가기
    $('chatBackBtn')?.addEventListener('click', () => {

        location.href = 'chat-list.html';

    });


    // 로고 클릭 시 홈으로 이동
    const logo = document.querySelector('.chat-topbar .home-logo');

    if (logo) {

        logo.style.cursor = 'pointer';

        logo.setAttribute('role', 'link');

        logo.setAttribute('aria-label', '홈으로 이동');

        logo.addEventListener('click', () => {

            location.href = 'home.html';

        });
    }


    // 채팅방 나가기
    $('chatLeaveBtn')?.addEventListener('click', async () => {

        if (!confirm('채팅방을 나갈까요?\n나가면 이 대화를 다시 볼 수 없어요.')) {
            return;
        }

        const { error } = await db.rpc('leave_chat_room', {
            p_user_id: user.user_id,
            p_room_id: roomId
        });

        if (error) {

            showToast(error.message || '채팅방을 나가지 못했어요.');

            return;
        }

        location.replace('chat-list.html');

    });

}


// ==========================================
// 실행
// ==========================================

init();
