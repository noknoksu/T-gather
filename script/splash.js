/* 스플래시: 2.5초 뒤 로그인 페이지로 (이미 로그인한 상태면 홈으로) */
setTimeout(() => {
    location.replace(getUser() ? 'home.html' : 'login.html');
}, 2500);
