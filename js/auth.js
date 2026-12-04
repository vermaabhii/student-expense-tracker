/**
 * auth.js — Simple demonstration account system backed by LocalStorage.
 * NOTE: Client-side LocalStorage auth is for demonstration/learning only and
 * is not production-grade authentication.
 */
(function (global) {
  'use strict';

  const DEMO_USER = {
    id: 'user_demo',
    name: 'Alex Sharma',
    email: 'alex@university.edu',
    password: 'Student@123',
    isDemo: true,
    createdAt: '2026-08-01'
  };

  function getUsers() {
    const users = global.ExpenseData.readStorage(global.ExpenseData.STORAGE_KEYS.USERS, null);
    if (!Array.isArray(users) || users.length === 0) {
      const initial = [{ ...DEMO_USER }];
      global.ExpenseData.writeStorage(global.ExpenseData.STORAGE_KEYS.USERS, initial);
      global.ExpenseData.ensureUserStore(DEMO_USER.id, { withSample: true });
      return initial;
    }
    return users;
  }

  function saveUsers(users) {
    return global.ExpenseData.writeStorage(global.ExpenseData.STORAGE_KEYS.USERS, users);
  }

  function getSession() {
    const raw = global.ExpenseData.readStorage(global.ExpenseData.STORAGE_KEYS.SESSION, null);
    if (!raw || typeof raw !== 'object') {
      // First-time visit: auto-start demo session so dashboard works immediately
      const users = getUsers();
      const first = users[0] || DEMO_USER;
      const initialSession = { userId: first.id, loggedOut: false };
      global.ExpenseData.writeStorage(global.ExpenseData.STORAGE_KEYS.SESSION, initialSession);
      return initialSession;
    }
    return raw;
  }

  function setSession(userId, loggedOut = false) {
    return global.ExpenseData.writeStorage(global.ExpenseData.STORAGE_KEYS.SESSION, {
      userId,
      loggedOut
    });
  }

  function getCurrentUser() {
    const session = getSession();
    if (session.loggedOut || !session.userId) return null;
    const users = getUsers();
    return users.find((u) => u.id === session.userId) || null;
  }

  function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
      global.location.replace('login.html');
      return null;
    }
    global.ExpenseData.ensureUserStore(user.id, { withSample: user.isDemo });
    return user;
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
  }

  function registerUser({ name, email, password, confirmPassword, loadSample = true }) {
    const errors = {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const pass = String(password || '');
    const confirm = String(confirmPassword || '');

    if (cleanName.length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (!isValidEmail(cleanEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (pass.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    } else if (!/[A-Za-z]/.test(pass) || !/\d/.test(pass)) {
      errors.password = 'Password must include at least one letter and one number.';
    }
    if (confirm !== pass) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    const users = getUsers();
    if (!errors.email && users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      errors.email = 'An account with this email already exists.';
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const newUser = {
      id: `user_${Date.now().toString(36)}`,
      name: cleanName,
      email: cleanEmail,
      password: pass,
      isDemo: false,
      createdAt: global.ExpenseData.getTodayISO()
    };

    users.push(newUser);
    saveUsers(users);
    global.ExpenseData.ensureUserStore(newUser.id, { withSample: Boolean(loadSample) });
    setSession(newUser.id, false);
    return { ok: true, user: newUser };
  }

  function loginUser({ email, password }) {
    const errors = {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const pass = String(password || '');

    if (!isValidEmail(cleanEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!pass) {
      errors.password = 'Enter your password.';
    }
    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const users = getUsers();
    const found = users.find((u) => u.email.toLowerCase() === cleanEmail && u.password === pass);
    if (!found) {
      return {
        ok: false,
        errors: { form: 'Invalid email or password. Try the demo account or register a new one.' }
      };
    }

    global.ExpenseData.ensureUserStore(found.id, { withSample: found.isDemo });
    setSession(found.id, false);
    return { ok: true, user: found };
  }

  function loginDemoUser() {
    const users = getUsers();
    let demo = users.find((u) => u.id === DEMO_USER.id);
    if (!demo) {
      demo = { ...DEMO_USER };
      users.unshift(demo);
      saveUsers(users);
    }
    global.ExpenseData.ensureUserStore(demo.id, { withSample: true });
    setSession(demo.id, false);
    return demo;
  }

  function logoutUser() {
    setSession(null, true);
    global.location.href = 'login.html';
  }

  function updateDisplayName(newName) {
    const clean = String(newName || '').trim();
    if (clean.length < 2) {
      return { ok: false, error: 'Display name must be at least 2 characters.' };
    }
    if (clean.length > 60) {
      return { ok: false, error: 'Display name must be 60 characters or fewer.' };
    }

    const current = getCurrentUser();
    if (!current) {
      return { ok: false, error: 'No active user session.' };
    }

    const users = getUsers();
    const idx = users.findIndex((u) => u.id === current.id);
    if (idx === -1) return { ok: false, error: 'User account not found.' };

    users[idx].name = clean;
    saveUsers(users);
    return { ok: true, user: users[idx] };
  }

  /* -------------------- Page Bindings (Login / Register / Landing) -------------------- */

  function showFieldError(fieldId, message) {
    const input = document.getElementById(fieldId);
    const errEl = document.getElementById(`${fieldId}-error`);
    if (input) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      input.classList.toggle('is-invalid', Boolean(message));
    }
    if (errEl) {
      errEl.textContent = message || '';
      errEl.hidden = !message;
    }
  }

  function wirePasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-toggle-password');
        const input = document.getElementById(targetId);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        const icon = btn.querySelector('i');
        if (icon) {
          icon.className = showing ? 'fa-regular fa-eye' : 'fa-regular fa-eye-slash';
        }
        btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
      });
    });
  }

  function initLoginPage() {
    const form = document.getElementById('login-form');
    if (!form) return;

    global.ExpenseData.applyTheme();
    wirePasswordToggles();

    const formAlert = document.getElementById('login-form-alert');
    const demoBtn = document.getElementById('demo-login-btn');

    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        loginDemoUser();
        global.location.href = 'dashboard.html';
      });
    }

    ['login-email', 'login-password'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => {
          showFieldError(id, '');
          if (formAlert) formAlert.hidden = true;
        });
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;

      showFieldError('login-email', '');
      showFieldError('login-password', '');
      if (formAlert) formAlert.hidden = true;

      const res = loginUser({ email, password });
      if (!res.ok) {
        if (res.errors.email) showFieldError('login-email', res.errors.email);
        if (res.errors.password) showFieldError('login-password', res.errors.password);
        if (res.errors.form && formAlert) {
          formAlert.textContent = res.errors.form;
          formAlert.hidden = false;
        }
        return;
      }

      global.location.href = 'dashboard.html';
    });
  }

  function initRegisterPage() {
    const form = document.getElementById('register-form');
    if (!form) return;

    global.ExpenseData.applyTheme();
    wirePasswordToggles();

    const fieldMap = {
      name: 'reg-name',
      email: 'reg-email',
      password: 'reg-password',
      confirmPassword: 'reg-confirm-password'
    };

    Object.values(fieldMap).forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', () => showFieldError(id, ''));
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      Object.values(fieldMap).forEach((id) => showFieldError(id, ''));

      const payload = {
        name: document.getElementById('reg-name').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        confirmPassword: document.getElementById('reg-confirm-password').value,
        loadSample: document.getElementById('reg-load-sample')?.checked ?? true
      };

      const res = registerUser(payload);
      if (!res.ok) {
        Object.entries(res.errors).forEach(([key, msg]) => {
          if (fieldMap[key]) showFieldError(fieldMap[key], msg);
        });
        return;
      }

      global.location.href = 'dashboard.html';
    });
  }

  function initLandingPage() {
    const demoTriggers = document.querySelectorAll('[data-action="launch-demo"]');
    const sessionBanner = document.getElementById('landing-session-banner');
    const sessionName = document.getElementById('landing-session-name');
    if (demoTriggers.length === 0 && !sessionBanner) return;

    global.ExpenseData.applyTheme();

    const user = getCurrentUser();
    if (user && sessionBanner && sessionName) {
      sessionName.textContent = user.name;
      sessionBanner.hidden = false;
    }

    demoTriggers.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        loginDemoUser();
        global.location.href = 'dashboard.html';
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initLoginPage();
    initRegisterPage();
    initLandingPage();
  });

  global.Auth = {
    DEMO_USER,
    getUsers,
    getCurrentUser,
    requireAuth,
    registerUser,
    loginUser,
    loginDemoUser,
    logoutUser,
    updateDisplayName
  };
})(window);
