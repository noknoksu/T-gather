/* ==========================================
    CONFIG JS (T-Gather API 환경 설정 템플릿)
    - 이 파일을 script/config.js 로 복사한 뒤 실제 키 값을 입력하세요.
    - script/config.js 는 .gitignore 에 의해 Git에서 제외됩니다.
========================================== */

const CONFIG = {
  // 한국관광공사 Tour API 인증키 (URL 인코딩 처리)
  TOUR_API_KEY: encodeURIComponent('YOUR_TOUR_API_KEY'),

  // Kakao 지도 JavaScript SDK 및 클라이언트용 API 키
  KAKAO_API_KEY: 'YOUR_KAKAO_JAVASCRIPT_KEY',

  // Kakao REST API 서버 통신용 키
  KAKAO_REST_API_KEY: 'YOUR_KAKAO_REST_API_KEY',

  // Kakao 로그인 토큰 발급용 Client Secret
  KAKAO_CLIENT_SECRET: 'YOUR_KAKAO_CLIENT_SECRET'
};
