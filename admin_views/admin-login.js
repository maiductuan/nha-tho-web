/**
 * @fileoverview Admin login page controller for Nhà Thờ Công Giáo Việt Nam 3D.
 * Handles credential validation, password visibility toggling, session expiry notices,
 * and authenticated session bootstrap against `/api/admin/login`.
 */

const LOGIN_API_ENDPOINT = '/api/admin/login';
const ADMIN_DASHBOARD_PATH = '/admin';
const EXPIRED_REASON_CODE = 'expired';
const EXPIRED_SESSION_MESSAGE = 'Phiên đăng nhập Admin đã hết hạn. Vui lòng đăng nhập lại.';
const EMPTY_CREDENTIALS_MESSAGE = 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.';
const DEFAULT_LOGIN_FAILURE_MESSAGE = 'Đăng nhập không thành công.';
const LOGIN_BTN_LOADING_TEXT = '⏳ Đang xác thực...';
const LOGIN_BTN_DEFAULT_TEXT = '🔐 Đăng Nhập Quản Trị';

/**
 * Queries and returns all DOM elements required by the admin login form.
 * @returns {Record<string, HTMLElement | null>} Dictionary of login page DOM elements.
 */
function getLoginElements() {
  return {
    form: document.getElementById('login-form'),
    inpUser: document.getElementById('inp-username'),
    inpPass: document.getElementById('inp-password'),
    inpRemember: document.getElementById('inp-remember'),
    btnToggle: document.getElementById('btn-toggle-pwd'),
    btnLogin: document.getElementById('btn-login'),
    alertBox: document.getElementById('login-alert')
  };
}

/**
 * Displays an error alert banner inside the login card.
 * @param {HTMLElement | null} alertBox - Target alert container element.
 * @param {string} message - Human-readable Vietnamese error message.
 * @returns {void}
 */
function showLoginError(alertBox, message) {
  if (!alertBox) return;
  alertBox.textContent = message;
  alertBox.classList.add('is-visible');
}

/**
 * Hides and clears the login error alert banner.
 * @param {HTMLElement | null} alertBox - Target alert container element.
 * @returns {void}
 */
function clearLoginError(alertBox) {
  if (!alertBox) return;
  alertBox.textContent = '';
  alertBox.classList.remove('is-visible');
}

/**
 * Updates the submit button disabled state and label during authentication requests.
 * @param {HTMLButtonElement | null} btnLogin - Login submit button element.
 * @param {boolean} isSubmitting - Whether an authentication request is in flight.
 * @returns {void}
 */
function setLoginButtonLoading(btnLogin, isSubmitting) {
  if (!btnLogin) return;
  btnLogin.disabled = isSubmitting;
  btnLogin.textContent = isSubmitting ? LOGIN_BTN_LOADING_TEXT : LOGIN_BTN_DEFAULT_TEXT;
}

/**
 * Toggles password input type between masked password and plain text.
 * @param {HTMLInputElement | null} inpPass - Password input element.
 * @param {HTMLElement | null} btnToggle - Toggle button element.
 * @returns {void}
 */
function togglePasswordVisibility(inpPass, btnToggle) {
  if (!inpPass || !btnToggle) return;
  const isPasswordMode = inpPass.type === 'password';
  inpPass.type = isPasswordMode ? 'text' : 'password';
  btnToggle.textContent = isPasswordMode ? 'Ẩn' : 'Hiện';
}

/**
 * Sends the login POST request to the server and parses the JSON response.
 * @param {string} username - Trimmed admin username.
 * @param {string} password - Raw admin password.
 * @param {boolean} rememberMe - Whether to persist the session cookie longer.
 * @returns {Promise<{ ok: boolean, errorMessage: string }>} Normalized login outcome.
 */
async function submitAdminCredentials(username, password, rememberMe) {
  const res = await fetch(LOGIN_API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ username, password, rememberMe })
  });
  const payload = await res.json().catch(() => ({}));
  const isSuccess = Boolean(res.ok && payload && payload.ok);
  const errorMessage = (payload && payload.error) || DEFAULT_LOGIN_FAILURE_MESSAGE;
  return { ok: isSuccess, errorMessage };
}

/**
 * Handles the login form submit event and redirects on success.
 * @param {SubmitEvent} event - Form submit event.
 * @param {Record<string, any>} els - Login DOM element references.
 * @returns {Promise<void>}
 */
async function handleLoginFormSubmit(event, els) {
  event.preventDefault();
  clearLoginError(els.alertBox);

  const username = els.inpUser ? els.inpUser.value.trim() : '';
  const password = els.inpPass ? els.inpPass.value : '';
  if (!username || !password) {
    showLoginError(els.alertBox, EMPTY_CREDENTIALS_MESSAGE);
    return;
  }

  setLoginButtonLoading(els.btnLogin, true);
  try {
    const rememberMe = Boolean(els.inpRemember && els.inpRemember.checked);
    const result = await submitAdminCredentials(username, password, rememberMe);
    if (!result.ok) {
      showLoginError(els.alertBox, result.errorMessage);
      setLoginButtonLoading(els.btnLogin, false);
      return;
    }
    window.location.replace(ADMIN_DASHBOARD_PATH);
  } catch (err) {
    const detail = err && err.message ? err.message : String(err);
    showLoginError(els.alertBox, `Không thể kết nối tới máy chủ: ${detail}`);
    setLoginButtonLoading(els.btnLogin, false);
  }
}

/**
 * Initializes event listeners and query-param alerts for the admin login screen.
 * @returns {void}
 */
function initAdminLoginPage() {
  const els = getLoginElements();
  const searchParams = new URLSearchParams(window.location.search);
  if (searchParams.get('reason') === EXPIRED_REASON_CODE) {
    showLoginError(els.alertBox, EXPIRED_SESSION_MESSAGE);
  }
  if (els.btnToggle) {
    els.btnToggle.addEventListener('click', () => {
      togglePasswordVisibility(els.inpPass, els.btnToggle);
    });
  }
  if (els.form) {
    els.form.addEventListener('submit', (event) => {
      handleLoginFormSubmit(event, els);
    });
  }
}

initAdminLoginPage();
