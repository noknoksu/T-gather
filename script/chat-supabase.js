import { db } from '../Connect_DB.js';

const $ = (id) => document.getElementById(id);
const POLL_MS = 2500;

const user = getUser();                                   // common.js의 getUser()
const roomId = Number(new URLSearchParams(location.search).get('id'));

let lastMessageId = 0;
let sending = false;
let otherAvatar = '??';

function formatTime(ts) {
  const iso = /(Z|[+-]\d\d:?\d\d)$/.test(ts) ? ts : ts + 'Z';
  return new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function makeRow(m) {
  const mine = Number(m.out_sender_id) === Number(user.user_id);

  const row = document.createElement('div');
  row.className = 'chat-row ' + (mine ? 'my' : 'opponent');

  if (!mine) {
    const av = document.createElement('div');
    av.className = 'chat-small-avatar';
    av.textContent = otherAvatar;
    row.appendChild(av);
  }

  const content = document.createElement('div');
  content.className = 'chat-content';

  const bubble = document.createElement('div');
  bubble.className = 'chat-bubble';
  bubble.textContent = m.out_content;

  const time = document.createElement('span');
  time.className = 'chat-bubble-time';
  time.textContent = formatTime(m.out_sent_at);

  content.append(bubble, time);
  row.appendChild(content);
  return row;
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

  $('chatRoomAvatar').textContent = otherAvatar;
  $('chatRoomName').textContent = `${nick}/${r.out_other_age_group}대/${gender}`;
  $('chatRoomTime').textContent = formatTime(r.out_last_active);
  $('chatRoomPost').textContent = r.out_post_title;
  const desc = $('chatRoomDesc');
  desc.textContent = r.out_post_content || '';
  desc.hidden = !r.out_post_content;
  return true;
}

async function pollMessages() {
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

  if (first || nearBottom) box.scrollTop = box.scrollHeight;

  // 새 메시지를 화면에 그렸으니 읽음 처리
  await db.rpc('mark_chat_read', { p_user_id: user.user_id, p_room_id: roomId });
}

async function sendMessage() {
  if (sending) return;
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
  await pollMessages();
  setInterval(pollMessages, POLL_MS);

  $('chatSendBtn').addEventListener('click', sendMessage);
  $('chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendMessage(); }
  });
  $('chatBackBtn').addEventListener('click', () => (location.href = 'chat-list.html'));
}

init();