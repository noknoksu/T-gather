/* ==========================================
   [FORM JS] Node.js 백엔드 & SQLite DB 연동 버전
========================================== */

let isIdChecked = false;

// 1. 아이디 중복확인 기능 (백엔드 연동)
async function checkDuplicateId() {
  const idInput = document.getElementById('signupId');
  const idVal = idInput.value.trim();

  if (!idVal || idVal.length < 6) {
    showToast('6자 이상의 아이디를 입력해 주세요.');
    idInput.focus();
    return;
  }

  try {
    const response = await fetch(`http://localhost:3000/api/check-id?user_id=${idVal}`);
    const data = await response.json();

    if (data.exists) {
      showToast('이미 사용 중인 아이디입니다.');
      idInput.focus();
      return;
    }

    isIdChecked = true;
    idInput.readOnly = true;
    
    const checkBtn = document.getElementById('checkIdBtn');
    checkBtn.innerHTML = '<i class="fa-solid fa-check"></i> 확인완료';
    checkBtn.disabled = true;

    document.getElementById('idCheckBadge').classList.add('active');
    showToast('사용 가능한 아이디입니다.');
  } catch (err) {
    console.error(err);
    showToast('서버 통신 중 오류가 발생했습니다.');
  }
}

// 2. 로그인 처리 (백엔드 서버 API 연동)
async function handleLogin(e) {
  e.preventDefault();
  
  const loginInputs = document.querySelectorAll('#loginScreen input');
  const inputId = loginInputs[0].value.trim();
  const inputPw = loginInputs[1].value.trim();

  try {
    const response = await fetch('http://localhost:3000/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: inputId, password: inputPw })
    });

    const data = await response.json();

    if (!response.ok) {
      // 서버에서 보낸 에러 메시지 출력 (회원가입 유도, 비밀번호 오류 등)
      showToast(data.message || '로그인 실패');
      return;
    }

    showToast('로그인이 되었습니다.');
    if (typeof showCommunity === 'function') showCommunity();
  } catch (err) {
    console.error(err);
    showToast('서버와 연결할 수 없습니다.');
  }
}

// 3. 회원가입 제출 처리 (백엔드 서버 API 연동)
async function handleSignup(e) {
  e.preventDefault();

  if (!isIdChecked) {
    showToast('아이디 중복확인을 진행해 주세요.');
    return;
  }

  const pw = document.getElementById('signupPw').value;
  const pwConfirm = document.getElementById('signupPwConfirm').value;

  if (pw !== pwConfirm) {
    showToast('비밀번호가 일치하지 않습니다.');
    document.getElementById('signupPwConfirm').focus();
    return;
  }

  // 본인인증 체크 변수가 기존 코드에 있다면 유지
  if (typeof isPhoneVerified !== 'undefined' && !isPhoneVerified) {
    showToast('전화번호 본인인증을 진행해 주세요.');
    return;
  }

  const termsCheck = document.getElementById('appTermsAgree');
  if (termsCheck && !termsCheck.checked) {
    showToast('서비스 이용약관 및 개인정보 동의가 필요합니다.');
    return;
  }

  // 서버로 보낼 회원 데이터 객체
  const newUser = {
    user_id: document.getElementById('signupId').value.trim(),
    password: pw,
    real_name: document.getElementById('signupName').value.trim(),
    phone: document.getElementById('signupPhone').value.trim(),
    email: document.querySelector('input[type="email"]').value.trim()
  };

  try {
    const response = await fetch('http://localhost:3000/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newUser)
    });

    const data = await response.json();

    if (!response.ok) {
      showToast(data.message || '회원가입에 실패했습니다.');
      return;
    }

    showToast('회원가입이 성공적으로 완료되었습니다!');
    setTimeout(() => {
      const signupScreen = document.getElementById('signupScreen');
      const loginScreen = document.getElementById('loginScreen');
      if (signupScreen) signupScreen.classList.add('hidden');
      if (loginScreen) loginScreen.classList.remove('hidden');
    }, 1500);

  } catch (err) {
    console.error(err);
    showToast('서버 통신 중 오류가 발생했습니다.');
  }
}