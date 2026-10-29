
const modal = document.getElementById("guidelineModal");

const openBtn = document.getElementById("openGuideline");
const closeBtn = document.getElementById("closeGuideline");
const confirmBtn = document.getElementById("confirmGuideline");

let previousFocus = null;

// 팝업 열기
function openModal() {
  previousFocus = document.activeElement;

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");

  document.body.classList.add("modal-open");

  closeBtn.focus();
}

// 팝업 닫기
function closeModal() {
  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");

  document.body.classList.remove("modal-open");

  if (previousFocus) {
    previousFocus.focus();
  }
}

// 글쓰기 버튼 클릭
openBtn.addEventListener("click", openModal);

// X 버튼 클릭
closeBtn.addEventListener("click", closeModal);

// 팝업 바깥 영역 클릭
modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeModal();
  }
});

// 확인했습니다 버튼 클릭
confirmBtn.addEventListener("click", () => {
  window.location.href = "write.html";
});

// ESC 키로 팝업 닫기
document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    modal.classList.contains("show")
  ) {
    closeModal();
  }
});
