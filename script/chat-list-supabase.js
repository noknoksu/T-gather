import { db } from '../Connect_DB.js';

const listBody = document.getElementById('chatListBody');
const user = getUser();

function formatTime(ts) {
  if (!ts) return '';
  const iso = /(Z|[+-]\d\d:?\d\d)$/.test(ts) ? ts : ts + 'Z';
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })
    : d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
}

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

async function init() {
  if (!user) { location.replace('login.html'); return; }

  const { data, error } = await db.rpc('get_my_chat_rooms', { p_user_id: user.user_id });
  if (error) { console.error(error); showToast('채팅 목록을 불러오지 못했어요.'); return; }

  if (!data || data.length === 0) {
    listBody.appendChild(el('div', 'chat-list-empty', '아직 채팅한 사람이 없어요.'));
    return;
  }

  data.forEach((r) => {
    const nick = r.out_other_nickname || '상대방';
    const gender = r.out_other_gender === 'M' ? '남' : '여';

    const item = el('button', 'chat-list-item');
    item.type = 'button';

    const main = el('div', 'chat-list-main');
    const row = el('div', 'chat-list-row');
    row.append(
      el('span', 'chat-list-name', `${nick}/${r.out_other_age_group}대/${gender}`),
      el('span', 'chat-list-time', formatTime(r.out_last_sent_at))
    );
    main.append(row, el('div', 'chat-list-post', r.out_post_title),
                     el('div', 'chat-list-last', r.out_last_message || ''));

    item.append(el('div', 'chat-list-avatar', nick.slice(0, 2)), main);

    if (Number(r.out_unread_count) > 0) {
      item.appendChild(el('span', 'chat-list-unread', r.out_unread_count));
    }

    item.addEventListener('click', () => { location.href = 'chat.html?id=' + r.out_room_id; });
    listBody.appendChild(item);
  });
}

init();