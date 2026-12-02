import { db } from '../Connect_DB.js';

const POLL_MS = 5000;

function findChatNavItem() {
  for (const el of document.querySelectorAll('.bottom-nav .nav-item')) {
    const target = el.dataset.href || el.getAttribute('onclick') || '';
    if (target.includes('chat-list.html')) return el;
  }
  return null;
}

function renderBadge(count) {
  const item = findChatNavItem();
  if (!item) return;
  let badge = item.querySelector('.nav-badge');
  if (count <= 0) { if (badge) badge.remove(); return; }
  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'nav-badge';
    item.appendChild(badge);
  }
  badge.textContent = count > 99 ? '99+' : String(count);
}

async function refreshBadge() {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) return;
  const { data: member, error: memberError } = await db.from('user_mst').select('user_id').eq('user_id', user.user_id).maybeSingle();
  if (!memberError && !member && user.user_id) {
    for (const storage of [sessionStorage, localStorage]) {
      for (const key of ['user','tgather_user','loggedInUser','currentUser','loginUser','userInfo','tgather_dev']) storage.removeItem(key);
    }
    location.replace('login.html');
    return;
  }
  const { data, error } = await db.rpc('get_my_chat_rooms', { p_user_id: user.user_id });
  if (error) { console.error('안 읽은 개수 조회 실패:', error); return; }
  const total = (data || []).reduce((sum, r) => sum + Number(r.out_unread_count || 0), 0);
  renderBadge(total);
}

refreshBadge();
setInterval(refreshBadge, POLL_MS);