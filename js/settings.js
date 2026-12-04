/**
 * settings.js — Powers settings.html: profile details, display name update,
 * currency preference, light/dark theme toggle, sample data reset, and clear data.
 */
(function (global) {
  'use strict';

  function updateRecordCounts() {
    const txs = global.ExpenseData.getTransactions();
    const sampleCount = txs.filter((t) => t.isSample).length;
    const customCount = txs.length - sampleCount;

    document.getElementById('settings-total-count').textContent = txs.length;
    document.getElementById('settings-sample-count').textContent = sampleCount;
    document.getElementById('settings-user-count').textContent = customCount;
  }

  function updateThemeButtons() {
    const activeTheme = global.ExpenseData.getPreferences().theme;
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      const choice = btn.getAttribute('data-theme-choice');
      btn.classList.toggle('is-active', choice === activeTheme);
      btn.setAttribute('aria-pressed', choice === activeTheme ? 'true' : 'false');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const user = global.Auth.requireAuth();
    if (!user) return;

    global.AppUI.initShell('settings');

    // Profile info
    const badge = document.getElementById('settings-account-badge');
    if (badge) {
      badge.textContent = user.isDemo ? 'Demo Student' : 'Registered Student';
      badge.className = user.isDemo ? 'badge badge-sample' : 'badge badge-healthy';
    }
    const joinedEl = document.getElementById('settings-joined-at');
    if (joinedEl) {
      joinedEl.textContent = `Account created: ${global.ExpenseData.formatDate(user.createdAt)}`;
    }

    const nameInput = document.getElementById('settings-display-name');
    const nameErr = document.getElementById('settings-display-name-error');
    const nameForm = document.getElementById('profile-name-form');
    nameInput.value = user.name;

    nameInput.addEventListener('input', () => {
      nameInput.classList.remove('is-invalid');
      nameErr.hidden = true;
    });

    nameForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = global.Auth.updateDisplayName(nameInput.value);
      if (!res.ok) {
        nameInput.classList.add('is-invalid');
        nameErr.textContent = res.error;
        nameErr.hidden = false;
        return;
      }
      global.AppUI.initShell('settings');
      global.AppUI.showToast('Display name updated.', 'success');
    });

    // Currency selector
    const currencySelect = document.getElementById('settings-currency');
    const currencies = global.ExpenseData.CURRENCIES;
    currencySelect.innerHTML = Object.values(currencies)
      .map((c) => `<option value="${c.code}">${c.label}</option>`)
      .join('');
    currencySelect.value = global.ExpenseData.getPreferences().currency;

    currencySelect.addEventListener('change', () => {
      global.ExpenseData.savePreferences({ currency: currencySelect.value });
      global.AppUI.showToast(`Currency set to ${currencySelect.value}.`, 'success');
    });

    // Theme buttons
    updateThemeButtons();
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const theme = btn.getAttribute('data-theme-choice');
        global.ExpenseData.savePreferences({ theme });
        updateThemeButtons();
        // Sync topbar icon
        document.querySelectorAll('[data-action="toggle-theme"] i').forEach((icon) => {
          icon.className = theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
        });
        global.AppUI.showToast(`${theme === 'dark' ? 'Dark' : 'Light'} mode enabled.`, 'info');
      });
    });

    global.addEventListener('themechange', updateThemeButtons);

    // Reset sample data
    document.getElementById('reset-sample-btn').addEventListener('click', async () => {
      const ok = await global.AppUI.confirmDialog({
        title: 'Reset sample data?',
        message: 'This will restore all default student sample transactions and default monthly budgets while keeping transactions you added.',
        confirmText: 'Reset Sample Data',
        danger: false
      });
      if (ok) {
        global.ExpenseData.resetSampleData();
        updateRecordCounts();
        global.AppUI.showToast('Sample data restored.', 'success');
      }
    });

    // Clear all transaction data
    document.getElementById('clear-data-btn').addEventListener('click', async () => {
      const ok = await global.AppUI.confirmDialog({
        title: 'Clear all transactions?',
        message: 'Are you sure you want to permanently delete all transactions (both sample and personal records)? This cannot be undone.',
        confirmText: 'Clear All Data',
        danger: true
      });
      if (ok) {
        global.ExpenseData.clearAllTransactions();
        updateRecordCounts();
        global.AppUI.showToast('All transaction data cleared.', 'info');
      }
    });

    updateRecordCounts();
  });
})(window);
