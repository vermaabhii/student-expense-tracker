/**
 * budget.js — Powers budget.html: overall monthly budget, category spending limits,
 * dynamic progress bars, and 80% / 100% overspending warnings.
 */
(function (global) {
  'use strict';

  function renderBudgetPage() {
    const monthSelect = document.getElementById('budget-month-select');
    const selectedMonth = monthSelect.value || global.ExpenseData.getCurrentMonthISO();
    const summary = global.ExpenseData.getMonthlySummary(selectedMonth);
    const fmt = global.ExpenseData.formatCurrency;
    const esc = global.ExpenseData.escapeHTML;
    const sym = global.ExpenseData.getCurrencySymbol();

    document.querySelectorAll('[data-currency-symbol]').forEach((el) => {
      el.textContent = sym;
    });

    // Overall section
    const ob = summary.overallBudget;
    document.getElementById('overall-budget-subtitle').textContent =
      `Spending summary for ${global.ExpenseData.formatMonthLabel(selectedMonth)}`;
    document.getElementById('overall-spent').textContent = fmt(ob.spent);
    document.getElementById('overall-budget-input').value = ob.limit;

    const remEl = document.getElementById('overall-remaining');
    if (ob.limit === 0) {
      remEl.textContent = 'No limit';
      remEl.style.color = 'var(--text-muted)';
    } else if (ob.remaining < 0) {
      remEl.textContent = `-${fmt(Math.abs(ob.remaining))}`;
      remEl.style.color = 'var(--danger)';
    } else {
      remEl.textContent = fmt(ob.remaining);
      remEl.style.color = 'var(--income)';
    }

    document.getElementById('overall-pct').textContent = ob.limit > 0 ? `${ob.percentage}%` : '—';

    const bar = document.getElementById('overall-progress-bar');
    bar.style.width = `${ob.limit > 0 ? Math.min(100, ob.percentage) : 0}%`;
    bar.className = 'progress-fill';

    const badge = document.getElementById('overall-status-badge');
    const alertBanner = document.getElementById('budget-alert-banner');

    if (ob.limit === 0) {
      bar.classList.add('is-healthy');
      badge.className = 'badge badge-neutral';
      badge.textContent = 'No Limit Set';
      alertBanner.hidden = true;
    } else if (ob.status === 'exceeded') {
      bar.classList.add('is-exceeded');
      badge.className = 'badge badge-danger';
      badge.textContent = 'Exceeded';
      alertBanner.className = 'alert-banner alert-banner-danger';
      alertBanner.innerHTML = `
        <div class="alert-banner-content">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <span><strong>Limit Exceeded:</strong> Spending in ${global.ExpenseData.formatMonthLabel(selectedMonth)} (${fmt(ob.spent)}) has exceeded your ${fmt(ob.limit)} monthly budget by ${fmt(Math.abs(ob.remaining))}.</span>
        </div>
      `;
      alertBanner.hidden = false;
    } else if (ob.status === 'warning') {
      bar.classList.add('is-warning');
      badge.className = 'badge badge-warning';
      badge.textContent = `${ob.percentage}% Used`;
      alertBanner.className = 'alert-banner alert-banner-warning';
      alertBanner.innerHTML = `
        <div class="alert-banner-content">
          <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
          <span><strong>Approaching Budget Limit:</strong> You have used ${ob.percentage}% (${fmt(ob.spent)}) of your ${fmt(ob.limit)} monthly budget. Only ${fmt(ob.remaining)} remains.</span>
        </div>
      `;
      alertBanner.hidden = false;
    } else {
      bar.classList.add('is-healthy');
      badge.className = 'badge badge-healthy';
      badge.textContent = 'On Track';
      alertBanner.hidden = true;
    }

    // Category cards
    const grid = document.getElementById('category-budgets-grid');
    grid.innerHTML = summary.categories
      .map((cat) => {
        let statusBadge = '<span class="badge badge-neutral">No limit</span>';
        let fillClass = 'is-healthy';
        let pctWidth = 0;
        let remText = 'Set a limit below';

        if (cat.limit > 0) {
          pctWidth = Math.min(100, cat.percentage);
          if (cat.status === 'exceeded') {
            statusBadge = `<span class="badge badge-danger"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ${cat.percentage}% Over</span>`;
            fillClass = 'is-exceeded';
            remText = `${fmt(Math.abs(cat.remaining))} over limit`;
          } else if (cat.status === 'warning') {
            statusBadge = `<span class="badge badge-warning"><i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i> ${cat.percentage}% Used</span>`;
            fillClass = 'is-warning';
            remText = `${fmt(cat.remaining)} left`;
          } else {
            statusBadge = `<span class="badge badge-healthy">${cat.percentage}% Used</span>`;
            fillClass = 'is-healthy';
            remText = `${fmt(cat.remaining)} left`;
          }
        }

        const safeCat = esc(cat.category);
        return `
          <article class="budget-cat-card">
            <div class="budget-cat-top">
              <div class="budget-cat-title">
                <div class="cat-icon" style="background: ${cat.meta.bg}; color: ${cat.meta.color}; width: 34px; height: 34px; font-size: 0.85rem;">
                  <i class="fa-solid ${cat.meta.icon}" aria-hidden="true"></i>
                </div>
                <span>${safeCat}</span>
              </div>
              ${statusBadge}
            </div>

            <div class="budget-cat-stats">
              <span>Spent: <strong class="tabular-nums">${fmt(cat.spent)}</strong></span>
              <span class="tabular-nums">${remText}</span>
            </div>

            <div class="progress-track progress-track-sm">
              <div class="progress-fill ${fillClass}" style="width: ${pctWidth}%;"></div>
            </div>

            <div class="form-group">
              <label for="cat-limit-${safeCat}" class="field-hint">Monthly limit</label>
              <div class="input-with-prefix">
                <span class="input-prefix">${esc(sym)}</span>
                <input
                  type="number"
                  id="cat-limit-${safeCat}"
                  class="form-control"
                  data-cat-limit="${safeCat}"
                  min="0"
                  step="50"
                  value="${cat.limit}"
                />
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const user = global.Auth.requireAuth();
    if (!user) return;

    global.AppUI.initShell('budget');

    const monthSelect = document.getElementById('budget-month-select');
    const months = global.ExpenseData.getAvailableMonths();
    const curMonth = global.ExpenseData.getCurrentMonthISO();
    monthSelect.innerHTML = months
      .map((m) => `<option value="${m}">${global.ExpenseData.formatMonthLabel(m)}</option>`)
      .join('');
    monthSelect.value = curMonth;
    monthSelect.addEventListener('change', renderBudgetPage);

    const overallForm = document.getElementById('overall-budget-form');
    const overallInput = document.getElementById('overall-budget-input');
    const overallErr = document.getElementById('overall-budget-input-error');

    overallInput.addEventListener('input', () => {
      overallInput.classList.remove('is-invalid');
      overallErr.hidden = true;
    });

    overallForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = global.ExpenseData.saveOverallBudget(overallInput.value);
      if (!res.ok) {
        overallInput.classList.add('is-invalid');
        overallErr.textContent = res.error;
        overallErr.hidden = false;
        return;
      }
      renderBudgetPage();
      global.AppUI.showToast('Overall monthly budget updated.', 'success');
    });

    const catForm = document.getElementById('category-budgets-form');
    catForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const map = {};
      let hasInvalid = false;

      catForm.querySelectorAll('[data-cat-limit]').forEach((input) => {
        const cat = input.getAttribute('data-cat-limit');
        const val = Number(input.value);
        if (!Number.isFinite(val) || val < 0) {
          input.classList.add('is-invalid');
          hasInvalid = true;
        } else {
          input.classList.remove('is-invalid');
          map[cat] = val;
        }
      });

      if (hasInvalid) {
        global.AppUI.showToast('Please enter valid non-negative limits for all categories.', 'error');
        return;
      }

      const res = global.ExpenseData.saveCategoryBudgets(map);
      if (!res.ok) {
        global.AppUI.showToast(res.error || 'Could not save category budgets.', 'error');
        return;
      }

      renderBudgetPage();
      global.AppUI.showToast('Category budget limits saved.', 'success');
    });

    renderBudgetPage();
  });
})(window);
