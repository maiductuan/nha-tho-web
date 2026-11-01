(function () {
  const form = document.getElementById('login-form');
  const inpUser = document.getElementById('inp-username');
  const inpPass = document.getElementById('inp-password');
  const inpRemember = document.getElementById('inp-remember');
  const btnToggle = document.getElementById('btn-toggle-pwd');
  const btnLogin = document.getElementById('btn-login');
  const alertBox = document.getElementById('login-alert');

  function showError(msg) {
    alertBox.textContent = msg;
    alertBox.classList.add('is-visible');
  }

  function clearError() {
    alertBox.textContent = '';
    alertBox.classList.remove('is-visible');
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get('reason') === 'expired') {
    showError('Phiên đăng nhập Admin đã hết hạn. Vui lòng đăng nhập lại.');
  }

  btnToggle.addEventListener('click', () => {
    const isPwd = inpPass.type === 'password';
    inpPass.type = isPwd ? 'text' : 'password';
    btnToggle.textContent = isPwd ? 'Ẩn' : 'Hiện';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const username = inpUser.value.trim();
    const password = inpPass.value;
    if (!username || !password) {
      showError('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.');
      return;
    }

    btnLogin.disabled = true;
    btnLogin.textContent = '⏳ Đang xác thực...';

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          username,
          password,
          rememberMe: inpRemember.checked
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        showError(data.error || 'Đăng nhập không thành công.');
        btnLogin.disabled = false;
        btnLogin.textContent = '🔐 Đăng Nhập Quản Trị';
        return;
      }

      window.location.replace('/admin');
    } catch (err) {
      showError('Không thể kết nối tới máy chủ: ' + (err.message || err));
      btnLogin.disabled = false;
      btnLogin.textContent = '🔐 Đăng Nhập Quản Trị';
    }
  });
})();
