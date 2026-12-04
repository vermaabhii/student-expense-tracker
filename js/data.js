/**
 * data.js — Central data management, LocalStorage persistence, financial calculations,
 * validation, sample dataset, and shared UI utilities for Student Expense Tracker.
 */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    USERS: 'set_users_v1',
    SESSION: 'set_session_v1',
    STORE: 'set_store_v1',
    THEME_CACHE: 'set_theme_cache_v1'
  };

  const EXPENSE_CATEGORIES = [
    'Food',
    'Transportation',
    'Education',
    'Accommodation',
    'Shopping',
    'Entertainment',
    'Healthcare',
    'Other'
  ];

  const INCOME_CATEGORIES = [
    'Allowance',
    'Scholarship',
    'Part-time Job',
    'Freelancing',
    'Other'
  ];

  const CURRENCIES = {
    INR: { code: 'INR', symbol: '₹', locale: 'en-IN', label: 'Indian Rupee (₹)' },
    USD: { code: 'USD', symbol: '$', locale: 'en-US', label: 'US Dollar ($)' },
    EUR: { code: 'EUR', symbol: '€', locale: 'en-IE', label: 'Euro (€)' },
    GBP: { code: 'GBP', symbol: '£', locale: 'en-GB', label: 'British Pound (£)' },
    CAD: { code: 'CAD', symbol: 'C$', locale: 'en-CA', label: 'Canadian Dollar (C$)' },
    AUD: { code: 'AUD', symbol: 'A$', locale: 'en-AU', label: 'Australian Dollar (A$)' }
  };

  const CATEGORY_META = {
    Food: { icon: 'fa-utensils', color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.12)' },
    Transportation: { icon: 'fa-bus', color: '#1E3A8A', bg: 'rgba(30, 58, 138, 0.12)' },
    Education: { icon: 'fa-graduation-cap', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.12)' },
    Accommodation: { icon: 'fa-house', color: '#0891B2', bg: 'rgba(8, 145, 178, 0.12)' },
    Shopping: { icon: 'fa-bag-shopping', color: '#DB2777', bg: 'rgba(219, 39, 119, 0.12)' },
    Entertainment: { icon: 'fa-film', color: '#D97706', bg: 'rgba(217, 119, 6, 0.12)' },
    Healthcare: { icon: 'fa-heart-pulse', color: '#DC2626', bg: 'rgba(220, 38, 38, 0.12)' },
    Allowance: { icon: 'fa-wallet', color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
    Scholarship: { icon: 'fa-award', color: '#4F46E5', bg: 'rgba(79, 70, 229, 0.12)' },
    'Part-time Job': { icon: 'fa-briefcase', color: '#0D9488', bg: 'rgba(13, 148, 136, 0.12)' },
    Freelancing: { icon: 'fa-laptop-code', color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.12)' },
    Other: { icon: 'fa-ellipsis', color: '#64748B', bg: 'rgba(100, 116, 139, 0.12)' }
  };

  /* -------------------- Storage Helpers -------------------- */

  function safeParseJSON(raw, fallback) {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === 'object' ? parsed : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function readStorage(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null) return fallback;
      return safeParseJSON(raw, fallback);
    } catch (_err) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_err) {
      return false;
    }
  }

  /* -------------------- Numeric & Date Helpers -------------------- */

  function toCents(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    return Math.round((num + Number.EPSILON) * 100);
  }

  function fromCents(cents) {
    return Math.round(cents) / 100;
  }

  function roundMoney(value) {
    return fromCents(toCents(value));
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function getTodayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function getCurrentMonthISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function shiftMonthISO(baseMonth, deltaMonths) {
    const [y, m] = baseMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + deltaMonths, 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function makeDateInMonth(monthISO, day) {
    const [y, m] = monthISO.split('-').map(Number);
    const maxDay = new Date(y, m, 0).getDate();
    const clampedDay = Math.min(Math.max(1, day), maxDay);
    return `${y}-${pad2(m)}-${pad2(clampedDay)}`;
  }

  function isValidDateISO(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const [y, m, d] = str.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function formatDate(dateStr) {
    if (!isValidDateISO(dateStr)) return dateStr || '—';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatMonthLabel(monthStr) {
    if (typeof monthStr !== 'string' || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
    const [y, m] = monthStr.split('-').map(Number);
    const dt = new Date(y, m - 1, 1);
    return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId(prefix = 'tx') {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return `${prefix}_${global.crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  /* -------------------- Sample Data -------------------- */

  function buildDefaultBudgets() {
    return {
      overallMonthly: 10000,
      categories: {
        Food: 3000,
        Transportation: 1500,
        Education: 2500,
        Accommodation: 0,
        Shopping: 1500,
        Entertainment: 1000,
        Healthcare: 500,
        Other: 500
      }
    };
  }

  function buildDefaultPreferences() {
    return {
      currency: 'INR',
      theme: 'light'
    };
  }

  function buildSampleTransactions() {
    const curMonth = getCurrentMonthISO();
    const prev1 = shiftMonthISO(curMonth, -1);
    const prev2 = shiftMonthISO(curMonth, -2);
    const prev3 = shiftMonthISO(curMonth, -3);
    const todayDay = new Date().getDate();
    const safeDay = (d) => Math.min(d, todayDay);

    const rows = [
      // Current month (matches prompt examples cleanly)
      {
        id: 'sample_cur_1',
        type: 'income',
        amount: 10000,
        category: 'Allowance',
        description: 'Monthly allowance from family',
        date: makeDateInMonth(curMonth, 1),
        isSample: true,
        createdAt: 1001
      },
      {
        id: 'sample_cur_2',
        type: 'expense',
        amount: 2000,
        category: 'Food',
        description: 'Campus mess & canteen meals',
        date: makeDateInMonth(curMonth, safeDay(3)),
        isSample: true,
        createdAt: 1002
      },
      {
        id: 'sample_cur_3',
        type: 'expense',
        amount: 1000,
        category: 'Transportation',
        description: 'Monthly metro & bus pass',
        date: makeDateInMonth(curMonth, safeDay(4)),
        isSample: true,
        createdAt: 1003
      },
      {
        id: 'sample_cur_4',
        type: 'expense',
        amount: 1500,
        category: 'Education',
        description: 'Semester textbooks & lab notes',
        date: makeDateInMonth(curMonth, safeDay(6)),
        isSample: true,
        createdAt: 1004
      },
      {
        id: 'sample_cur_5',
        type: 'expense',
        amount: 1000,
        category: 'Shopping',
        description: 'Stationery & backpack accessories',
        date: makeDateInMonth(curMonth, safeDay(8)),
        isSample: true,
        createdAt: 1005
      },

      // Previous month (-1)
      {
        id: 'sample_p1_1',
        type: 'income',
        amount: 10000,
        category: 'Allowance',
        description: 'Monthly allowance',
        date: makeDateInMonth(prev1, 1),
        isSample: true,
        createdAt: 901
      },
      {
        id: 'sample_p1_2',
        type: 'income',
        amount: 2500,
        category: 'Freelancing',
        description: 'UI design gig for campus club',
        date: makeDateInMonth(prev1, 14),
        isSample: true,
        createdAt: 902
      },
      {
        id: 'sample_p1_3',
        type: 'expense',
        amount: 2400,
        category: 'Food',
        description: 'Groceries & evening coffee',
        date: makeDateInMonth(prev1, 7),
        isSample: true,
        createdAt: 903
      },
      {
        id: 'sample_p1_4',
        type: 'expense',
        amount: 1800,
        category: 'Education',
        description: 'Online course certification fee',
        date: makeDateInMonth(prev1, 12),
        isSample: true,
        createdAt: 904
      },
      {
        id: 'sample_p1_5',
        type: 'expense',
        amount: 950,
        category: 'Entertainment',
        description: 'Movie night & college fest pass',
        date: makeDateInMonth(prev1, 20),
        isSample: true,
        createdAt: 905
      },
      {
        id: 'sample_p1_6',
        type: 'expense',
        amount: 1100,
        category: 'Transportation',
        description: 'Train ticket & campus commute',
        date: makeDateInMonth(prev1, 23),
        isSample: true,
        createdAt: 906
      },

      // Two months ago (-2)
      {
        id: 'sample_p2_1',
        type: 'income',
        amount: 10000,
        category: 'Allowance',
        description: 'Monthly allowance',
        date: makeDateInMonth(prev2, 1),
        isSample: true,
        createdAt: 801
      },
      {
        id: 'sample_p2_2',
        type: 'expense',
        amount: 2100,
        category: 'Food',
        description: 'Hostel dining & snacks',
        date: makeDateInMonth(prev2, 9),
        isSample: true,
        createdAt: 802
      },
      {
        id: 'sample_p2_3',
        type: 'expense',
        amount: 2200,
        category: 'Accommodation',
        description: 'Shared hostel utility contribution',
        date: makeDateInMonth(prev2, 11),
        isSample: true,
        createdAt: 803
      },
      {
        id: 'sample_p2_4',
        type: 'expense',
        amount: 650,
        category: 'Healthcare',
        description: 'Pharmacy & health checkup',
        date: makeDateInMonth(prev2, 18),
        isSample: true,
        createdAt: 804
      },

      // Three months ago (-3)
      {
        id: 'sample_p3_1',
        type: 'income',
        amount: 8000,
        category: 'Scholarship',
        description: 'Merit scholarship stipend',
        date: makeDateInMonth(prev3, 2),
        isSample: true,
        createdAt: 701
      },
      {
        id: 'sample_p3_2',
        type: 'expense',
        amount: 1900,
        category: 'Food',
        description: 'Mess subscription & meals',
        date: makeDateInMonth(prev3, 10),
        isSample: true,
        createdAt: 702
      },
      {
        id: 'sample_p3_3',
        type: 'expense',
        amount: 1400,
        category: 'Education',
        description: 'Lab equipment & printing',
        date: makeDateInMonth(prev3, 15),
        isSample: true,
        createdAt: 703
      },
      {
        id: 'sample_p3_4',
        type: 'expense',
        amount: 850,
        category: 'Shopping',
        description: 'Winter hoodie on sale',
        date: makeDateInMonth(prev3, 21),
        isSample: true,
        createdAt: 704
      }
    ];

    return rows;
  }

  /* -------------------- User Store Access -------------------- */

  function getActiveUserId() {
    const session = readStorage(STORAGE_KEYS.SESSION, null);
    if (session && session.userId) return session.userId;
    return 'user_demo';
  }

  function sanitizeUserStore(rawStore) {
    const base = {
      transactions: [],
      budgets: buildDefaultBudgets(),
      preferences: buildDefaultPreferences()
    };

    if (!rawStore || typeof rawStore !== 'object') return base;

    const transactions = Array.isArray(rawStore.transactions)
      ? rawStore.transactions.filter((tx) => validateTransaction(tx, { allowAnyId: true }).valid)
          .map((tx) => ({
            id: String(tx.id || generateId('tx')),
            type: tx.type,
            amount: roundMoney(tx.amount),
            category: tx.category,
            description: String(tx.description).trim(),
            date: tx.date,
            isSample: Boolean(tx.isSample),
            createdAt: Number(tx.createdAt) || Date.now()
          }))
      : [];

    const rawBudgets = rawStore.budgets && typeof rawStore.budgets === 'object' ? rawStore.budgets : {};
    const overall = Number(rawBudgets.overallMonthly);
    const defaultCats = buildDefaultBudgets().categories;
    const rawCats = rawBudgets.categories && typeof rawBudgets.categories === 'object' ? rawBudgets.categories : {};
    const categories = {};
    EXPENSE_CATEGORIES.forEach((cat) => {
      const val = Number(rawCats[cat]);
      categories[cat] = Number.isFinite(val) && val >= 0 ? roundMoney(val) : defaultCats[cat];
    });

    const rawPrefs = rawStore.preferences && typeof rawStore.preferences === 'object' ? rawStore.preferences : {};
    const currency = CURRENCIES[rawPrefs.currency] ? rawPrefs.currency : 'INR';
    const theme = rawPrefs.theme === 'dark' ? 'dark' : 'light';

    return {
      transactions,
      budgets: {
        overallMonthly: Number.isFinite(overall) && overall >= 0 ? roundMoney(overall) : 10000,
        categories
      },
      preferences: { currency, theme }
    };
  }

  function ensureUserStore(userId, options = { withSample: true }) {
    const allStores = readStorage(STORAGE_KEYS.STORE, {});
    if (!allStores[userId]) {
      allStores[userId] = {
        transactions: options.withSample ? buildSampleTransactions() : [],
        budgets: buildDefaultBudgets(),
        preferences: buildDefaultPreferences()
      };
      writeStorage(STORAGE_KEYS.STORE, allStores);
    }
    return sanitizeUserStore(allStores[userId]);
  }

  function saveUserStore(userId, storeObj) {
    const allStores = readStorage(STORAGE_KEYS.STORE, {});
    allStores[userId] = sanitizeUserStore(storeObj);
    return writeStorage(STORAGE_KEYS.STORE, allStores);
  }

  function getCurrentStore() {
    const userId = getActiveUserId();
    return ensureUserStore(userId, { withSample: userId === 'user_demo' });
  }

  /* -------------------- Validation -------------------- */

  function validateTransaction(input) {
    const errors = {};
    if (!input || typeof input !== 'object') {
      return { valid: false, errors: { form: 'Transaction data is missing.' } };
    }

    const type = input.type === 'income' || input.type === 'expense' ? input.type : '';
    if (!type) {
      errors.type = 'Select a valid transaction type (Income or Expense).';
    }

    const amountNum = Number(input.amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      errors.amount = 'Enter a valid amount greater than 0.';
    } else if (amountNum > 100000000) {
      errors.amount = 'Amount cannot exceed 100,000,000.';
    }

    const allowedCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const category = typeof input.category === 'string' ? input.category.trim() : '';
    if (!category || (type && !allowedCategories.includes(category))) {
      errors.category = 'Select a valid category for this transaction type.';
    }

    const description = typeof input.description === 'string' ? input.description.trim() : '';
    if (!description) {
      errors.description = 'Enter a short description.';
    } else if (description.length > 120) {
      errors.description = 'Description must be 120 characters or fewer.';
    }

    const date = typeof input.date === 'string' ? input.date.trim() : '';
    if (!isValidDateISO(date)) {
      errors.date = 'Select a valid date.';
    }

    if (Object.keys(errors).length > 0) {
      return { valid: false, errors };
    }

    return {
      valid: true,
      errors: {},
      sanitized: {
        type,
        amount: roundMoney(amountNum),
        category,
        description,
        date
      }
    };
  }

  /* -------------------- Transaction CRUD -------------------- */

  function sortTransactionsDesc(list) {
    return [...list].sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  function getTransactions() {
    const store = getCurrentStore();
    return sortTransactionsDesc(store.transactions);
  }

  function getTransactionById(id) {
    const store = getCurrentStore();
    return store.transactions.find((t) => t.id === id) || null;
  }

  function addTransaction(input) {
    const check = validateTransaction(input);
    if (!check.valid) {
      return { ok: false, errors: check.errors };
    }

    const userId = getActiveUserId();
    const store = getCurrentStore();
    const newTx = {
      id: generateId('tx'),
      ...check.sanitized,
      isSample: false,
      createdAt: Date.now()
    };

    store.transactions.push(newTx);
    saveUserStore(userId, store);
    return { ok: true, transaction: newTx };
  }

  function updateTransaction(id, updates) {
    const userId = getActiveUserId();
    const store = getCurrentStore();
    const idx = store.transactions.findIndex((t) => t.id === id);
    if (idx === -1) {
      return { ok: false, errors: { form: 'Transaction not found.' } };
    }

    const merged = { ...store.transactions[idx], ...updates };
    const check = validateTransaction(merged);
    if (!check.valid) {
      return { ok: false, errors: check.errors };
    }

    store.transactions[idx] = {
      ...store.transactions[idx],
      ...check.sanitized,
      isSample: false
    };
    saveUserStore(userId, store);
    return { ok: true, transaction: store.transactions[idx] };
  }

  function deleteTransaction(id) {
    const userId = getActiveUserId();
    const store = getCurrentStore();
    const before = store.transactions.length;
    store.transactions = store.transactions.filter((t) => t.id !== id);
    if (store.transactions.length === before) return false;
    saveUserStore(userId, store);
    return true;
  }

  function clearAllTransactions() {
    const userId = getActiveUserId();
    const store = getCurrentStore();
    store.transactions = [];
    return saveUserStore(userId, store);
  }

  function resetSampleData() {
    const userId = getActiveUserId();
    const store = getCurrentStore();
    const customTransactions = store.transactions.filter((t) => !t.isSample);
    store.transactions = [...buildSampleTransactions(), ...customTransactions];
    store.budgets = buildDefaultBudgets();
    return saveUserStore(userId, store);
  }

  /* -------------------- Budgets & Preferences -------------------- */

  function getBudgets() {
    return getCurrentStore().budgets;
  }

  function saveOverallBudget(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num < 0) {
      return { ok: false, error: 'Budget must be 0 or a positive number.' };
    }
    const userId = getActiveUserId();
    const store = getCurrentStore();
    store.budgets.overallMonthly = roundMoney(num);
    saveUserStore(userId, store);
    return { ok: true, budgets: store.budgets };
  }

  function saveCategoryBudgets(categoryMap) {
    const userId = getActiveUserId();
    const store = getCurrentStore();
    const nextCategories = { ...store.budgets.categories };

    for (const cat of EXPENSE_CATEGORIES) {
      if (Object.prototype.hasOwnProperty.call(categoryMap, cat)) {
        const val = Number(categoryMap[cat]);
        if (!Number.isFinite(val) || val < 0) {
          return { ok: false, error: `Invalid budget limit for ${cat}.` };
        }
        nextCategories[cat] = roundMoney(val);
      }
    }

    store.budgets.categories = nextCategories;
    saveUserStore(userId, store);
    return { ok: true, budgets: store.budgets };
  }

  function getPreferences() {
    return getCurrentStore().preferences;
  }

  function savePreferences(partial) {
    const userId = getActiveUserId();
    const store = getCurrentStore();
    const next = { ...store.preferences };

    if (partial.currency && CURRENCIES[partial.currency]) {
      next.currency = partial.currency;
    }
    if (partial.theme === 'light' || partial.theme === 'dark') {
      next.theme = partial.theme;
    }

    store.preferences = next;
    saveUserStore(userId, store);
    applyTheme(next.theme);
    return next;
  }

  function applyTheme(themeOverride) {
    let theme = themeOverride;
    if (!theme) {
      const store = getCurrentStore();
      theme = store.preferences.theme;
    }
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    try {
      global.localStorage.setItem(STORAGE_KEYS.THEME_CACHE, resolved);
    } catch (_e) {
      // ignore storage errors
    }
    return resolved;
  }

  function formatCurrency(amount, currencyOverride) {
    const prefs = getPreferences();
    const code = currencyOverride && CURRENCIES[currencyOverride] ? currencyOverride : prefs.currency;
    const meta = CURRENCIES[code] || CURRENCIES.INR;
    const safeAmount = roundMoney(amount);

    try {
      return new Intl.NumberFormat(meta.locale, {
        style: 'currency',
        currency: meta.code,
        minimumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2
      }).format(safeAmount);
    } catch (_err) {
      return `${meta.symbol}${safeAmount.toFixed(2)}`;
    }
  }

  function getCurrencySymbol() {
    const prefs = getPreferences();
    return (CURRENCIES[prefs.currency] || CURRENCIES.INR).symbol;
  }

  /* -------------------- Financial Calculations -------------------- */

  function calculateTotals(txList) {
    const list = Array.isArray(txList) ? txList : getTransactions();
    let incomeCents = 0;
    let expenseCents = 0;

    for (const tx of list) {
      const cents = toCents(tx.amount);
      if (tx.type === 'income') incomeCents += cents;
      else if (tx.type === 'expense') expenseCents += cents;
    }

    return {
      totalIncome: fromCents(incomeCents),
      totalExpenses: fromCents(expenseCents),
      balance: fromCents(incomeCents - expenseCents)
    };
  }

  function getMonthlySummary(monthStr, txList) {
    const targetMonth = monthStr || getCurrentMonthISO();
    const list = (Array.isArray(txList) ? txList : getTransactions()).filter(
      (tx) => typeof tx.date === 'string' && tx.date.startsWith(targetMonth)
    );

    const totals = calculateTotals(list);
    const budgets = getBudgets();
    const limit = budgets.overallMonthly;
    const spent = totals.totalExpenses;
    const remaining = roundMoney(limit - spent);
    const rawPct = limit > 0 ? (spent / limit) * 100 : (spent > 0 ? 100 : 0);
    const percentage = Math.round(rawPct * 10) / 10;

    let status = 'healthy';
    if (limit > 0 && percentage >= 100) status = 'exceeded';
    else if (limit > 0 && percentage >= 80) status = 'warning';
    else if (limit === 0 && spent > 0) status = 'unbudgeted';

    const catCents = {};
    EXPENSE_CATEGORIES.forEach((cat) => {
      catCents[cat] = 0;
    });
    for (const tx of list) {
      if (tx.type === 'expense') {
        const key = EXPENSE_CATEGORIES.includes(tx.category) ? tx.category : 'Other';
        catCents[key] += toCents(tx.amount);
      }
    }

    const categories = EXPENSE_CATEGORIES.map((cat) => {
      const catSpent = fromCents(catCents[cat]);
      const catLimit = budgets.categories[cat] || 0;
      const catRemaining = roundMoney(catLimit - catSpent);
      const catRawPct = catLimit > 0 ? (catSpent / catLimit) * 100 : 0;
      const catPct = Math.round(catRawPct * 10) / 10;
      let catStatus = 'healthy';
      if (catLimit === 0) catStatus = 'unset';
      else if (catPct >= 100) catStatus = 'exceeded';
      else if (catPct >= 80) catStatus = 'warning';

      return {
        category: cat,
        spent: catSpent,
        limit: catLimit,
        remaining: catRemaining,
        percentage: catPct,
        status: catStatus,
        meta: CATEGORY_META[cat] || CATEGORY_META.Other
      };
    });

    return {
      month: targetMonth,
      income: totals.totalIncome,
      expenses: totals.totalExpenses,
      balance: totals.balance,
      overallBudget: {
        limit,
        spent,
        remaining,
        percentage,
        status
      },
      categories
    };
  }

  function getCategoryBreakdown(type = 'expense', monthStr = null, txList = null) {
    const all = Array.isArray(txList) ? txList : getTransactions();
    const filtered = all.filter((tx) => {
      if (tx.type !== type) return false;
      if (monthStr && !tx.date.startsWith(monthStr)) return false;
      return true;
    });

    const totalsMap = new Map();
    let grandCents = 0;

    for (const tx of filtered) {
      const cents = toCents(tx.amount);
      grandCents += cents;
      const prev = totalsMap.get(tx.category) || { cents: 0, count: 0 };
      totalsMap.set(tx.category, { cents: prev.cents + cents, count: prev.count + 1 });
    }

    const grandTotal = fromCents(grandCents);
    return Array.from(totalsMap.entries())
      .map(([category, info]) => {
        const total = fromCents(info.cents);
        const percentage = grandCents > 0 ? Math.round((info.cents / grandCents) * 1000) / 10 : 0;
        const meta = CATEGORY_META[category] || CATEGORY_META.Other;
        return {
          category,
          total,
          count: info.count,
          percentage,
          color: meta.color,
          icon: meta.icon,
          bg: meta.bg
        };
      })
      .sort((a, b) => b.total - a.total);
  }

  function getMonthlyHistory(monthsCount = 6, endMonthStr = null, txList = null) {
    const endMonth = endMonthStr || getCurrentMonthISO();
    const all = Array.isArray(txList) ? txList : getTransactions();
    const months = [];

    for (let i = monthsCount - 1; i >= 0; i -= 1) {
      const m = shiftMonthISO(endMonth, -i);
      const monthTxs = all.filter((tx) => tx.date.startsWith(m));
      const totals = calculateTotals(monthTxs);
      months.push({
        month: m,
        label: formatMonthLabel(m),
        income: totals.totalIncome,
        expenses: totals.totalExpenses,
        balance: totals.balance
      });
    }
    return months;
  }

  function getAvailableMonths(txList) {
    const list = Array.isArray(txList) ? txList : getTransactions();
    const set = new Set([getCurrentMonthISO()]);
    for (const tx of list) {
      if (typeof tx.date === 'string' && tx.date.length >= 7) {
        set.add(tx.date.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }

  function exportTransactionsCSV(txList) {
    const rows = Array.isArray(txList) ? txList : getTransactions();
    const csvEscape = (val) => {
      let s = String(val ?? '');
      // Prevent CSV formula injection
      if (/^[=+\-@\t\r]/.test(s)) {
        s = `'${s}`;
      }
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const header = ['Date', 'Type', 'Category', 'Description', 'Amount', 'Origin'];
    const lines = [header.join(',')];
    for (const tx of rows) {
      lines.push(
        [
          tx.date,
          tx.type,
          tx.category,
          tx.description,
          tx.amount.toFixed(2),
          tx.isSample ? 'Sample' : 'User'
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `student-expenses-${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* -------------------- Shared UI Helpers -------------------- */

  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = 'info') {
    const container = ensureToastContainer();
    const icons = {
      success: 'fa-circle-check',
      error: 'fa-circle-exclamation',
      warning: 'fa-triangle-exclamation',
      info: 'fa-circle-info'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i class="fa-solid ${icons[type] || icons.info}" aria-hidden="true"></i>
      <span>${escapeHTML(message)}</span>
    `;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('is-visible');
    });

    setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  function confirmDialog({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
    return new Promise((resolve) => {
      let dialog = document.getElementById('app-confirm-dialog');
      if (!dialog) {
        dialog = document.createElement('dialog');
        dialog.id = 'app-confirm-dialog';
        dialog.className = 'modal-dialog confirm-dialog';
        document.body.appendChild(dialog);
      }

      dialog.innerHTML = `
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">${escapeHTML(title)}</h3>
            <button type="button" class="icon-btn" data-action="cancel" aria-label="Close dialog">
              <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
          <div class="modal-body">
            <p class="confirm-message">${escapeHTML(message)}</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHTML(cancelText)}</button>
            <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm" autofocus>
              ${escapeHTML(confirmText)}
            </button>
          </div>
        </div>
      `;

      const cleanup = (result) => {
        if (dialog.open) dialog.close();
        resolve(result);
      };

      dialog.querySelectorAll('[data-action="cancel"]').forEach((btn) => {
        btn.addEventListener('click', () => cleanup(false));
      });
      dialog.querySelector('[data-action="confirm"]').addEventListener('click', () => cleanup(true));
      dialog.addEventListener('cancel', (e) => {
        e.preventDefault();
        cleanup(false);
      }, { once: true });
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) cleanup(false);
      }, { once: true });

      dialog.showModal();
    });
  }

  function initMobileDrawer() {
    const openBtn = document.getElementById('mobile-menu-btn');
    const drawer = document.getElementById('mobile-nav-drawer');
    if (!openBtn || !drawer) return;

    const closeBtn = drawer.querySelector('[data-close-drawer]');

    const openDrawer = () => {
      if (typeof drawer.showModal === 'function') {
        drawer.showModal();
      } else {
        drawer.setAttribute('open', '');
      }
      openBtn.setAttribute('aria-expanded', 'true');
    };

    const closeDrawer = () => {
      if (typeof drawer.close === 'function' && drawer.open) {
        drawer.close();
      } else {
        drawer.removeAttribute('open');
      }
      openBtn.setAttribute('aria-expanded', 'false');
    };

    openBtn.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    drawer.addEventListener('click', (e) => {
      if (e.target === drawer) closeDrawer();
    });
    drawer.addEventListener('cancel', () => {
      openBtn.setAttribute('aria-expanded', 'false');
    });
    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeDrawer);
    });
  }

  function initShell(activePage) {
    applyTheme();

    // Mark active links in both desktop sidebar and mobile drawer
    document.querySelectorAll(`[data-nav="${activePage}"]`).forEach((el) => {
      el.classList.add('is-active');
      el.setAttribute('aria-current', 'page');
    });

    // Populate user badge
    if (global.Auth && typeof global.Auth.getCurrentUser === 'function') {
      const user = global.Auth.getCurrentUser();
      if (user) {
        const initials = user.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0].toUpperCase())
          .join('') || 'ST';

        document.querySelectorAll('[data-user-name]').forEach((el) => {
          el.textContent = user.name;
        });
        document.querySelectorAll('[data-user-email]').forEach((el) => {
          el.textContent = user.email;
        });
        document.querySelectorAll('[data-user-initials]').forEach((el) => {
          el.textContent = initials;
        });
        document.querySelectorAll('[data-demo-badge]').forEach((el) => {
          el.hidden = !user.isDemo;
        });
      }
    }

    // Wire logout buttons
    document.querySelectorAll('[data-action="logout"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const confirmed = await confirmDialog({
          title: 'Log out',
          message: 'Are you sure you want to log out of your Student Expense Tracker session?',
          confirmText: 'Log out',
          danger: false
        });
        if (confirmed && global.Auth) {
          global.Auth.logoutUser();
        }
      });
    });

    // Wire quick theme toggle in topbar if present
    document.querySelectorAll('[data-action="toggle-theme"]').forEach((btn) => {
      const updateIcon = () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const icon = btn.querySelector('i');
        if (icon) {
          icon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
        }
        btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      };
      updateIcon();
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        savePreferences({ theme: next });
        updateIcon();
        global.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
      });
    });

    initMobileDrawer();
  }

  // Apply cached theme as early as possible to avoid flash
  try {
    const cachedTheme = global.localStorage.getItem(STORAGE_KEYS.THEME_CACHE);
    if (cachedTheme === 'dark' || cachedTheme === 'light') {
      document.documentElement.setAttribute('data-theme', cachedTheme);
    }
  } catch (_e) {
    // ignore
  }

  global.ExpenseData = {
    STORAGE_KEYS,
    EXPENSE_CATEGORIES,
    INCOME_CATEGORIES,
    CURRENCIES,
    CATEGORY_META,
    readStorage,
    writeStorage,
    toCents,
    fromCents,
    roundMoney,
    getTodayISO,
    getCurrentMonthISO,
    shiftMonthISO,
    formatDate,
    formatMonthLabel,
    escapeHTML,
    ensureUserStore,
    getActiveUserId,
    validateTransaction,
    getTransactions,
    getTransactionById,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    clearAllTransactions,
    resetSampleData,
    getBudgets,
    saveOverallBudget,
    saveCategoryBudgets,
    getPreferences,
    savePreferences,
    applyTheme,
    formatCurrency,
    getCurrencySymbol,
    calculateTotals,
    getMonthlySummary,
    getCategoryBreakdown,
    getMonthlyHistory,
    getAvailableMonths,
    exportTransactionsCSV
  };

  global.AppUI = {
    showToast,
    confirmDialog,
    initShell
  };
})(window);
