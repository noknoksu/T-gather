/* ==========================================
    DETAIL JS (T-Gather 게시글 상세 및 연관 글 조회)
    - post_mst 단건 조회 및 작성자 프로필(닉네임/연령대/성별) 매핑
    - 출발지(origin_name) & 도착지(dest_name) 키워드 기반 연관 게시글 조회
========================================== */

import { db } from '../Connect_DB.js';

const $ = (id) => document.getElementById(id);

// 만 나이 계산 헬퍼
function calculateAge(birthStr) {
  if (!birthStr) return null;
  const m = String(birthStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const b = new Date(y, mo - 1, d);
  if (b.getFullYear() !== y || b.getMonth() !== mo - 1 || b.getDate() !== d) return null;
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() < mo - 1 || (now.getMonth() === mo - 1 && now.getDate() < d)) age--;
  return age >= 0 ? age : null;
}

// 상대 시간 포맷팅
function formatAgo(v) {
  if (!v) return '';
  let raw = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(raw) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    raw = raw.replace(' ', 'T') + 'Z';
  }
  const d = new Date(raw);
  if (isNaN(d)) return '';
  const m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  return m < 1 ? '방금 전' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
}

// 작성자 정보 포맷팅 (예: 앵준/20대/남)
function formatAuthorBadge(author) {
  if (!author) return '회원';
  const nick = author.nickname || '회원';
  const parts = [nick];
  const age = calculateAge(author.birth_date);
  if (age !== null) {
    parts.push(`${Math.floor(age / 10) * 10}대`);
  }
  if (author.gender === 'M') parts.push('남');
  else if (author.gender === 'F') parts.push('여');
  return parts.join('/');
}

// HTML 이스케이프
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// 연관된 다른 글 조회 (출발지/도착지 키워드 기반)[cite: 28, 29]
async function loadRelatedPosts(currentPost, currentPostId, idCol) {
  const container = $('relatedPostsList');
  if (!container) return;

  const origin = String(currentPost.origin_name ?? currentPost.departure ?? '').trim();
  const dest = String(currentPost.dest_name ?? currentPost.destination ?? '').trim();
  const keywords = [origin, dest].filter(Boolean);

  if (keywords.length === 0 && currentPost.title) {
    const firstWord = String(currentPost.title).trim().split(/\s+/)[0];
    if (firstWord && firstWord.length >= 2) keywords.push(firstWord);
  }

  if (keywords.length === 0) {
    container.innerHTML = `<div class="detail-related-empty">연관된 다른 글이 없습니다.</div>`;
    return;
  }

  try {
    let query = db
      .from('post_mst')
      .select('*')
      .neq(idCol, currentPostId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (currentPost.audience_group) {
      query = query.eq('audience_group', currentPost.audience_group);
    }

    const { data: candidates, error } = await query;
    if (error) throw error;

    // 출발지(예: 건대입구) 또는 도착지(예: 구의) 키워드가 포함된 글 필터링[cite: 28, 29]
    const matched = (candidates || []).filter((item) => {
      const targetText = `${item.title || ''} ${item.content || ''} ${item.origin_name || ''} ${item.dest_name || ''}`.toLowerCase();
      return keywords.some((kw) => targetText.includes(kw.toLowerCase()));
    }).slice(0, 3);

    if (matched.length === 0) {
      container.innerHTML = `<div class="detail-related-empty">연관된 다른 글이 없습니다.</div>`;
      return;
    }

    const authorIds = [...new Set(matched.map((p) => p.author_id).filter((v) => v !== null && v !== undefined))];
    const authorMap = new Map();
    if (authorIds.length > 0) {
      const { data: authors } = await db
        .from('user_mst')
        .select('user_id, nickname, birth_date, gender')
        .in('user_id', authorIds);
      (authors || []).forEach((a) => authorMap.set(String(a.user_id), a));
    }

    container.innerHTML = '';
    matched.forEach((item) => {
      const itemId = item.post_id ?? item.id;
      const authorObj = authorMap.get(String(item.author_id));
      const authorMeta = formatAuthorBadge(authorObj);

      const card = document.createElement('div');
      card.className = 'detail-related-card';
      card.innerHTML = `
        <div class="detail-related-left">
          <div class="detail-avatar" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>
          </div>
          <div class="detail-related-info">
            <div class="detail-related-title">${esc(item.title || '제목 없음')}</div>
            <div class="detail-related-sub">${esc(authorMeta)}</div>
          </div>
        </div>
        <button type="button" class="detail-related-btn">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          상세 보기
        </button>
      `;

      card.querySelector('.detail-related-btn').addEventListener('click', () => {
        if (itemId !== undefined && itemId !== null) {
          location.href = `detail.html?id=${itemId}`;
        }
      });

      container.appendChild(card);
    });

  } catch (err) {
    console.error('연관 글 조회 실패:', err);
    container.innerHTML = `<div class="detail-related-empty">연관된 다른 글을 불러오지 못했습니다.</div>`;
  }
}

const STATUS_LABELS = { OPEN: '모집중', IN_TALK: '협의중', CLOSED: '모집 완료' };

// 내 글일 때: 채팅 버튼 자리에 모집 상태 변경 버튼 (모집중 / 협의중 / 모집 완료)
function setupStatusControl(post) {
  const me = typeof getUser === 'function' ? getUser() : null;
  const myId = me ? Number(me.user_id ?? me.id) : null;
  const area = document.querySelector('.detail-action-area');
  if (!myId || !area) return;

  // 내 글에서는 채팅 버튼을 없앰
  $('detailChatBtn')?.remove();

  // 정보공유 글은 모집 상태가 없으므로 버튼을 만들지 않음
  if (post.category && post.category !== 'taxi') return;

  const postId = Number(post.post_id ?? post.id);
  let current = post.status;

  const wrap = document.createElement('div');
  wrap.className = 'detail-status';
  const buttons = {};

  function paint() {
    Object.entries(buttons).forEach(([key, b]) => {
      b.classList.toggle('is-active', key === current);
      b.setAttribute('aria-pressed', String(key === current));
    });
  }

  let busy = false;
  Object.entries(STATUS_LABELS).forEach(([key, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'detail-status-btn';
    b.textContent = label;
    b.addEventListener('click', async () => {
      if (busy || key === current) return;
      busy = true;
      const { error } = await db.rpc('set_post_status', {
        p_user_id: myId, p_post_id: postId, p_status: key
      });
      busy = false;
      if (error) {
        console.error('상태 변경 실패:', error);
        if (typeof showToast === 'function') showToast(error.message || '상태를 바꾸지 못했어요.');
        return;
      }
      current = key;
      paint();
      if (typeof showToast === 'function') showToast(`'${label}'(으)로 바꿨어요.`);
    });
    buttons[key] = b;
    wrap.appendChild(b);
  });

  paint();
  area.appendChild(wrap);
}

// 작성자와 채팅하기 버튼: 상태 결정 + 클릭 시 방 생성/이동
async function setupChatButton(btn, post) {
  if (!btn) return;

  const me = typeof getUser === 'function' ? getUser() : null;
  const myId = me ? Number(me.user_id ?? me.id) : null;
  const postId = Number(post.post_id ?? post.id);

  if (!myId) {
    btn.addEventListener('click', () => { location.href = 'login.html'; });
    return;
  }

  // 조회 중에는 막아두고, 결과에 따라 활성/비활성
  btn.disabled = true;
  const { data, error } = await db.rpc('get_post_chat_info', {
    p_user_id: myId, p_post_id: postId
  });
  if (error) {
    console.error('채팅 상태 조회 실패:', error);
    btn.disabled = false;          // 최종 검증은 클릭 시 서버(open_post_chat)가 다시 함
  } else {
        const info = Array.isArray(data) ? data[0] : data;
        btn.disabled = info ? !info.out_can_chat : false;
        if (btn.disabled && post.status === 'CLOSED') {
          btn.textContent = '모집이 완료된 글이에요';
        }
  }

  let busy = false;
  btn.addEventListener('click', async () => {
    if (busy || btn.disabled) return;
    busy = true;
    btn.disabled = true;

    const { data: roomId, error: openError } = await db.rpc('open_post_chat', {
      p_user_id: myId, p_post_id: postId
    });

    if (openError || !roomId) {
      console.error('채팅방 열기 실패:', openError);
      if (typeof showToast === 'function') {
        showToast(openError?.message || '채팅방을 열 수 없어요.');
      }
      busy = false;
      btn.disabled = false;
      return;
    }
    location.href = `chat.html?id=${roomId}`;
  });
}

// 좋아요: 현재 개수/내가 눌렀는지 불러오고, 버튼을 누르면 켜기/끄기 (Supabase RPC)
async function setupLike(post) {
  const btn = $('detailLikeBtn');
  const countEl = $('detailLikeCount');
  if (!btn || !countEl) return;

  const me = typeof getUser === 'function' ? getUser() : null;
  const myId = me ? Number(me.user_id ?? me.id) : null;
  const postId = Number(post.post_id ?? post.id);

  let liked = false;
  let ready = false;   // get_post_likes 가 성공해야 true (DB 함수가 없으면 눌러도 동작 안 함)

  function paint(count) {
    countEl.textContent = String(count);
    btn.classList.toggle('is-liked', liked);
    btn.setAttribute('aria-pressed', String(liked));
    const svg = btn.querySelector('svg');
    if (svg) svg.style.fill = liked ? 'currentColor' : 'none';
  }

  paint(Number(post.like_count ?? post.likes_count ?? 0));

  if (myId) {
    const { data, error } = await db.rpc('get_post_likes', { p_user_id: myId, p_post_ids: [postId] });
    if (error) {
      console.error('좋아요 조회 실패:', error);
    } else {
      const row = Array.isArray(data) ? data[0] : data;
      if (row) {
        liked = !!row.out_liked;
        ready = true;
        paint(Number(row.out_like_count || 0));
      }
    }
  }

  let busy = false;
  btn.addEventListener('click', async () => {
    if (!myId) { location.href = 'login.html'; return; }
    if (!ready) {
      if (typeof showToast === 'function') showToast('좋아요 기능을 준비 중이에요.');
      return;
    }
    if (busy) return;
    busy = true;

    const { data, error } = await db.rpc('toggle_post_like', { p_user_id: myId, p_post_id: postId });
    busy = false;

    if (error) {
      console.error('좋아요 처리 실패:', error);
      if (typeof showToast === 'function') showToast('좋아요를 처리하지 못했어요.');
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    liked = !!row?.out_liked;
    paint(Number(row?.out_like_count || 0));
  });
}

async function initDetail() {
  $('detailBackBtn')?.addEventListener('click', () => {
    if (document.referrer && document.referrer.includes('home.html')) {
      history.back();
    } else {
      location.href = 'home.html';
    }
  });

  const postId = new URLSearchParams(location.search).get('id');
  if (!postId) {
    if (typeof showToast === 'function') showToast('잘못된 접근입니다.');
    setTimeout(() => location.replace('home.html'), 800);
    return;
  }

  try {
    let idCol = 'post_id';
    let { data: post, error } = await db
      .from('post_mst')
      .select('*')
      .eq('post_id', postId)
      .maybeSingle();

    if (error && (error.code === '42703' || String(error.message).includes('post_id'))) {
      idCol = 'id';
      const fallback = await db
        .from('post_mst')
        .select('*')
        .eq('id', postId)
        .maybeSingle();
      post = fallback.data;
      error = fallback.error;
    }

    if (error) throw error;
    if (!post) {
      if (typeof showToast === 'function') showToast('게시글을 찾을 수 없습니다.');
      setTimeout(() => location.replace('home.html'), 900);
      return;
    }

    let authorInfo = null;
    if (post.author_id !== null && post.author_id !== undefined) {
      const { data: authorData } = await db
        .from('user_mst')
        .select('user_id, nickname, birth_date, gender')
        .eq('user_id', post.author_id)
        .maybeSingle();
      authorInfo = authorData;
    }

    $('detailTitle').textContent = post.title || '제목 없음';
    $('detailAuthorMeta').textContent = formatAuthorBadge(authorInfo);
    $('detailTime').textContent = formatAgo(post.created_at ?? post.created);
    // 신고 버튼: 현재 게시글 및 작성자 식별자를 신고 화면에 전달합니다.
    const reportBtn = $('detailReportBtn');
    if (reportBtn && post.author_id !== null && post.author_id !== undefined) {
      reportBtn.hidden = false;
      reportBtn.addEventListener('click', () => {
        location.href = `report.html?post_id=${encodeURIComponent(post.post_id ?? post.id)}&author=${encodeURIComponent(authorInfo?.nickname || '게시글 작성자')}`;
      });
    }

    const origin = String(post.origin_name ?? post.departure ?? '').trim();
    const dest = String(post.dest_name ?? post.destination ?? '').trim();
    const fallbackDesc = (origin && dest) ? `${origin} → ${dest} 함께 이동하실 분 구합니다.` : '';
    $('detailContent').textContent = post.content ? post.content : fallbackDesc;

    await setupLike(post);

    const restaurantTitle = $('nearbyRestaurantTitle');
    if (restaurantTitle) {
      if (origin && dest) {
        restaurantTitle.textContent = `#${origin} #${dest} 근처 식당`;
      } else if (origin || dest) {
        restaurantTitle.textContent = `#${origin || dest} 근처 식당`;
      } else {
        restaurantTitle.textContent = `#근처 식당`;
      }
    }

    await loadRelatedPosts(post, postId, idCol);

    const me = typeof getUser === 'function' ? getUser() : null;
    const myId = me ? Number(me.user_id ?? me.id) : null;
    if (myId && Number(post.author_id) === myId) {
      setupStatusControl(post);                         // 내 글: 상태 변경
    } else {
      await setupChatButton($('detailChatBtn'), post);  // 남의 글: 채팅하기
    }

  } catch (err) {
    console.error('상세 페이지 로드 실패:', err);
    if (typeof showToast === 'function') {
      showToast('게시글 정보를 불러오는 중 오류가 발생했습니다.');
    }
  }
}

document.addEventListener('DOMContentLoaded', initDetail);