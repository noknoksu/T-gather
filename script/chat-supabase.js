import { db } from '../Connect_DB.js';
import { parseSettle, makeSettleCard, initSettle } from './settle.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 2500;

const user = getUser();                                   // common.js의 getUser()
const roomId = Number(new URLSearchParams(location.search).get('id'));

let lastMessageId = 0;
let otherLastRead = 0;      // 상대가 마지막으로 읽은 메시지 번호
let sending = false;
let otherAvatar = '??';
let roomClosed = false;
let polling = false;
let otherLeft = false;      // 상대방이 나간 방인지

function lockInput() {
  const input = $('chatInput');
  input.disabled = true;
  input.placeholder = '상대방이 나간 채팅방이에요.';
  $('chatSendBtn').disabled = true;
}

function formatTime(ts) {
  const iso = /(Z|[+-]\d\d:?\d\d)$/.test(ts) ? ts : ts + 'Z';
  return new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

const PERSON_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>';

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
    av.innerHTML = PERSON_ICON;          // 고정 아이콘 (사용자 입력 아님)
    row.appendChild(av);
  }

  // 내가 보낸 메시지 중 상대가 아직 안 읽은 것: 말풍선 왼쪽에 "1"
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
    // 정산 요청 카드
    time.textContent = formatTime(m.out_sent_at) + (mine ? ' · 전송됨' : '');
    content.append(makeSettleCard(settle), time);
    content.classList.add('is-settle');
  } else {
    // 말풍선 안에 글 + 시간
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

// 상대가 읽은 메시지의 "1" 제거
function applyReadMarks() {
  document.querySelectorAll('.chat-unread').forEach((el) => {
    if (Number(el.dataset.messageId) <= otherLastRead) el.remove();
  });
}

async function refreshReadStatus() {
  const { data, error } = await db.rpc('get_chat_read_status', {
    p_user_id: user.user_id, p_room_id: roomId
  });
  if (error) { console.error('읽음 상태 조회 실패:', error); return; }
  otherLastRead = Number(data) || 0;
  applyReadMarks();
}

async function loadHeader() {
  const { data, error } = await db.rpc('get_chat_room', {
    p_user_id: user.user_id, p_room_id: roomId
  });
  if (error || !data || data.length === 0) {
    showToast('채팅방을 찾을 수 없거나 참여자가 아닙니다.');
    setTimeout(() => (location.href = 'chat-list.html'), 1200);
    return false;
  }

  const r = data[0];
  const nick = r.out_other_nickname || '상대방';
  const gender = r.out_other_gender === 'M' ? '남' : '여';
  otherAvatar = nick.slice(0, 2);

  $('chatRoomAvatar').innerHTML = PERSON_ICON;
  $('chatRoomName').textContent = `${nick}/${r.out_other_age_group}대/${gender}`;
  $('chatRoomTime').textContent = formatTime(r.out_last_active);
  $('chatRoomPost').textContent = r.out_post_title;
  const desc = $('chatRoomDesc');
  desc.textContent = r.out_post_content || '';
  desc.hidden = !r.out_post_content;

  // 기존 신고 화면을 채팅 상대방 대상으로 재사용합니다.
  const reportBtn = $('chatReportBtn');
  if (reportBtn) {
    reportBtn.addEventListener('click', () => {
      const query = new URLSearchParams({ room_id: String(roomId), author: nick });
      location.href = `report.html?${query.toString()}`;
    });
    reportBtn.hidden = false;
  }

  // 게시글 박스를 누르면 해당 게시글 상세로 이동
  const postBox = document.querySelector('.chat-post-box');
  if (postBox && r.out_post_id) {
    postBox.style.cursor = 'pointer';
    postBox.addEventListener('click', () => {
      location.href = `detail.html?id=${r.out_post_id}`;
    });
  }
  return true;
}

async function pollMessages() {
  if (roomClosed || polling) return;
  polling = true;
  try {
    const { data: room, error: roomError } = await db.rpc('get_chat_room', { p_user_id: user.user_id, p_room_id: roomId });
    if (roomError) return; // 일시적인 통신 장애와 삭제를 구분합니다.
    if (!room?.length) {
      roomClosed = true;
      $('chatMessages').replaceChildren();
      lockInput();
      location.replace('chat-list.html');
      return;
    }
  const { data, error } = await db.rpc('get_chat_messages', {
    p_user_id: user.user_id, p_room_id: roomId, p_after_id: lastMessageId
  });
  if (error) { console.error(error); return; }
  if (!data || data.length === 0) return;

  const box = $('chatMessages');
  const first = lastMessageId === 0;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;

  data.forEach((m) => {
    box.appendChild(makeRow(m));
    lastMessageId = Math.max(lastMessageId, Number(m.out_message_id));
  });
  applyReadMarks();
  if (otherLeft) lockInput();

  if (first || nearBottom) box.scrollTop = box.scrollHeight;

  // 새 메시지를 화면에 그렸으니 읽음 처리
  await db.rpc('mark_chat_read', { p_user_id: user.user_id, p_room_id: roomId });
  } finally { polling = false; }
}

async function sendMessage() {
  if (sending || otherLeft || roomClosed) return;
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text) return;

  sending = true;
  $('chatSendBtn').disabled = true;
  const { error } = await db.rpc('send_chat_message', {
    p_user_id: user.user_id, p_room_id: roomId, p_content: text
  });
  sending = false;
  $('chatSendBtn').disabled = false;

  if (error) { showToast(error.message); return; }

  input.value = '';
  input.focus();
  await pollMessages();
}

async function init() {
  if (!user) { location.replace('login.html'); return; }
  if (!roomId) { location.replace('chat-list.html'); return; }

  if (!(await loadHeader())) return;
  initSettle({ user, roomId, afterSend: pollMessages });   // 정산하기 팝업

  await refreshReadStatus();     // 첫 렌더 전에 상대의 읽음 위치를 먼저 확보
  await pollMessages();
  setInterval(async () => {
    await pollMessages();
    if (!roomClosed) await refreshReadStatus();
  }, POLL_MS);

  $('chatSendBtn').addEventListener('click', sendMessage);
  $('chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendMessage(); }
  });
  $('chatBackBtn')?.addEventListener('click', () => (location.href = 'chat-list.html'));
    // T-Gather 로고를 누르면 홈으로 이동
    const logo = document.querySelector('.chat-topbar .home-logo');
    if (logo) {
      logo.style.cursor = 'pointer';
      logo.setAttribute('role', 'link');
      logo.setAttribute('aria-label', '홈으로 이동');
      logo.addEventListener('click', () => { location.href = 'home.html'; });
    }
    $('chatLeaveBtn')?.addEventListener('click', async () => {
    if (!confirm('채팅방을 나갈까요?\n나가면 이 대화를 다시 볼 수 없어요.')) return;
    const { error } = await db.rpc('leave_chat_room', {
      p_user_id: user.user_id, p_room_id: roomId
    });
    if (error) { showToast(error.message || '채팅방을 나가지 못했어요.'); return; }
    location.replace('chat-list.html');
  });
}

init();