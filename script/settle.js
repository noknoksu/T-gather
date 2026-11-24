/* ==========================================
   SETTLE JS  (채팅방 정산하기)
   - "정산하기" 버튼 -> 팝업(금액 + 인원수) -> 입력 완료 -> 채팅 메시지로 전송
   - 정산 요청은 일반 채팅 메시지로 저장됩니다. (DB 변경 없음)
       예) "정산 요청 · 1인당 3,000원 [[SETTLE:12000:4]]"
     채팅 목록 미리보기에는 앞의 읽을 수 있는 글자만 보이고,
     채팅방에서는 [[SETTLE:총액:인원]] 을 읽어서 카드로 그려 줍니다.
   - 글자는 전부 textContent 로만 넣습니다.
========================================== */

import { db } from '../Connect_DB.js';

const MAX_AMOUNT = 9999999;
const MIN_AMOUNT = 100;

const $ = (id) => document.getElementById(id);

function fmt(n) {
    return Number(n).toLocaleString('ko-KR');
}

function perPerson(total, people) {
    return Math.ceil(total / people);   // 나누어떨어지지 않으면 올림
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

// ---------- 메시지 <-> 정산 정보 ----------

export function buildSettleText(total, people) {
    return '정산 요청 · 1인당 ' + fmt(perPerson(total, people)) + '원 [[SETTLE:' + total + ':' + people + ']]';
}

// 정산 메시지면 {total, people, per}, 아니면 null
export function parseSettle(content) {
    const m = /\[\[SETTLE:(\d{1,9}):(\d{1,2})\]\]/.exec(content || '');
    if (!m) return null;
    const total = Number(m[1]);
    const people = Number(m[2]);
    if (total < 1 || people < 2) return null;
    return { total: total, people: people, per: perPerson(total, people) };
}

// ---------- 채팅방에 보이는 "정산 요청" 카드 ----------

export function makeSettleCard(info) {
    const card = el('div', 'settle-card');

    const head = el('div', 'settle-card-head');
    head.appendChild(el('span', 'settle-coin', '₩'));
    head.appendChild(el('span', 'settle-card-title', '정산 요청'));
    head.appendChild(el('span', 'settle-chip', '정산 대기'));
    card.appendChild(head);

    card.appendChild(el('div', 'settle-card-label', '1인당 정산금액'));

    const per = el('div', 'settle-card-per');
    per.appendChild(el('strong', null, fmt(info.per)));
    per.appendChild(el('span', null, '원'));
    card.appendChild(per);

    card.appendChild(el('div', 'settle-card-line'));

    const r1 = el('div', 'settle-card-row');
    r1.appendChild(el('span', null, '총 정산금액'));
    r1.appendChild(el('b', null, fmt(info.total) + ' 원'));
    card.appendChild(r1);

    const r2 = el('div', 'settle-card-row');
    r2.appendChild(el('span', null, '정산 인원'));
    r2.appendChild(el('b', null, info.people + ' 명'));
    card.appendChild(r2);

    card.appendChild(el('div', 'settle-card-note', '각자 부담할 금액을 확인해 주세요.'));
    return card;
}

// ---------- 정산하기 팝업 ----------

export function initSettle({ user, roomId, afterSend }) {
    const openBtn = $('settleOpenBtn');
    const overlay = $('settleOverlay');
    if (!openBtn || !overlay) return;

    const amountInput = $('settleAmount');
    const perBox = $('settlePer');
    const submit = $('settleSubmit');
    const peopleBtns = Array.from(overlay.querySelectorAll('.settle-people-btn'));

    let people = 0;
    let sending = false;

    function total() {
        return Number(amountInput.value.replace(/[^0-9]/g, '')) || 0;
    }

    function refresh() {
        const t = total();
        const ok = t >= MIN_AMOUNT && people >= 2;
        perBox.textContent = t > 0 && people >= 2 ? fmt(perPerson(t, people)) : '-';
        submit.disabled = !ok || sending;
    }

    function open() {
        amountInput.value = '';
        people = 0;
        peopleBtns.forEach((b) => b.classList.remove('is-selected'));
        refresh();
        overlay.classList.add('show');
        setTimeout(() => amountInput.focus(), 50);
    }

    function close() {
        overlay.classList.remove('show');
    }

    openBtn.addEventListener('click', open);
    $('settleClose').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('show')) close();
    });

    // 금액: 숫자만, 천 단위 쉼표
    amountInput.addEventListener('input', () => {
        let n = Number(amountInput.value.replace(/[^0-9]/g, '')) || 0;
        if (n > MAX_AMOUNT) n = MAX_AMOUNT;
        amountInput.value = n > 0 ? fmt(n) : '';
        refresh();
    });

    peopleBtns.forEach((b) => {
        b.addEventListener('click', () => {
            people = Number(b.dataset.n);
            peopleBtns.forEach((x) => x.classList.toggle('is-selected', x === b));
            refresh();
        });
    });

    submit.addEventListener('click', async () => {
        const t = total();
        if (t < MIN_AMOUNT || people < 2 || sending) return;

        sending = true;
        submit.disabled = true;
                const { error } = await db.rpc('create_settlement', {
            p_user_id: user.user_id,
            p_room_id: roomId,
            p_total: t,
            p_headcount: people
        });
        sending = false;

        if (error) {
            showToast(error.message || '정산 요청을 보내지 못했어요.');
            refresh();
            return;
        }

        close();
        showToast('정산 요청을 보냈어요.');
        if (typeof afterSend === 'function') afterSend();
    });
}
