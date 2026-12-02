/*
 * api.js
 * Device-based storage. Everything (categories and expenses) is saved on this
 * device only, in the browser's localStorage. A new device starts empty and each
 * person adds their own categories and expenses.
 *
 * Usage (unchanged):
 *   const result = await request('/api/expenses', 'POST', { ... });
 *   if (result.ok) { use result.data } else { show result.errors }
 */

const STORE_KEY = 'spendlog.device.v1';
let memoryStore = null; // used only if the browser blocks localStorage

function emptyStore() {
    return { nextId: 1, categories: [], expenses: [] };
}

function loadStore() {
    if (memoryStore) {
        return memoryStore;
    }

    try {
        const raw = localStorage.getItem(STORE_KEY);

        if (raw) {
            const store = JSON.parse(raw);

            if (store && Array.isArray(store.categories) && Array.isArray(store.expenses)) {
                store.nextId = store.nextId || 1;
                return store;
            }
        }
    } catch (error) {
        // fall through to an empty store
    }

    return emptyStore();
}

function saveStore(store) {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(store));
        memoryStore = null;
    } catch (error) {
        memoryStore = store;
    }
}

function fail(errors) {
    return { ok: false, errors: errors };
}

function succeed(data) {
    return { ok: true, data: data };
}

// Checks the form fields. Returns { errors, values }.
function checkExpense(body) {
    const errors = [];
    const description = String((body && body.description) || '').trim();
    const category = String((body && body.category) || '').trim();
    const amount = Math.round(Number(body && body.amount) * 100) / 100;
    const date = String((body && body.expense_date) || '');

    if (description === '') {
        errors.push('Please enter a description.');
    } else if (description.length > 180) {
        errors.push('Description is too long (180 characters max).');
    }

    if (category === '') {
        errors.push('Please choose or enter a category.');
    } else if (category.length > 80) {
        errors.push('Category is too long (80 characters max).');
    }

    if (!isFinite(amount) || amount <= 0) {
        errors.push('Amount must be greater than zero.');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        errors.push('Please choose a valid date.');
    }

    return {
        errors: errors,
        values: { description: description, category: category, amount: amount, expense_date: date },
    };
}

// Adds the category if it is new (ignoring upper / lower case).
// Returns the name as it is stored.
function rememberCategory(store, name) {
    const found = store.categories.find(function (existing) {
        return existing.toLowerCase() === name.toLowerCase();
    });

    if (found) {
        return found;
    }

    store.categories.push(name);
    return name;
}

function inRange(expense, params) {
    const start = params.get('start');
    const end = params.get('end');

    if (start && expense.expense_date < start) {
        return false;
    }

    if (end && expense.expense_date > end) {
        return false;
    }

    return true;
}

// Newest date first, then newest entry first.
function sortExpenses(list) {
    return list.slice().sort(function (a, b) {
        if (a.expense_date !== b.expense_date) {
            return a.expense_date < b.expense_date ? 1 : -1;
        }

        return b.id - a.id;
    });
}

// Sums amounts by a key and returns [{ <label>: key, total }].
function groupTotals(list, keyFunction, label) {
    const totals = {};

    list.forEach(function (expense) {
        const key = keyFunction(expense);

        totals[key] = Math.round(((totals[key] || 0) + Number(expense.amount)) * 100) / 100;
    });

    return Object.keys(totals).map(function (key) {
        const row = { total: totals[key] };

        row[label] = key;
        return row;
    });
}

function buildReports(list) {
    const category = groupTotals(list, function (e) { return e.category; }, 'category')
        .sort(function (a, b) { return b.total - a.total; });

    const daily = groupTotals(list, function (e) { return e.expense_date; }, 'report_date')
        .sort(function (a, b) { return a.report_date < b.report_date ? 1 : -1; });

    const monthly = groupTotals(list, function (e) { return e.expense_date.slice(0, 7); }, 'report_month')
        .sort(function (a, b) { return a.report_month < b.report_month ? 1 : -1; });

    return { category: category, daily: daily, monthly: monthly };
}

function buildInsights(list, month) {
    const monthList = list.filter(function (e) {
        return e.expense_date.slice(0, 7) === month;
    });

    let total = 0;
    let biggest = null;

    monthList.forEach(function (e) {
        total += Number(e.amount);

        if (!biggest || Number(e.amount) > Number(biggest.amount)) {
            biggest = { amount: e.amount, description: e.description };
        }
    });

    const top = buildReports(monthList).category[0] || null;

    return { total: Math.round(total * 100) / 100, top: top, biggest: biggest };
}

async function request(url, method, body) {
    const parsed = new URL(url, 'http://device.local');
    const path = parsed.pathname;
    const params = parsed.searchParams;
    const store = loadStore();
    let match;

    if (path === '/api/categories' && method === 'GET') {
        const names = store.categories.slice().sort(function (a, b) {
            return a.localeCompare(b);
        });

        return succeed({ categories: names });
    }

    if (path === '/api/expenses' && method === 'GET') {
        const list = store.expenses.filter(function (e) { return inRange(e, params); });

        return succeed({ expenses: sortExpenses(list) });
    }

    if (path === '/api/expenses' && method === 'POST') {
        const check = checkExpense(body);

        if (check.errors.length > 0) {
            return fail(check.errors);
        }

        check.values.category = rememberCategory(store, check.values.category);
        check.values.id = store.nextId;
        store.nextId += 1;
        store.expenses.push(check.values);
        saveStore(store);

        return succeed({ expense: check.values });
    }

    match = path.match(/^\/api\/expenses\/(\d+)$/);

    if (match && method === 'PUT') {
        const id = Number(match[1]);
        const index = store.expenses.findIndex(function (e) { return e.id === id; });

        if (index === -1) {
            return fail(['Expense not found.']);
        }

        const check = checkExpense(body);

        if (check.errors.length > 0) {
            return fail(check.errors);
        }

        check.values.category = rememberCategory(store, check.values.category);
        check.values.id = id;
        store.expenses[index] = check.values;
        saveStore(store);

        return succeed({ expense: check.values });
    }

    if (match && method === 'DELETE') {
        const id = Number(match[1]);
        const before = store.expenses.length;

        store.expenses = store.expenses.filter(function (e) { return e.id !== id; });

        if (store.expenses.length === before) {
            return fail(['Expense not found.']);
        }

        saveStore(store);
        return succeed({});
    }

    if (path === '/api/reports' && method === 'GET') {
        const list = store.expenses.filter(function (e) { return inRange(e, params); });

        return succeed(buildReports(list));
    }

    if (path === '/api/insights' && method === 'GET') {
        const month = params.get('month') || todayText().slice(0, 7);

        return succeed(buildInsights(store.expenses, month));
    }

    return fail(['Something went wrong.']);
}
