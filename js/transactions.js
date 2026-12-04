/**
 * transactions.js — Powers both transactions.html (history, search, filters, sort,
 * edit dialog, delete confirmation) and add-transaction.html (create & live preview).
 */
(function (global) {
  'use strict';

  function populateCategorySelect(selectEl, type, selectedValue) {
    if (!selectEl) return;
    const cats =
      type === 'income'
        ? global.ExpenseData.INCOME_CATEGORIES
        : global.ExpenseData.EXPENSE_CATEGORIES;

    selectEl.innerHTML = cats
      .map((cat) => `<option value="${global.ExpenseData.escapeHTML(cat)}">${global.ExpenseData.escapeHTML(cat)}</option>`)
      .join('');

    if (selectedValue && cats.includes(selectedValue)) {
      selectEl.value = selectedValue;
    } else if (cats.length > 0) {
      selectEl.value = cats[0];
    }
  }

  function updateCurrencySymbols() {
    const sym = global.ExpenseData.getCurrencySymbol();
    document.querySelectorAll('[data-currency-symbol]').forEach((el) => {
      el.textContent = sym;
    });
  }

  function setFieldError(id, msg) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) {
      input.classList.toggle('is-invalid', Boolean(msg));
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    if (err) {
      err.textContent = msg || '';
      err.hidden = !msg;
    }
  }

  /* ========================================================================
     1. Add Transaction Page (add-transaction.html)
     ======================================================================== */
  function initAddTransactionPage() {
    const form = document.getElementById('add-tx-form');
    if (!form) return;

    global.AppUI.initShell('add-transaction');
    updateCurrencySymbols();

    let currentType = 'expense';
    const typeBtns = form.querySelectorAll('[data-add-type]');
    const amountInput = document.getElementById('tx-amount');
    const categorySelect = document.getElementById('tx-category');
    const descInput = document.getElementById('tx-description');
    const dateInput = document.getElementById('tx-date');
    const saveAnotherBtn = document.getElementById('save-and-another-btn');

    dateInput.value = global.ExpenseData.getTodayISO();
    populateCategorySelect(categorySelect, currentType);

    function setType(nextType, preferredCat) {
      currentType = nextType === 'income' ? 'income' : 'expense';
      typeBtns.forEach((btn) => {
        const active = btn.getAttribute('data-add-type') === currentType;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      populateCategorySelect(categorySelect, currentType, preferredCat);
      updatePreview();
    }

    typeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setType(btn.getAttribute('data-add-type'));
      });
    });

    // Quick preset chips
    document.querySelectorAll('[data-preset-type]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const pType = chip.getAttribute('data-preset-type');
        const pCat = chip.getAttribute('data-preset-cat');
        const pDesc = chip.getAttribute('data-preset-desc');
        const pAmt = chip.getAttribute('data-preset-amt');
        setType(pType, pCat);
        descInput.value = pDesc;
        amountInput.value = pAmt;
        clearAllAddErrors();
        updatePreview();
      });
    });

    function clearAllAddErrors() {
      ['tx-amount', 'tx-category', 'tx-description', 'tx-date'].forEach((id) => setFieldError(id, ''));
    }

    function updatePreview() {
      const transactions = global.ExpenseData.getTransactions();
      const totals = global.ExpenseData.calculateTotals(transactions);
      const curMonth = global.ExpenseData.getCurrentMonthISO();
      const monthly = global.ExpenseData.getMonthlySummary(curMonth, transactions);
      const fmt = global.ExpenseData.formatCurrency;

      const entered = Number(amountInput.value);
      const validAmt = Number.isFinite(entered) && entered > 0 ? entered : 0;

      const projectedBalance =
        currentType === 'income'
          ? global.ExpenseData.roundMoney(totals.balance + validAmt)
          : global.ExpenseData.roundMoney(totals.balance - validAmt);

      document.getElementById('preview-current-balance').textContent = fmt(totals.balance);
      document.getElementById('preview-projected-balance').textContent = fmt(projectedBalance);

      const selectedMonth = (dateInput.value || curMonth).slice(0, 7);
      const isCurrentMonth = selectedMonth === curMonth;
      const limit = monthly.overallBudget.limit;
      const projectedSpent =
        currentType === 'expense' && isCurrentMonth
          ? global.ExpenseData.roundMoney(monthly.overallBudget.spent + validAmt)
          : monthly.overallBudget.spent;

      const pct = limit > 0 ? Math.round((projectedSpent / limit) * 1000) / 10 : 0;
      const pctEl = document.getElementById('preview-budget-pct');
      const barEl = document.getElementById('preview-budget-bar');
      const noteEl = document.getElementById('preview-budget-note');

      pctEl.textContent = limit > 0 ? `${pct}%` : 'No limit';
      barEl.style.width = `${limit > 0 ? Math.min(100, pct) : 0}%`;
      barEl.className = 'progress-fill';
      if (limit > 0 && pct >= 100) {
        barEl.classList.add('is-exceeded');
        noteEl.textContent = `Warning: this puts ${global.ExpenseData.formatMonthLabel(curMonth)} spending over your ${fmt(limit)} limit.`;
      } else if (limit > 0 && pct >= 80) {
        barEl.classList.add('is-warning');
        noteEl.textContent = `Heads up: you'll reach ${pct}% of your ${fmt(limit)} monthly budget.`;
      } else {
        barEl.classList.add('is-healthy');
        noteEl.textContent = limit > 0
          ? `${fmt(Math.max(0, limit - projectedSpent))} remaining of ${fmt(limit)} monthly budget.`
          : 'Set a monthly budget on the Budgets page to track limits.';
      }
    }

    ['input', 'change'].forEach((evt) => {
      amountInput.addEventListener(evt, () => {
        setFieldError('tx-amount', '');
        updatePreview();
      });
      dateInput.addEventListener(evt, () => {
        setFieldError('tx-date', '');
        updatePreview();
      });
    });
    descInput.addEventListener('input', () => setFieldError('tx-description', ''));
    categorySelect.addEventListener('change', () => setFieldError('tx-category', ''));

    function handleSave(redirectAfter) {
      clearAllAddErrors();
      const res = global.ExpenseData.addTransaction({
        type: currentType,
        amount: amountInput.value,
        category: categorySelect.value,
        description: descInput.value,
        date: dateInput.value
      });

      if (!res.ok) {
        if (res.errors.amount) setFieldError('tx-amount', res.errors.amount);
        if (res.errors.category) setFieldError('tx-category', res.errors.category);
        if (res.errors.description) setFieldError('tx-description', res.errors.description);
        if (res.errors.date) setFieldError('tx-date', res.errors.date);
        return false;
      }

      if (redirectAfter) {
        global.location.href = 'transactions.html';
      } else {
        global.AppUI.showToast('Transaction saved! Ready for the next entry.', 'success');
        amountInput.value = '';
        descInput.value = '';
        dateInput.value = global.ExpenseData.getTodayISO();
        updatePreview();
        amountInput.focus();
      }
      return true;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSave(true);
    });

    saveAnotherBtn.addEventListener('click', () => {
      handleSave(false);
    });

    updatePreview();
  }

  /* ========================================================================
     2. Transactions History Page (transactions.html)
     ======================================================================== */
  function initTransactionsPage() {
    const tbody = document.getElementById('transactions-tbody');
    if (!tbody) return;

    global.AppUI.initShell('transactions');
    updateCurrencySymbols();

    const searchInput = document.getElementById('filter-search');
    const typeSelect = document.getElementById('filter-type');
    const catSelect = document.getElementById('filter-category');
    const monthSelect = document.getElementById('filter-month');
    const sortSelect = document.getElementById('filter-sort');
    const resetBtn = document.getElementById('reset-filters-btn');
    const emptyResetBtn = document.getElementById('empty-reset-btn');
    const tableWrap = document.getElementById('transactions-table-wrapper');
    const emptyState = document.getElementById('transactions-empty');

    // Edit Dialog elements
    const editDialog = document.getElementById('edit-tx-dialog');
    const editForm = document.getElementById('edit-tx-form');
    const editIdInput = document.getElementById('edit-tx-id');
    const editAmountInput = document.getElementById('edit-amount');
    const editCatSelect = document.getElementById('edit-category');
    const editDescInput = document.getElementById('edit-description');
    const editDateInput = document.getElementById('edit-date');
    const editTypeBtns = editForm.querySelectorAll('[data-edit-type]');
    let editCurrentType = 'expense';

    function populateFilterOptions() {
      const currentCat = catSelect.value || 'all';
      const allCats = Array.from(
        new Set([...global.ExpenseData.EXPENSE_CATEGORIES, ...global.ExpenseData.INCOME_CATEGORIES])
      );
      catSelect.innerHTML =
        '<option value="all">All Categories</option>' +
        allCats
          .map((c) => `<option value="${global.ExpenseData.escapeHTML(c)}">${global.ExpenseData.escapeHTML(c)}</option>`)
          .join('');
      if (allCats.includes(currentCat)) catSelect.value = currentCat;

      const currentMonth = monthSelect.value || 'all';
      const months = global.ExpenseData.getAvailableMonths();
      monthSelect.innerHTML =
        '<option value="all">All Months</option>' +
        months
          .map((m) => `<option value="${m}">${global.ExpenseData.formatMonthLabel(m)}</option>`)
          .join('');
      if (months.includes(currentMonth)) monthSelect.value = currentMonth;
    }

    function getFilteredTransactions() {
      const all = global.ExpenseData.getTransactions();
      const query = searchInput.value.trim().toLowerCase();
      const type = typeSelect.value;
      const category = catSelect.value;
      const month = monthSelect.value;
      const sort = sortSelect.value;

      const filtered = all.filter((tx) => {
        if (type !== 'all' && tx.type !== type) return false;
        if (category !== 'all' && tx.category !== category) return false;
        if (month !== 'all' && !tx.date.startsWith(month)) return false;
        if (query) {
          const matchDesc = tx.description.toLowerCase().includes(query);
          const matchCat = tx.category.toLowerCase().includes(query);
          if (!matchDesc && !matchCat) return false;
        }
        return true;
      });

      filtered.sort((a, b) => {
        if (sort === 'date-asc') {
          return a.date !== b.date ? a.date.localeCompare(b.date) : (a.createdAt || 0) - (b.createdAt || 0);
        }
        if (sort === 'amount-desc') {
          return b.amount - a.amount;
        }
        if (sort === 'amount-asc') {
          return a.amount - b.amount;
        }
        // date-desc default
        return b.date !== a.date ? b.date.localeCompare(a.date) : (b.createdAt || 0) - (a.createdAt || 0);
      });

      return { filtered, totalCount: all.length };
    }

    function renderTable() {
      populateFilterOptions();
      const { filtered, totalCount } = getFilteredTransactions();
      const totals = global.ExpenseData.calculateTotals(filtered);
      const fmt = global.ExpenseData.formatCurrency;
      const esc = global.ExpenseData.escapeHTML;

      document.getElementById('summary-count').textContent =
        `${filtered.length} ${filtered.length === 1 ? 'record' : 'records'}`;
      document.getElementById('summary-income').textContent = fmt(totals.totalIncome);
      document.getElementById('summary-expenses').textContent = fmt(totals.totalExpenses);
      document.getElementById('summary-net').textContent = fmt(totals.balance);

      if (filtered.length === 0) {
        tbody.innerHTML = '';
        tableWrap.hidden = true;
        emptyState.hidden = false;

        const titleEl = document.getElementById('transactions-empty-title');
        const descEl = document.getElementById('transactions-empty-desc');
        if (totalCount === 0) {
          titleEl.textContent = 'No transactions recorded yet';
          descEl.textContent = 'Add your first income or expense to start tracking your student finances.';
          emptyResetBtn.hidden = true;
        } else {
          titleEl.textContent = 'No matching transactions';
          descEl.textContent = 'No records match your current search or filter settings.';
          emptyResetBtn.hidden = false;
        }
        return;
      }

      tableWrap.hidden = false;
      emptyState.hidden = true;

      tbody.innerHTML = filtered
        .map((tx) => {
          const isIncome = tx.type === 'income';
          const meta = global.ExpenseData.CATEGORY_META[tx.category] || global.ExpenseData.CATEGORY_META.Other;
          const sampleBadge = tx.isSample ? '<span class="badge badge-sample">Sample</span>' : '';

          return `
            <tr>
              <td data-label="Date" class="tabular-nums">${global.ExpenseData.formatDate(tx.date)}</td>
              <td data-label="Description">
                <div class="tx-desc-line">
                  <span style="font-weight: 600;">${esc(tx.description)}</span>
                  ${sampleBadge}
                </div>
              </td>
              <td data-label="Category">
                <span class="badge badge-neutral">
                  <i class="fa-solid ${meta.icon}" style="color: ${meta.color};" aria-hidden="true"></i>
                  ${esc(tx.category)}
                </span>
              </td>
              <td data-label="Type">
                <span class="badge ${isIncome ? 'badge-income' : 'badge-expense'}">
                  ${isIncome ? 'Income' : 'Expense'}
                </span>
              </td>
              <td data-label="Amount" class="text-right num-cell tx-amount ${isIncome ? 'is-income' : 'is-expense'}">
                ${isIncome ? '+' : '-'}${fmt(tx.amount)}
              </td>
              <td data-label="Actions" class="text-right">
                <div class="table-actions">
                  <button
                    type="button"
                    class="icon-btn icon-btn-sm"
                    data-action="edit"
                    data-id="${esc(tx.id)}"
                    aria-label="Edit ${esc(tx.description)}"
                    title="Edit transaction"
                  >
                    <i class="fa-solid fa-pen" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    class="icon-btn icon-btn-sm icon-btn-danger"
                    data-action="delete"
                    data-id="${esc(tx.id)}"
                    aria-label="Delete ${esc(tx.description)}"
                    title="Delete transaction"
                  >
                    <i class="fa-solid fa-trash" aria-hidden="true"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    function setEditType(nextType, preferredCat) {
      editCurrentType = nextType === 'income' ? 'income' : 'expense';
      editTypeBtns.forEach((btn) => {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-edit-type') === editCurrentType ? 'true' : 'false');
      });
      populateCategorySelect(editCatSelect, editCurrentType, preferredCat);
    }

    function openEditModal(id) {
      const tx = global.ExpenseData.getTransactionById(id);
      if (!tx) return;

      ['edit-amount', 'edit-category', 'edit-description', 'edit-date'].forEach((fid) => setFieldError(fid, ''));
      editIdInput.value = tx.id;
      editAmountInput.value = tx.amount;
      editDescInput.value = tx.description;
      editDateInput.value = tx.date;
      setEditType(tx.type, tx.category);
      editDialog.showModal();
    }

    editTypeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setEditType(btn.getAttribute('data-edit-type'));
      });
    });

    document.getElementById('edit-close-btn').addEventListener('click', () => editDialog.close());
    document.getElementById('edit-cancel-btn').addEventListener('click', () => editDialog.close());
    editDialog.addEventListener('click', (e) => {
      if (e.target === editDialog) editDialog.close();
    });

    editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      ['edit-amount', 'edit-category', 'edit-description', 'edit-date'].forEach((fid) => setFieldError(fid, ''));

      const res = global.ExpenseData.updateTransaction(editIdInput.value, {
        type: editCurrentType,
        amount: editAmountInput.value,
        category: editCatSelect.value,
        description: editDescInput.value,
        date: editDateInput.value
      });

      if (!res.ok) {
        if (res.errors.amount) setFieldError('edit-amount', res.errors.amount);
        if (res.errors.category) setFieldError('edit-category', res.errors.category);
        if (res.errors.description) setFieldError('edit-description', res.errors.description);
        if (res.errors.date) setFieldError('edit-date', res.errors.date);
        return;
      }

      editDialog.close();
      renderTable();
      global.AppUI.showToast('Transaction updated successfully.', 'success');
    });

    tbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const id = btn.getAttribute('data-id');

      if (action === 'edit') {
        openEditModal(id);
      } else if (action === 'delete') {
        const tx = global.ExpenseData.getTransactionById(id);
        if (!tx) return;
        const ok = await global.AppUI.confirmDialog({
          title: 'Delete transaction?',
          message: `Remove "${tx.description}" (${global.ExpenseData.formatCurrency(tx.amount)})? This action cannot be undone.`,
          confirmText: 'Delete',
          danger: true
        });
        if (ok) {
          global.ExpenseData.deleteTransaction(id);
          renderTable();
          global.AppUI.showToast('Transaction deleted.', 'info');
        }
      }
    });

    function resetFilters() {
      searchInput.value = '';
      typeSelect.value = 'all';
      catSelect.value = 'all';
      monthSelect.value = 'all';
      sortSelect.value = 'date-desc';
      renderTable();
    }

    searchInput.addEventListener('input', renderTable);
    typeSelect.addEventListener('change', renderTable);
    catSelect.addEventListener('change', renderTable);
    monthSelect.addEventListener('change', renderTable);
    sortSelect.addEventListener('change', renderTable);
    resetBtn.addEventListener('click', resetFilters);
    emptyResetBtn.addEventListener('click', resetFilters);

    renderTable();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const user = global.Auth.requireAuth();
    if (!user) return;

    initAddTransactionPage();
    initTransactionsPage();
  });
})(window);
