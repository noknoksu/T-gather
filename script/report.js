/* 신고 기능 UI 시연용: 서버 및 DB 저장 없이 완료 화면만 표시합니다. */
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
  // DB 조회 없이 신고 대상 안내 문구를 표시합니다.
  $('reportTargetName').textContent = params.get('author') || (fromChat ? '상대방' : '게시글 작성자');
  $('reportForm')?.addEventListener('submit', handleSubmit);
}

function handleSubmit(event) {
  event.preventDefault();
  if (sending) return;
  const selected = document.querySelector('input[name="reason"]:checked');
  if (!selected) {
    showToast('신고 사유를 선택해 주세요.');
    return;
  }
  if ($('reportDescription').value.trim().length > 1000) {
    showToast('상세 내용은 1,000자 이내로 작성해 주세요.');
    return;
  }
  sending = true;
  $('reportSubmitBtn').disabled = true;
  $('reportSuccessOverlay').hidden = false;
  // 화면 연출만 수행하며 서버/DB에 어떠한 신고 정보도 전송하지 않습니다.
  window.setTimeout(() => location.replace('home.html'), 1700);
}

document.addEventListener('DOMContentLoaded', initReport);
