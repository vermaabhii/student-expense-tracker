/**
 * dashboard.js — Powers dashboard.html: KPI cards, budget alerts,
 * Chart.js monthly overview & category breakdown, and recent transactions.
 */
(function (global) {
  'use strict';

  let overviewChart = null;
  let categoryChart = null;

  function getChartColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      text: isDark ? '#cbd5e1' : '#475569',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)',
      surface: isDark ? '#111827' : '#ffffff'
    };
  }

  function renderKPIs() {
    const transactions = global.ExpenseData.getTransactions();
    const totals = global.ExpenseData.calculateTotals(transactions);
    const curMonth = global.ExpenseData.getCurrentMonthISO();
    const monthly = global.ExpenseData.getMonthlySummary(curMonth, transactions);
    const fmt = global.ExpenseData.formatCurrency;

    document.getElementById('dashboard-subtitle').textContent =
      `Overview for ${global.ExpenseData.formatMonthLabel(curMonth)} & all-time activity`;

    document.getElementById('kpi-balance').textContent = fmt(totals.balance);
    document.getElementById('kpi-tx-count').textContent =
      `${transactions.length} ${transactions.length === 1 ? 'record' : 'records'}`;

    document.getElementById('kpi-income').textContent = fmt(totals.totalIncome);
    document.getElementById('kpi-month-income').textContent = fmt(monthly.income);

    document.getElementById('kpi-expenses').textContent = fmt(totals.totalExpenses);
    document.getElementById('kpi-month-expenses').textContent = fmt(monthly.expenses);

    const budget = monthly.overallBudget;
    document.getElementById('kpi-budget-limit').textContent =
      budget.limit > 0 ? fmt(budget.limit) : 'Not set';

    const pctClamped = Math.min(100, Math.max(0, budget.percentage));
    const bar = document.getElementById('kpi-budget-bar');
    bar.style.width = `${budget.limit > 0 ? pctClamped : 0}%`;
    bar.className = 'progress-fill';
    if (budget.status === 'exceeded') bar.classList.add('is-exceeded');
    else if (budget.status === 'warning') bar.classList.add('is-warning');
    else bar.classList.add('is-healthy');

    const remEl = document.getElementById('kpi-budget-remaining');
    const pctEl = document.getElementById('kpi-budget-pct');

    if (budget.limit === 0) {
      remEl.textContent = 'Set a monthly target';
      pctEl.textContent = 'Unset';
      pctEl.className = 'badge badge-neutral';
    } else if (budget.remaining < 0) {
      remEl.textContent = `${fmt(Math.abs(budget.remaining))} over`;
      pctEl.textContent = `${budget.percentage}%`;
      pctEl.className = 'badge badge-danger';
    } else {
      remEl.textContent = `${fmt(budget.remaining)} left`;
      pctEl.textContent = `${budget.percentage}%`;
      pctEl.className =
        budget.status === 'warning' ? 'badge badge-warning' : 'badge badge-healthy';
    }

    renderBudgetAlert(monthly);
  }

  function renderBudgetAlert(monthly) {
    const alertEl = document.getElementById('dashboard-budget-alert');
    if (!alertEl) return;

    const { limit, spent, remaining, percentage, status } = monthly.overallBudget;
    const fmt = global.ExpenseData.formatCurrency;
    const warnedCategories = monthly.categories.filter(
      (c) => c.limit > 0 && (c.status === 'warning' || c.status === 'exceeded')
    );

    if (limit > 0 && status === 'exceeded') {
      alertEl.className = 'alert-banner alert-banner-danger';
      alertEl.innerHTML = `
        <div class="alert-banner-content">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <span><strong>Monthly Budget Exceeded:</strong> You have spent ${fmt(spent)} against your ${fmt(limit)} limit (${percentage}% — ${fmt(Math.abs(remaining))} over).</span>
        </div>
        <a href="budget.html" class="btn btn-secondary btn-sm">Review Budgets</a>
      `;
      alertEl.hidden = false;
    } else if (limit > 0 && status === 'warning') {
      alertEl.className = 'alert-banner alert-banner-warning';
      alertEl.innerHTML = `
        <div class="alert-banner-content">
          <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
          <span><strong>Budget Warning (${percentage}% used):</strong> You have spent ${fmt(spent)} of your ${fmt(limit)} monthly budget (${fmt(remaining)} remaining).</span>
        </div>
        <a href="budget.html" class="btn btn-secondary btn-sm">View Budgets</a>
      `;
      alertEl.hidden = false;
    } else if (warnedCategories.length > 0) {
      const names = warnedCategories.map((c) => `${c.category} (${c.percentage}%)`).join(', ');
      alertEl.className = 'alert-banner alert-banner-warning';
      alertEl.innerHTML = `
        <div class="alert-banner-content">
          <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
          <span><strong>Category Alert:</strong> Spending is high in ${global.ExpenseData.escapeHTML(names)}.</span>
        </div>
        <a href="budget.html" class="btn btn-secondary btn-sm">Inspect Limits</a>
      `;
      alertEl.hidden = false;
    } else {
      alertEl.hidden = true;
      alertEl.innerHTML = '';
    }
  }

  function renderCharts() {
    const transactions = global.ExpenseData.getTransactions();
    const curMonth = global.ExpenseData.getCurrentMonthISO();
    const history = global.ExpenseData.getMonthlyHistory(6, curMonth, transactions);
    const hasHistory = history.some((m) => m.income > 0 || m.expenses > 0);

    const overviewWrap = document.getElementById('overview-chart-wrap');
    const overviewEmpty = document.getElementById('overview-chart-empty');
    overviewWrap.hidden = !hasHistory;
    overviewEmpty.hidden = hasHistory;

    const curMonthBreakdown = global.ExpenseData.getCategoryBreakdown('expense', curMonth, transactions);
    const breakdown = curMonthBreakdown.length > 0
      ? curMonthBreakdown
      : global.ExpenseData.getCategoryBreakdown('expense', null, transactions);

    document.getElementById('breakdown-subtitle').textContent =
      curMonthBreakdown.length > 0
        ? `${global.ExpenseData.formatMonthLabel(curMonth)} expense distribution`
        : 'All-time expense distribution';

    const catWrap = document.getElementById('category-chart-wrap');
    const catEmpty = document.getElementById('category-chart-empty');
    const hasExpenses = breakdown.length > 0;
    catWrap.hidden = !hasExpenses;
    catEmpty.hidden = hasExpenses;

    if (typeof global.Chart === 'undefined') return;
    const colors = getChartColors();

    if (overviewChart) {
      overviewChart.destroy();
      overviewChart = null;
    }
    if (hasHistory) {
      const ctx1 = document.getElementById('dashboard-overview-chart').getContext('2d');
      overviewChart = new global.Chart(ctx1, {
        type: 'bar',
        data: {
          labels: history.map((m) => m.label),
          datasets: [
            {
              label: 'Income',
              data: history.map((m) => m.income),
              backgroundColor: 'rgba(5, 150, 105, 0.82)',
              borderRadius: 6,
              maxBarThickness: 28
            },
            {
              label: 'Expenses',
              data: history.map((m) => m.expenses),
              backgroundColor: 'rgba(124, 58, 237, 0.85)',
              borderRadius: 6,
              maxBarThickness: 28
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              labels: { color: colors.text, usePointStyle: true, boxWidth: 8 }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${global.ExpenseData.formatCurrency(ctx.parsed.y)}`
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: colors.text }
            },
            y: {
              beginAtZero: true,
              grid: { color: colors.grid },
              ticks: {
                color: colors.text,
                callback: (val) => global.ExpenseData.formatCurrency(val)
              }
            }
          }
        }
      });
    }

    if (categoryChart) {
      categoryChart.destroy();
      categoryChart = null;
    }
    if (hasExpenses) {
      const ctx2 = document.getElementById('dashboard-category-chart').getContext('2d');
      categoryChart = new global.Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: breakdown.map((b) => b.category),
          datasets: [
            {
              data: breakdown.map((b) => b.total),
              backgroundColor: breakdown.map((b) => b.color),
              borderColor: colors.surface,
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: colors.text, usePointStyle: true, boxWidth: 8, padding: 14 }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const item = breakdown[ctx.dataIndex];
                  return `${item.category}: ${global.ExpenseData.formatCurrency(item.total)} (${item.percentage}%)`;
                }
              }
            }
          }
        }
      });
    }
  }

  function renderRecentTransactions() {
    const listEl = document.getElementById('recent-transactions-list');
    const emptyEl = document.getElementById('recent-transactions-empty');
    const transactions = global.ExpenseData.getTransactions().slice(0, 6);

    if (transactions.length === 0) {
      listEl.innerHTML = '';
      listEl.hidden = true;
      emptyEl.hidden = false;
      return;
    }

    listEl.hidden = false;
    emptyEl.hidden = true;
    const esc = global.ExpenseData.escapeHTML;

    listEl.innerHTML = transactions
      .map((tx) => {
        const meta = global.ExpenseData.CATEGORY_META[tx.category] || global.ExpenseData.CATEGORY_META.Other;
        const isIncome = tx.type === 'income';
        const sign = isIncome ? '+' : '-';
        const sampleTag = tx.isSample
          ? '<span class="badge badge-sample">Sample</span>'
          : '';

        return `
          <div class="tx-row">
            <div class="tx-left">
              <div class="cat-icon" style="background: ${meta.bg}; color: ${meta.color};">
                <i class="fa-solid ${meta.icon}" aria-hidden="true"></i>
              </div>
              <div class="tx-info">
                <div class="tx-desc-line">
                  <span class="tx-desc">${esc(tx.description)}</span>
                  ${sampleTag}
                </div>
                <div class="tx-meta">
                  <span>${esc(tx.category)}</span>
                  <span aria-hidden="true">•</span>
                  <span>${global.ExpenseData.formatDate(tx.date)}</span>
                </div>
              </div>
            </div>
            <div class="tx-amount tabular-nums ${isIncome ? 'is-income' : 'is-expense'}">
              ${sign}${global.ExpenseData.formatCurrency(tx.amount)}
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderKPIs();
    renderCharts();
    renderRecentTransactions();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const user = global.Auth.requireAuth();
    if (!user) return;

    global.AppUI.initShell('dashboard');
    renderAll();

    const restoreBtn = document.getElementById('dashboard-restore-sample');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', () => {
        global.ExpenseData.resetSampleData();
        renderAll();
        global.AppUI.showToast('Sample student transactions restored.', 'success');
      });
    }

    global.addEventListener('themechange', () => {
      renderCharts();
    });
  });
})(window);
