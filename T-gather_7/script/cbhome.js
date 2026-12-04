(() => {
  const logoEl = document.getElementById('cbhomeLogo');
  const screens = document.querySelectorAll('.screen');
  const navBtns = document.querySelectorAll('.nav-btn');
  const tabBtns = document.querySelectorAll('.tab-btn');
  const postCards = document.querySelectorAll('.post-card');
  const searchInput = document.getElementById('searchInput');

  let currentTab = 'all';

  function filterPosts() {
    const keyword = searchInput ? searchInput.value.trim().toLowerCase() : '';

    postCards.forEach((card) => {
      const category = card.dataset.category || 'all';
      const text = card.textContent.toLowerCase();
      const matchesTab = currentTab === 'all' || category === currentTab;
      const matchesKeyword = !keyword || text.includes(keyword);

      card.classList.toggle('hidden', !(matchesTab && matchesKeyword));
    });
  }

  function openScreen(targetId) {
    if (!targetId) return;

    screens.forEach((screen) => {
      screen.classList.toggle('hidden', screen.id !== targetId);
    });

    navBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.target === targetId);
    });
  }

  function setActiveTab(tabName) {
    currentTab = tabName || 'all';
    tabBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === currentTab);
    });
    filterPosts();
  }

  function comeBackHome() {
    openScreen('homeScreen');
    if (searchInput) searchInput.value = '';
    setActiveTab('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (logoEl) {
    logoEl.addEventListener('click', comeBackHome);
  }

  navBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      openScreen(btn.dataset.target);
    });
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveTab(btn.dataset.tab);
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', filterPosts);
  }
})();
(() => {
  // 어떤 페이지든 로고 영역(.home-logo 또는 t_gather_text_logo.png 이미지) 클릭 감지
  document.addEventListener('click', (e) => {
    const logoTarget = e.target.closest('.home-logo, .header-logo, .logo, img[src*="t_gather_text_logo"]');
    if (!logoTarget) return;

    const isHomePage = window.location.pathname.endsWith('home.html');

    if (!isHomePage) {
      // 지도, 채팅, 마이페이지, 글쓰기 등 다른 페이지에 있다면 home.html로 즉시 이동
      window.location.href = 'home.html';
      return;
    }

    // 이미 home.html에 있는 상태라면 홈 초기 상태로 리셋
    const searchInput = document.getElementById('homeSearchInput');
    if (searchInput && searchInput.value !== '') {
      searchInput.value = '';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const allTab = document.querySelector('.home-tab[data-filter="all"]');
    if (allTab) {
      allTab.click();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
})();