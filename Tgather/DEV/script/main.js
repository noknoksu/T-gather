/* ==========================================
   [MAIN JS] 초기화, 스플래시, 화면 전환, 토스트 관리
========================================== */

/* 1. 스플래시 화면 제어 (페이지 로드 후 3초 뒤 숨김) */
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      document.getElementById('splashScreen').classList.add('hidden');
    }, 3000);
  });
  
  /* 2. 로그인 화면 및 회원가입 화면 간 전환 제어 */
  const loginScreen = document.getElementById('loginScreen');
  const signupScreen = document.getElementById('signupScreen');
  const goToSignupBtn = document.getElementById('goToSignupBtn');
  const backToLoginBtn = document.getElementById('backToLoginBtn');
  
  // 회원가입 화면 열기
  goToSignupBtn.addEventListener('click', () => {
    loginScreen.classList.add('hidden');
    signupScreen.classList.remove('hidden');
  });
  
  // 로그인 화면으로 돌아가기
  backToLoginBtn.addEventListener('click', () => {
    signupScreen.classList.add('hidden');
    loginScreen.classList.remove('hidden');
  });
  
  /* 3. 공통 토스트(Toast) 알림 메시지 출력 함수 */
  function showToast(message) {
    const toast = document.getElementById('toastMsg');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 2500);
  }