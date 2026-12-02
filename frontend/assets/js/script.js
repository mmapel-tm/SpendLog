/*
 * script.js
 * Main page logic: loads data, draws stats, reports and the expense table,
 * and handles the add / edit / delete pop-ups.
 *
 * Load order (see index.html): api.js, format.js, pickers.js, insights.js, script.js
 * Flow: loadData() -> fetch from /api -> render everything.
 * Run again after every save, delete or filter change.
 */

// ---------- Elements ----------

const flash = document.getElementById('flash');

// Date range filter
const rangeLabel = document.getElementById('rangeLabel');
const startInput = document.getElementById('startDate');
const endInput = document.getElementById('endDate');

// Expense table filters
const searchBox = document.getElementById('search');
const categoryFilter = document.getElementById('categoryFilter');

// Add / edit pop-up
const expenseModal = document.getElementById('expenseModal');
const expenseForm = document.getElementById('expenseForm');
const modalError = document.getElementById('modalError');
const categorySelect = document.getElementById('category');
const newCategoryBox = document.getElementById('newCategoryBox');
const newCategoryInput = document.getElementById('newCategory');
const saveButton = document.getElementById('saveButton');

// Delete pop-up
const deleteModal = document.getElementById('deleteModal');
const deleteForm = document.getElementById('deleteForm');
const deleteButton = document.getElementById('deleteButton');

// ---------- State ----------

let expenses = [];          // expenses inside the chosen date range
let categories = [];        // category names for the dropdowns
let flashTimer;             // hides the green/red message after 3 seconds

const pageSize = 5;         // expenses shown per table page
let currentPage = 1;

// ---------- Messages ----------

// Green (success) or red (error) message at the top of the page.
function showFlash(message, isError) {
    clearTimeout(flashTimer);

    flash.textContent = message;
    flash.className = isError ? 'alert error' : 'alert success';
    flash.hidden = false;

    flashTimer = setTimeout(function () {
        flash.hidden = true;
    }, 3000);
}

// Error message inside the add / edit pop-up.
function showModalError(errors) {
    modalError.textContent = errors.join(' ');
    modalError.hidden = false;
}

// ---------- Date range filter ----------

// Reads the start and end dates. If they are the wrong way around, swap them.
function getRange() {
    let start = startInput.value;
    let end = endInput.value;

    if (start !== '' && end !== '' && start > end) {
        const temp = start;

        start = end;
        end = temp;
        startInput.value = start;
        endInput.value = end;
        syncPickers();
    }

    return { start: start, end: end };
}

// Turns the range into a URL ending: '?start=...&end=...' (or '' for no range).
function rangeQuery(range) {
    const params = new URLSearchParams();

    if (range.start !== '') {
        params.set('start', range.start);
    }

    if (range.end !== '') {
        params.set('end', range.end);
    }

    const text = params.toString();

    return text === '' ? '' : '?' + text;
}

// Updates the pill next to "Date range".
function updateRangeLabel(range) {
    if (range.start === '' && range.end === '') {
        rangeLabel.textContent = 'All dates';
        return;
    }

    const from = range.start !== '' ? formatDate(range.start) : 'Beginning';
    const to = range.end !== '' ? formatDate(range.end) : 'Latest';

    rangeLabel.textContent = from + ' — ' + to;
}

// ---------- Category dropdowns ----------

// Rebuilds both category dropdowns (table filter and add/edit pop-up)
// and keeps the current selection when it still exists.
function fillCategoryLists() {
    const filterValue = categoryFilter.value;
    const modalValue = categorySelect.value;

    let filterHtml = '<option value="">All categories</option>';
    let modalHtml = '<option value="">Choose a category</option>';

    categories.forEach(function (name) {
        const option = '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>';

        filterHtml += option;
        modalHtml += option;
    });

    modalHtml += '<option value="__new__">+ Add new category</option>';

    categoryFilter.innerHTML = filterHtml;
    categorySelect.innerHTML = modalHtml;

    categoryFilter.value = filterValue;
    categorySelect.value = modalValue;

    // The old selection was removed, so go back to the first option.
    if (categorySelect.value !== modalValue) {
        categorySelect.value = '';
    }

    if (categoryFilter.value !== filterValue) {
        categoryFilter.value = '';
    }

    syncPickers();
}

// ---------- Stats and reports ----------

// The three cards: total spent, number of expenses, number of categories.
function renderStats(categoryReport) {
    let total = 0;

    expenses.forEach(function (expense) {
        total += Number(expense.amount);
    });

    document.getElementById('statTotal').textContent = formatPeso(total);
    document.getElementById('statCount').textContent = expenses.length.toLocaleString('en-US');
    document.getElementById('statGroups').textContent = categoryReport.length;
}

// Shows at most 10 report rows; longer reports scroll inside the box.
function limitReportHeight(body, count) {
    const wrap = body.closest('.table-wrap');

    wrap.style.maxHeight = '';
    wrap.classList.remove('scrolls');

    if (count <= 10) {
        return;
    }

    // Height of the header plus the first 10 rows.
    let height = body.parentElement.tHead.offsetHeight;

    for (let i = 0; i < 10; i++) {
        height += body.rows[i].offsetHeight;
    }

    wrap.style.maxHeight = height + 'px';
    wrap.classList.add('scrolls');
}

// Fills one report table. labelFunction turns a row into its left-side text.
function renderReport(bodyId, rows, labelFunction) {
    const body = document.getElementById(bodyId);

    if (rows.length === 0) {
        body.innerHTML = '<tr><td colspan="2" class="empty-cell">Nothing to report for this range.</td></tr>';
        limitReportHeight(body, 0);
        return;
    }

    let html = '';

    rows.forEach(function (row) {
        html += '<tr>';
        html += '<td>' + escapeHtml(labelFunction(row)) + '</td>';
        html += '<td class="num">' + formatPeso(row.total) + '</td>';
        html += '</tr>';
    });

    body.innerHTML = html;
    limitReportHeight(body, rows.length);
}

// Category, daily and monthly reports.
function renderReports(reports) {
    renderReport('categoryReport', reports.category, function (row) {
        return row.category;
    });

    renderReport('dailyReport', reports.daily, function (row) {
        return formatDate(row.report_date);
    });

    renderReport('monthlyReport', reports.monthly, function (row) {
        return formatMonth(row.report_month);
    });
}

// ---------- Expense table ----------

// Up to 5 page numbers around the current page, e.g. [3, 4, 5, 6, 7].
function pageNumbers(totalPages) {
    const last = Math.min(totalPages, Math.max(1, currentPage - 2) + 4);
    const first = Math.max(1, last - 4);
    const numbers = [];

    for (let i = first; i <= last; i++) {
        numbers.push(i);
    }

    return numbers;
}

// One page button. Buttons carry their page number in data-page.
function pageButton(label, page, extra) {
    return '<button type="button" class="page-btn' + extra.className + '"' +
        extra.attributes + ' data-page="' + page + '">' + label + '</button>';
}

// "Showing 1–5 of 12" plus the previous / numbers / next buttons.
function renderPagination(totalItems, totalPages) {
    const box = document.getElementById('pagination');

    if (totalItems <= pageSize) {
        box.hidden = true;
        box.innerHTML = '';
        return;
    }

    const from = (currentPage - 1) * pageSize + 1;
    const to = Math.min(totalItems, currentPage * pageSize);

    let html = '<span class="page-info">Showing ' + from + '–' + to + ' of ' + totalItems + '</span>';

    html += '<div class="page-buttons">';

    html += pageButton('&lsaquo;', currentPage - 1, {
        className: '',
        attributes: ' aria-label="Previous page"' + (currentPage === 1 ? ' disabled' : ''),
    });

    pageNumbers(totalPages).forEach(function (number) {
        html += pageButton(number, number, {
            className: number === currentPage ? ' active' : '',
            attributes: '',
        });
    });

    html += pageButton('&rsaquo;', currentPage + 1, {
        className: '',
        attributes: ' aria-label="Next page"' + (currentPage === totalPages ? ' disabled' : ''),
    });

    html += '</div>';

    box.hidden = false;
    box.innerHTML = html;
}

// Applies the search text and category filter, then draws the current page.
function renderTable() {
    const text = searchBox.value.trim().toLowerCase();
    const category = categoryFilter.value;
    const body = document.getElementById('expenseBody');

    // Nothing recorded at all: show the empty state instead of the table.
    document.getElementById('emptyState').hidden = expenses.length > 0;
    document.getElementById('tableWrap').hidden = expenses.length === 0;

    const visible = expenses.filter(function (expense) {
        const matchesCategory = category === '' || expense.category === category;
        const matchesText = text === '' || expense.description.toLowerCase().includes(text);

        return matchesCategory && matchesText;
    });

    const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));

    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    document.getElementById('shown').textContent =
        visible.length + (visible.length === 1 ? ' expense' : ' expenses');

    if (visible.length === 0) {
        body.innerHTML =
            '<tr><td colspan="5" class="empty-cell">No expenses match your search.</td></tr>';
        renderPagination(0, 1);
        return;
    }

    const start = (currentPage - 1) * pageSize;
    const pageRows = visible.slice(start, start + pageSize);

    let html = '';

    pageRows.forEach(function (expense) {
        html += '<tr>';
        html += '<td class="muted" data-label="Date">' + formatDate(expense.expense_date) + '</td>';
        html += '<td data-label="Description">' + escapeHtml(expense.description) + '</td>';
        html += '<td data-label="Category">' +
            '<span class="category-tag">' + escapeHtml(expense.category) + '</span></td>';
        html += '<td class="num" data-label="Amount">' + formatPeso(expense.amount) + '</td>';
        html += '<td class="act"><div class="row-actions">';
        html += '<button type="button" class="btn btn-dash btn-sm edit-btn" ' +
            'data-id="' + expense.id + '">Edit</button>';
        html += '<button type="button" class="btn btn-sm btn-del delete-btn" ' +
            'data-id="' + expense.id + '">Delete</button>';
        html += '</div></td>';
        html += '</tr>';
    });

    body.innerHTML = html;
    renderPagination(visible.length, totalPages);
}

// ---------- Loading data ----------

// Fetches categories, expenses and reports, then redraws the whole page.
async function loadData() {
    const range = getRange();
    const query = rangeQuery(range);

    const results = await Promise.all([
        request('/api/categories', 'GET'),
        request('/api/expenses' + query, 'GET'),
        request('/api/reports' + query, 'GET'),
    ]);

    if (!results[0].ok || !results[1].ok || !results[2].ok) {
        showFlash('Could not load your data. Please refresh the page.', true);
        return;
    }

    categories = results[0].data.categories;
    expenses = results[1].data.expenses;

    updateRangeLabel(range);
    fillCategoryLists();
    renderStats(results[2].data.category);
    renderReports(results[2].data);
    renderTable();
    loadInsights();
}

// ---------- Add / edit / delete pop-ups ----------

// Shows the "New category name" box only when "+ Add new category" is chosen.
function showNewCategory() {
    const isNew = categorySelect.value === '__new__';

    newCategoryBox.hidden = !isNew;
    newCategoryInput.required = isNew;

    if (isNew) {
        newCategoryInput.focus();
    }
}

// Switches the pop-up wording between Add and Edit.
function setMode(isEdit) {
    document.getElementById('modalVerb').textContent = isEdit ? 'Edit' : 'Add';
    document.getElementById('modalSub').textContent = isEdit
        ? 'Update this record.'
        : 'Record what you spent.';
    saveButton.textContent = isEdit ? 'Save changes' : 'Save expense';
}

// Opens an empty form. Expense id 0 means "new expense".
function openAddModal() {
    setMode(false);

    document.getElementById('expenseId').value = '0';
    document.getElementById('description').value = '';
    categorySelect.value = '';
    newCategoryInput.value = '';
    document.getElementById('amount').value = '';
    document.getElementById('expenseDate').value = todayText();
    syncPickers();

    modalError.hidden = true;
    showNewCategory();
    expenseModal.showModal();
}

// Opens the form filled with an existing expense.
function openEditModal(expense) {
    setMode(true);

    document.getElementById('expenseId').value = expense.id;
    document.getElementById('description').value = expense.description;
    categorySelect.value = expense.category;
    newCategoryInput.value = '';
    document.getElementById('amount').value = Number(expense.amount).toFixed(2);
    document.getElementById('expenseDate').value = expense.expense_date;
    syncPickers();

    modalError.hidden = true;
    showNewCategory();
    expenseModal.showModal();
}

// Opens the "are you sure?" pop-up for one expense.
function openDeleteModal(expense) {
    document.getElementById('deleteId').value = expense.id;
    document.getElementById('deleteText').textContent =
        '"' + expense.description + '" (' + formatPeso(expense.amount) + ') ' +
        'will be removed. This cannot be undone.';
    deleteModal.showModal();
}

// Finds an expense in the loaded list by its id.
function findExpense(id) {
    return expenses.find(function (expense) {
        return String(expense.id) === String(id);
    });
}

// ---------- Form events ----------

// Save: creates a new expense, or updates one when the id is not 0.
expenseForm.addEventListener('submit', async function (event) {
    event.preventDefault();

    const id = document.getElementById('expenseId').value;
    const isEdit = id !== '0';

    let category = categorySelect.value;

    if (category === '__new__') {
        category = newCategoryInput.value;
    }

    const body = {
        description: document.getElementById('description').value,
        category: category,
        amount: document.getElementById('amount').value,
        expense_date: document.getElementById('expenseDate').value,
    };

    if (body.category.trim() === '' && categorySelect.value === '') {
        showModalError(['Please choose a category.']);
        return;
    }

    if (body.expense_date === '') {
        showModalError(['Please choose a date.']);
        return;
    }

    modalError.hidden = true;
    saveButton.disabled = true;

    let result;

    if (isEdit) {
        result = await request('/api/expenses/' + id, 'PUT', body);
    } else {
        result = await request('/api/expenses', 'POST', body);
    }

    saveButton.disabled = false;

    if (!result.ok) {
        showModalError(result.errors);
        return;
    }

    expenseModal.close();
    showFlash(isEdit ? 'Expense updated.' : 'Expense saved.');
    loadData();
});

// Delete: runs after the person confirms in the pop-up.
deleteForm.addEventListener('submit', async function (event) {
    event.preventDefault();

    const id = document.getElementById('deleteId').value;

    deleteButton.disabled = true;

    const result = await request('/api/expenses/' + id, 'DELETE');

    deleteButton.disabled = false;
    deleteModal.close();

    if (!result.ok) {
        showFlash(result.errors.join(' '), true);
        return;
    }

    showFlash('Expense deleted.');
    loadData();
});

// ---------- Page events ----------

// Edit and Delete buttons inside the table rows.
document.getElementById('expenseBody').addEventListener('click', function (event) {
    const editButton = event.target.closest('.edit-btn');
    const deleteBtn = event.target.closest('.delete-btn');

    if (editButton) {
        const expense = findExpense(editButton.dataset.id);

        if (expense) {
            openEditModal(expense);
        }
    }

    if (deleteBtn) {
        const expense = findExpense(deleteBtn.dataset.id);

        if (expense) {
            openDeleteModal(expense);
        }
    }
});

// Date range: Apply reloads the data, Clear removes both dates.
document.getElementById('filterForm').addEventListener('submit', function (event) {
    event.preventDefault();
    loadData();
});

document.getElementById('clearFilter').addEventListener('click', function () {
    startInput.value = '';
    endInput.value = '';
    syncPickers();
    loadData();
});

// Both "Add expense" buttons open the same form.
document.getElementById('openAdd').addEventListener('click', openAddModal);
document.getElementById('emptyAdd').addEventListener('click', openAddModal);

// Cancel and X buttons close the pop-up they sit in.
document.querySelectorAll('.close-modal').forEach(function (button) {
    button.addEventListener('click', function () {
        button.closest('dialog').close();
    });
});

// Clicking the dark area outside a pop-up closes it.
[expenseModal, deleteModal].forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
            dialog.close();
        }
    });
});

categorySelect.addEventListener('change', showNewCategory);

// Search and category filter work on the loaded list, so no server call is needed.
searchBox.addEventListener('input', function () {
    currentPage = 1;
    renderTable();
});

categoryFilter.addEventListener('change', function () {
    currentPage = 1;
    renderTable();
});

// Page buttons under the table.
document.getElementById('pagination').addEventListener('click', function (event) {
    const button = event.target.closest('.page-btn');

    if (button && !button.disabled) {
        currentPage = Number(button.dataset.page);
        renderTable();
    }
});

// ---------- Start ----------

loadData();
