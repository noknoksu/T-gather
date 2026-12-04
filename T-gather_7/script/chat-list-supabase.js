/* ==========================================
    CHAT LIST JS (T-Gather Supabase 채팅 목록 관리)
    - 사용자별 참여 중인 채팅 목록 조회
    - 상대방 정보, 마지막 메시지, 안 읽은 메시지 수 렌더링
    - 타임스탬프 포맷팅 및 채팅방 입장 처리
========================================== */

import { db } from '../Connect_DB.js';

// DOM 요소 조회를 위한 채팅 목록 바디 컨테이너
const listBody = document.getElementById('chatListBody');

// 현재 로그인한 사용자 정보 취득 (common.js의 getUser() 함수 활용)
const user = getUser();

/**
 * 타임스탬프 포맷팅 함수 (날짜에 따라 시간 또는 월/일 형식으로 변환)
 * @param {string} ts - 서버 타임스탬프
 * @returns {string} 포맷팅된 시간 또는 날짜 문자열
 */
function formatTime(ts) {
    if (!ts) return '';
    const iso = /(Z|[+-]\d\d:?\d\d)$/.test(ts) ? ts : ts + 'Z';
    const d = new Date(iso);
    const sameDay = d.toDateString() === new Date().toDateString();
    
    // 오늘 발생한 메시지인 경우 시간(HH:mm)으로 표시, 이전 날짜인 경우 월/일로 표시
    return sameDay
        ? d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })
        : d.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
}

/**
 * 동적 DOM 엘리먼트 생성 헬퍼 함수
 * @param {string} tag - HTML 태그명
 * @param {string} className - 클래스명
 * @param {string} text - 텍스트 컨텐츠
 * @returns {HTMLElement} 생성된 엘리먼트
 */
function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
}

/**
 * 채팅 목록 초기화 및 데이터 로드 함수 (Supabase RPC 연동)
 */
let loading = false;
async function init() {
    if (loading) return;
    // 비로그인 사용자 접근 차단 및 로그인 페이지로 리다이렉트
    if (!user) { 
        location.replace('login.html'); 
        return; 
    }

    if (!listBody) return;

    loading = true;
    try {
        // Supabase RPC('get_my_chat_rooms')를 호출하여 현재 사용자의 채팅방 목록 조회
        const { data, error } = await db.rpc('get_my_chat_rooms', { p_user_id: user.user_id });
        
        if (error) throw new Error(error.message);

        // 기존에 렌더링된 목록 초기화
        listBody.innerHTML = '';

        // 조회된 채팅방 데이터가 없는 경우 빈 상태 메시지 표시
        if (!data || data.length === 0) {
            listBody.appendChild(el('div', 'chat-list-empty', '아직 채팅한 사람이 없어요.'));
            return;
        }

        // 조회된 각 채팅방 데이터를 순회하며 리스트 아이템 생성
        data.forEach((r) => {
            const nick = r.out_other_nickname || '상대방';
            const gender = r.out_other_gender === 'M' ? '남' : '여';

            // 채팅방 아이템 버튼 생성
            const item = el('button', 'chat-list-item');
            item.type = 'button';

            const main = el('div', 'chat-list-main');
            const row = el('div', 'chat-list-row');
            
            // 상단 행 (상대방 닉네임/연령대/성별 및 마지막 전송 시간)
            row.append(
                el('span', 'chat-list-name', `${nick}/${r.out_other_age_group}대/${gender}`),
                el('span', 'chat-list-time', formatTime(r.out_last_sent_at))
            );
            
            // 메인 컨테이너에 상단 행, 관련 게시글 제목, 마지막 메시지 내용 추가
            main.append(
                row, 
                el('div', 'chat-list-post', r.out_post_title),
                el('div', 'chat-list-last',
                    (r.out_last_message || '').trim() === '[[LEFT]]'
                    ? '상대방이 채팅방을 나갔어요.'
                    : (r.out_last_message || '').replace(/\s*\[\[SETTLE:[^\]]*\]\]/, ''))
            );

            // 아바타(상대방 닉네임 앞 두 글자)와 메인 컨텐츠 조합
            item.append(el('div', 'chat-list-avatar', nick.slice(0, 2)), main);

            // 읽지 않은 메시지가 존재하는 경우 안 읽은 갯수 배지 추가
            if (Number(r.out_unread_count) > 0) {
                item.appendChild(el('span', 'chat-list-unread', String(r.out_unread_count)));
            }

            // 채팅방 클릭 시 해당 채팅방(chat.html)으로 이동
            item.addEventListener('click', () => { 
                location.href = 'chat.html?id=' + r.out_room_id; 
            });
            
            // 완성된 아이템을 목록 바디에 추가
            listBody.appendChild(item);
        });

    } catch (err) {
        console.error(err);
        if (typeof showToast === 'function') {
            showToast('채팅 목록을 불러오지 못했어요.');
        }
    } finally { loading = false; }
}

// 스크립트 실행 진입점
init();
setInterval(() => { if (!document.hidden) init(); }, 5000);
window.addEventListener('pageshow', (e) => { if (e.persisted) init(); });