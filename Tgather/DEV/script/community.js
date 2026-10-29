/* ===== 로그인 후 커뮤니티 화면 + 가이드라인 팝업 =====
   main.js / auth.js / form.js 뒤에 로드합니다. */
(function () {
  const $ = (id) => document.getElementById(id);
  const loginScreen = $('loginScreen');
  const signupScreen = $('signupScreen');
  const communityScreen = $('communityScreen');
  const modal = $('guidelineModal');
  const openBtn = $('openGuideline');
  const closeBtn = $('closeGuideline');
  const confirmBtn = $('confirmGuideline');

  const toast = (msg) => (typeof window.showToast === 'function' ? window.showToast(msg) : alert(msg));

  /* 로그인 성공 시 form.js의 handleLogin에서 호출 -> 커뮤니티 화면 */
  window.showCommunity = function () {
    loginScreen.classList.add('hidden');
    signupScreen.classList.add('hidden');
    communityScreen.classList.remove('hidden');
  };

  /* 로그아웃 -> 로그인 화면 */
  $('logoutBtn').addEventListener('click', () => {
    closeModal();
    communityScreen.classList.add('hidden');
    loginScreen.classList.remove('hidden');
  });

  /* 가이드라인 팝업 */
  let lastFocus = null;
  function openModal() {
    lastFocus = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    confirmBtn.focus();
  }
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    if (lastFocus) lastFocus.focus();
  }

  openBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });

  confirmBtn.addEventListener('click', () => {
    closeModal();
    toast('가이드라인을 확인했습니다. 글쓰기 화면으로 이동합니다.');
    // TODO: 실제 글쓰기 화면 연결
  });
})();
