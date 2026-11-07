/* ==========================================
   CHAT JS
   채팅방: 메시지 보내기 + 홈 <-> 채팅 하단 메뉴 이동
   (팀원이 만든 Chat.js 를 우리 앱에 맞게 옮김. main.js 뒤에 불러오세요)
========================================== */

(function () {
    const chatScreen = document.getElementById('chatScreen');
    if (!chatScreen) return;

    const homeScreen = document.getElementById('homeScreen');
    const messages = document.getElementById('chatMessages');
    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('chatSendBtn');

    function scrollToBottom() {
        messages.scrollTop = messages.scrollHeight;
    }

    // ---------- 메시지 보내기 ----------

    function sendMessage() {
        const text = input.value.trim();
        if (!text) return;

        const now = new Date();
        const time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');

        // 입력한 글을 HTML 로 넣지 않고 textContent 로 넣어서 <script> 같은 글자가 실행되지 않게 함
        const row = document.createElement('div');
        row.className = 'chat-row my';

        const content = document.createElement('div');
        content.className = 'chat-content';

        const bubble = document.createElement('div');
        bubble.className = 'chat-bubble';
        bubble.textContent = text;

        const timeEl = document.createElement('span');
        timeEl.className = 'chat-bubble-time';
        timeEl.textContent = time;

        content.append(bubble, timeEl);
        row.appendChild(content);
        messages.appendChild(row);

        input.value = '';
        scrollToBottom();
    }

    sendBtn.addEventListener('click', sendMessage);

    input.addEventListener('keydown', (e) => {
        // 한글 입력 중(조합 중)에 누른 엔터는 무시 (안 그러면 마지막 글자가 한 번 더 보내짐)
        if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            sendMessage();
        }
    });

    // ---------- 화면 이동 (하단 메뉴) ----------

    function openChat() {
        homeScreen.classList.add('hidden');
        chatScreen.classList.remove('hidden');
        scrollToBottom();
    }

    function openHome() {
        chatScreen.classList.add('hidden');
        homeScreen.classList.remove('hidden');
    }

    // 하단 메뉴 순서: 0 홈 / 1 지도 / 2 채팅 / 3 마이페이지
    function wireNav(screen) {
        screen.querySelectorAll('.bottom-nav .nav-item').forEach((btn, i) => {
            btn.addEventListener('click', () => {
                if (i === 0) openHome();
                else if (i === 2) openChat();
                else showToast('준비 중이에요.');
            });
        });
    }

    wireNav(homeScreen);
    wireNav(chatScreen);
})();
