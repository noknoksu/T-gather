/* ==========================================
   [AUTH JS] 휴대폰 본인인증 모달 및 SMS 인증 로직
========================================== */

/* 본인인증 관련 상태 변수 */
let isPhoneVerified = false;  // 본인인증 완료 여부
let selectedCarrier = '';     // 선택된 통신사 이름
let currentAuthCode = '';     // 생성된 가상 SMS 인증번호
let timerInterval = null;     // 타이머 인터벌 객체

const verifyModal = document.getElementById('verifyModal');
const openVerifyModalBtn = document.getElementById('openVerifyModalBtn');
const closeModalBtn = document.getElementById('closeModalBtn');

/* 1. 본인인증 모달 오픈 버튼 클릭 이벤트 (이름/전화번호 입력 검사 후 실행) */
openVerifyModalBtn.addEventListener('click', () => {
  if (isPhoneVerified) {
    showToast('이미 본인인증이 완료되었습니다.');
    return;
  }

  const name = document.getElementById('signupName').value.trim();
  const phone = document.getElementById('signupPhone').value.trim();

  if (!name) {
    showToast('이름을 먼저 입력해 주세요.');
    document.getElementById('signupName').focus();
    return;
  }

  if (!phone || phone.length < 10) {
    showToast('올바른 전화번호를 입력해 주세요.');
    document.getElementById('signupPhone').focus();
    return;
  }

  resetModalState();
  verifyModal.classList.add('active');
});

/* 2. 모달 닫기 버튼 */
closeModalBtn.addEventListener('click', () => {
  verifyModal.classList.remove('active');
  clearInterval(timerInterval);
});

/* 3. 통신사 버튼 선택 처리 */
function selectCarrier(btn) {
  document.querySelectorAll('.carrier-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedCarrier = btn.textContent;
}

/* 4. 본인인증 약관 전체 동의 토글 */
function toggleAllTerms(master) {
  document.querySelectorAll('.sub-term').forEach(cb => {
    cb.checked = master.checked;
  });
}

/* 5. SMS 인증번호 발송 요청 */
function requestSmsCode() {
  if (!selectedCarrier) {
    showToast('통신사를 선택해 주세요.');
    return;
  }

  const subTerms = document.querySelectorAll('.sub-term');
  let allChecked = true;
  subTerms.forEach(cb => { if(!cb.checked) allChecked = false; });

  if (!allChecked && !document.getElementById('checkAllTerms').checked) {
    showToast('모든 필수 약관에 동의해 주세요.');
    return;
  }

  // 6자리 랜덤 인증번호 생성
  currentAuthCode = Math.floor(100000 + Math.random() * 900000).toString();

  // 모달 내부 Step 1 숨기고 Step 2(번호 입력 화면) 노출
  document.getElementById('modalStep1').style.display = 'none';
  document.getElementById('modalStep2').style.display = 'block';

  // 가상 SMS 테스트 안내 메시지 및 번호 바인딩
  document.getElementById('generatedCodeDisplay').textContent = currentAuthCode;
  document.getElementById('testCodeToast').style.display = 'flex';

  showToast('인증번호가 발송되었습니다.');
  startTimer(180); // 3분(180초) 타이머 가동
}

/* 6. 테스트용 인증번호 자동 입력 편의 기능 */
function autoFillCode() {
  document.getElementById('smsCodeInput').value = currentAuthCode;
}

/* 7. 3분 타이머 카운트다운 함수 */
function startTimer(duration) {
  clearInterval(timerInterval);
  let timer = duration;
  const display = document.getElementById('timerDisplay');

  timerInterval = setInterval(() => {
    const minutes = parseInt(timer / 60, 10);
    const seconds = parseInt(timer % 60, 10);

    display.textContent = `${minutes < 10 ? '0' + minutes : minutes}:${seconds < 10 ? '0' + seconds : seconds}`;

    if (--timer < 0) {
      clearInterval(timerInterval);
      display.textContent = "만료됨";
      currentAuthCode = '';
      showToast('인증 시간이 만료되었습니다. 다시 시도해 주세요.');
    }
  }, 1000);
}

/* 8. 입력한 SMS 인증번호 검증 로직 */
function verifySmsCode() {
  const inputCode = document.getElementById('smsCodeInput').value.trim();

  if (!inputCode) {
    showToast('인증번호를 입력해 주세요.');
    return;
  }

  if (inputCode === currentAuthCode) {
    clearInterval(timerInterval);
    isPhoneVerified = true;

    // 인증 완료 시 이름/전화번호 입력창 잠금 및 인증 뱃지 활성화
    document.getElementById('signupPhone').readOnly = true;
    document.getElementById('signupName').readOnly = true;
    
    const triggerBtn = document.getElementById('openVerifyModalBtn');
    triggerBtn.innerHTML = '<i class="fa-solid fa-check"></i> 인증완료';
    triggerBtn.disabled = true;

    document.getElementById('verifyBadge').classList.add('active');

    verifyModal.classList.remove('active');
    showToast('본인인증이 성공적으로 완료되었습니다.');
  } else {
    showToast('인증번호가 일치하지 않습니다.');
  }
}

/* 9. 모달 내부 상태 초기화 함수 */
function resetModalState() {
  selectedCarrier = '';
  currentAuthCode = '';
  clearInterval(timerInterval);
  document.querySelectorAll('.carrier-btn').forEach(b => b.classList.remove('selected'));
  document.getElementById('checkAllTerms').checked = false;
  document.querySelectorAll('.sub-term').forEach(cb => cb.checked = false);
  document.getElementById('modalStep1').style.display = 'block';
  document.getElementById('modalStep2').style.display = 'none';
  document.getElementById('smsCodeInput').value = '';
}