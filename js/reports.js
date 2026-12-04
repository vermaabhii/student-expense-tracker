/**
 * reports.js — Powers reports.html: Pie chart (category-wise expenses),
 * Bar chart (monthly expenses), Doughnut chart (income vs expenses),
 * highest spending category summary, and CSV export.
 */
(function (global) {
  'use strict';

  let pieChart = null;
  let doughnutChart = null;
  let barChart = null;

  function getChartColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      text: isDark ? '#cbd5e1' : '#475569',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)',
      surface: isDark ? '#111827' : '#ffffff'
    };
  }

  function destroyCharts() {
    if (pieChart) {
      pieChart.destroy();
      pieChart = null;
    }
    if (doughnutChart) {
      doughnutChart.destroy();
      doughnutChart = null;
    }
    if (barChart) {
      barChart.destroy();
      barChart = null;
    }
  }

  function renderReports() {
    const periodSelect = document.getElementById('reports-period-select');
    const selectedPeriod = periodSelect.value || 'all';
    const monthFilter = selectedPeriod === 'all' ? null : selectedPeriod;

    const allTx = global.ExpenseData.getTransactions();
    const periodTx = monthFilter
      ? allTx.filter((t) => t.date.startsWith(monthFilter))
      : allTx;

    const totals = global.ExpenseData.calculateTotals(periodTx);
    const breakdown = global.ExpenseData.getCategoryBreakdown('expense', monthFilter, allTx);
    const history = global.ExpenseData.getMonthlyHistory(6, global.ExpenseData.getCurrentMonthISO(), allTx);
    const fmt = global.ExpenseData.formatCurrency;
    const esc = global.ExpenseData.escapeHTML;

    // Insights cards
    const topCat = breakdown[0] || null;
    document.getElementById('insight-top-cat').textContent = topCat ? topCat.category : 'None';
    document.getElementById('insight-top-amt').textContent = topCat ? fmt(topCat.total) : fmt(0);
    document.getElementById('insight-top-pct').textContent = topCat ? `${topCat.percentage}% of spend` : '0%';

    const incomeCount = periodTx.filter((t) => t.type === 'income').length;
    const expenseCount = periodTx.filter((t) => t.type === 'expense').length;

    document.getElementById('insight-income').textContent = fmt(totals.totalIncome);
    document.getElementById('insight-income-count').textContent =
      `${incomeCount} ${incomeCount === 1 ? 'entry' : 'entries'}`;

    document.getElementById('insight-expenses').textContent = fmt(totals.totalExpenses);
    document.getElementById('insight-expense-count').textContent =
      `${expenseCount} ${expenseCount === 1 ? 'entry' : 'entries'}`;

    const savingsRate =
      totals.totalIncome > 0
        ? Math.round(((totals.totalIncome - totals.totalExpenses) / totals.totalIncome) * 1000) / 10
        : 0;
    document.getElementById('insight-savings-rate').textContent = `${savingsRate}%`;
    document.getElementById('insight-net').textContent = fmt(totals.balance);

    // Toggle chart / table empty states
    const hasExpenses = breakdown.length > 0;
    const hasAnyActivity = totals.totalIncome > 0 || totals.totalExpenses > 0;
    const hasMonthlyExpenses = history.some((m) => m.expenses > 0);

    document.getElementById('pie-chart-wrap').hidden = !hasExpenses;
    document.getElementById('pie-chart-empty').hidden = hasExpenses;

    document.getElementById('doughnut-chart-wrap').hidden = !hasAnyActivity;
    document.getElementById('doughnut-chart-empty').hidden = hasAnyActivity;

    document.getElementById('bar-chart-wrap').hidden = !hasMonthlyExpenses;
    document.getElementById('bar-chart-empty').hidden = hasMonthlyExpenses;

    // Summary Table
    const tbody = document.getElementById('reports-category-tbody');
    const tableWrap = document.getElementById('reports-table-wrap');
    const tableEmpty = document.getElementById('reports-table-empty');

    if (!hasExpenses) {
      tbody.innerHTML = '';
      tableWrap.hidden = true;
      tableEmpty.hidden = false;
    } else {
      tableWrap.hidden = false;
      tableEmpty.hidden = true;
      tbody.innerHTML = breakdown
        .map(
          (row) => `
          <tr>
            <td data-label="Category">
              <span class="badge badge-neutral">
                <i class="fa-solid ${row.icon}" style="color: ${row.color};" aria-hidden="true"></i>
                ${esc(row.category)}
              </span>
            </td>
            <td data-label="Transactions" class="text-right num-cell">${row.count}</td>
            <td data-label="Total Spent" class="text-right num-cell" style="font-weight: 700;">${fmt(row.total)}</td>
            <td data-label="Share" class="text-right num-cell">${row.percentage}%</td>
          </tr>
        `
        )
        .join('');
    }

    // Charts
    destroyCharts();
    if (typeof global.Chart === 'undefined') return;
    const colors = getChartColors();

    // 1. Pie Chart — Category-wise Expenses
    if (hasExpenses) {
      const pieCtx = document.getElementById('reports-pie-chart').getContext('2d');
      pieChart = new global.Chart(pieCtx, {
        type: 'pie',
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
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: colors.text, usePointStyle: true, boxWidth: 8, padding: 14 }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const item = breakdown[ctx.dataIndex];
                  return `${item.category}: ${fmt(item.total)} (${item.percentage}%)`;
                }
              }
            }
          }
        }
      });
    }

    // 2. Doughnut Chart — Income vs Expenses
    if (hasAnyActivity) {
      const doughnutCtx = document.getElementById('reports-doughnut-chart').getContext('2d');
      doughnutChart = new global.Chart(doughnutCtx, {
        type: 'doughnut',
        data: {
          labels: ['Income', 'Expenses'],
          datasets: [
            {
              data: [totals.totalIncome, totals.totalExpenses],
              backgroundColor: ['#059669', '#e11d48'],
              borderColor: colors.surface,
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: colors.text, usePointStyle: true, boxWidth: 10, padding: 16 }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.label}: ${fmt(ctx.parsed)}`
              }
            }
          }
        }
      });
    }

    // 3. Bar Chart — Monthly Expenses
    if (hasMonthlyExpenses) {
      const barCtx = document.getElementById('reports-bar-chart').getContext('2d');
      barChart = new global.Chart(barCtx, {
        type: 'bar',
        data: {
          labels: history.map((m) => m.label),
          datasets: [
            {
              label: 'Monthly Expenses',
              data: history.map((m) => m.expenses),
              backgroundColor: '#7c3aed',
              hoverBackgroundColor: '#1e3a8a',
              borderRadius: 8,
              maxBarThickness: 44
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: colors.text, usePointStyle: true }
            },
            tooltip: {
              callbacks: {
                label: (ctx) => `Expenses: ${fmt(ctx.parsed.y)}`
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
                callback: (val) => fmt(val)
              }
            }
          }
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const user = global.Auth.requireAuth();
    if (!user) return;

    global.AppUI.initShell('reports');

    const periodSelect = document.getElementById('reports-period-select');
    const months = global.ExpenseData.getAvailableMonths();
    periodSelect.innerHTML =
      '<option value="all">All Time</option>' +
      months
        .map((m) => `<option value="${m}">${global.ExpenseData.formatMonthLabel(m)}</option>`)
        .join('');
    periodSelect.value = 'all';
    periodSelect.addEventListener('change', renderReports);

    document.getElementById('export-csv-btn').addEventListener('click', () => {
      const selected = periodSelect.value;
      const all = global.ExpenseData.getTransactions();
      const filtered = selected === 'all' ? all : all.filter((t) => t.date.startsWith(selected));
      if (filtered.length === 0) {
        global.AppUI.showToast('No transactions to export for this period.', 'warning');
        return;
      }
      global.ExpenseData.exportTransactionsCSV(filtered);
      global.AppUI.showToast('Transactions exported as CSV.', 'success');
    });

    global.addEventListener('themechange', renderReports);

    renderReports();
  });
})(window);
