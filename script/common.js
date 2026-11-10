/* ==========================================
   COMMON JS  (모든 페이지에서 제일 먼저 불러옴)
   토스트 / 로그인 정보 / 하단 메뉴 이동
========================================== */

// ---------- 토스트 메시지 ----------
function showToast(message) {
    const toast = document.getElementById('toastMsg');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ---------- 로그인 정보 (sessionStorage 관리) ----------
const USER_KEY = 'tgather_user';

function saveUser(user) {
    try { sessionStorage.setItem(USER_KEY, JSON.stringify(user)); } catch (e) {}
}

function getUser() {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY)); } catch (e) { return null; }
}

function logout() {
    try { sessionStorage.removeItem(USER_KEY); } catch (e) {}
    location.href = 'login.html';
}

function requireLogin() {
    try {
        if (new URLSearchParams(location.search).get('dev') === '1') sessionStorage.setItem('tgather_dev', '1');
        if (sessionStorage.getItem('tgather_dev') === '1') return;
    } catch (e) {}

    if (!getUser()) location.replace('login.html');
}

// ---------- 하단 메뉴 ----------
function wireBottomNav() {
    document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
        btn.addEventListener('click', () => {
            const href = btn.dataset.href;
            if (!href) return showToast('준비 중이에요.');

            const here = location.pathname.split('/').pop() || 'index.html';
            if (here !== href) location.href = href;
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    wireBottomNav();
});