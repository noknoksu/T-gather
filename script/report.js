import { db } from '../Connect_DB.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const postId = params.get('post_id');
const roomId = params.get('room_id');
const fromChat = roomId !== null && /^[1-9]\d*$/.test(roomId);
let sending = false;

function goBack() {
  if (fromChat) {
    location.href = `chat.html?id=${encodeURIComponent(roomId)}`;
    return;
  }
  location.href = postId ? `detail.html?id=${encodeURIComponent(postId)}` : 'home.html';
}

function initReport() {
  $('reportBackBtn')?.addEventListener('click', goBack);
  if (fromChat) $('reportBackBtn')?.setAttribute('aria-label', '채팅방으로 돌아가기');
  $('reportDescription')?.addEventListener('input', (event) => {
    $('reportCharCount').textContent = String(event.target.value.length);
  });
  $('reportTargetName').textContent = params.get('author') || (fromChat ? '상대방' : '게시글 작성자');
  $('reportForm')?.addEventListener('submit', handleSubmit);
}

async function handleSubmit(event) {
  event.preventDefault();
  if (sending) return;

  const me = typeof getUser === 'function' ? getUser() : null;
  const myId = me ? Number(me.user_id ?? me.id) : null;
  if (!myId) { location.replace('login.html'); return; }

  const selected = document.querySelector('input[name="reason"]:checked');
  if (!selected) { showToast('신고 사유를 선택해 주세요.'); return; }

  const description = $('reportDescription').value.trim();
  if (description.length > 1000) { showToast('상세 내용은 1,000자 이내로 작성해 주세요.'); return; }

  const hasRoom = fromChat;
  const hasPost = postId !== null && /^[1-9]\d*$/.test(postId);
  if (!hasRoom && !hasPost) { showToast('신고 대상을 확인할 수 없어요.'); return; }

  sending = true;
  $('reportSubmitBtn').disabled = true;

  const { error } = await db.rpc('submit_report', {
    p_user_id: myId,
    p_post_id: hasPost ? Number(postId) : null,
    p_room_id: hasRoom ? Number(roomId) : null,
    p_reason_code: selected.value,
    p_description: description
  });

  if (error) {
    console.error('신고 접수 실패:', error);
    showToast(error.message || '신고를 접수하지 못했어요.');
    sending = false;
    $('reportSubmitBtn').disabled = false;
    return;
  }

  $('reportSuccessOverlay').hidden = false;
  window.setTimeout(() => location.replace('home.html'), 1700);
}

document.addEventListener('DOMContentLoaded', initReport);