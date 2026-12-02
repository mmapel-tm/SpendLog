/*
 * pickers.js
 * Replaces the browser's own dropdowns and date inputs with custom ones
 * that look the same on every device.
 *
 * How to use it in index.html:
 *   <select data-title="Category">...</select>
 *       -> becomes a button that opens a list. data-title is the list heading.
 *   <input type="date" data-empty="Date" data-clearable="1">
 *       -> becomes a button that opens a calendar.
 *          data-empty   = text shown while no date is chosen
 *          data-clearable="1" = show a Clear button in the calendar
 *
 * The real <select> / <input> stay on the page (hidden), so reading
 * select.value or input.value still works everywhere else.
 *
 * Needs: format.js loaded first.
 */

// ---------- Elements ----------

const optionModal = document.getElementById('optionModal');
const optionList = document.getElementById('optionList');
const optionTitle = document.getElementById('optionTitle');

const calendarModal = document.getElementById('calendarModal');
const calendarTitle = document.getElementById('calTitle');
const calendarGrid = document.getElementById('calGrid');
const calendarClear = document.getElementById('calClear');

// ---------- State ----------

const selectPickers = [];            // every select turned into a picker
const datePickers = [];              // every date input turned into a picker

let calendarInput = null;            // the date input the calendar is editing
let calendarMonth = new Date();      // the month the calendar is showing

// ---------- Date helpers ----------

// 'YYYY-MM-DD' -> Date
function parseDate(text) {
    const parts = text.split('-');

    return new Date(parts[0], parts[1] - 1, parts[2]);
}

// Date -> 'YYYY-MM-DD'
function dateToText(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return date.getFullYear() + '-' + month + '-' + day;
}

// ---------- Picker buttons ----------

// Creates the visible button and places it right before the real input.
function makeButton(input, extraClass) {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'picker-btn ' + extraClass;
    input.parentNode.insertBefore(button, input);

    return button;
}

// Shows the selected option's text on the dropdown button.
function syncSelect(select) {
    const option = select.options[select.selectedIndex];

    select.pickerButton.textContent = option ? option.textContent : '';
    select.pickerButton.classList.toggle('empty', select.value === '' && select.id === 'category');
}

// Shows the chosen date (or the placeholder text) on the date button.
function syncDate(input) {
    const hasValue = input.value !== '';

    input.pickerButton.textContent = hasValue ? formatDate(input.value) : input.dataset.empty;
    input.pickerButton.classList.toggle('empty', !hasValue);
}

// Call this after changing any select or date value from code.
function syncPickers() {
    selectPickers.forEach(syncSelect);
    datePickers.forEach(syncDate);
}

// ---------- Dropdown list ----------

// Opens the pop-up list with all options of the given select.
function openOptions(select) {
    optionTitle.textContent = select.dataset.title;
    optionList.innerHTML = '';

    Array.from(select.options).forEach(function (option) {
        const item = document.createElement('button');
        const label = document.createElement('span');

        item.type = 'button';
        item.className = 'option' + (option.value === select.value ? ' selected' : '');
        label.textContent = option.textContent;
        item.appendChild(label);
        item.appendChild(document.createElement('i'));

        // Choosing an option updates the real select and fires its change event.
        item.addEventListener('click', function () {
            select.value = option.value;
            syncSelect(select);
            select.dispatchEvent(new Event('change'));
            optionModal.close();
        });

        optionList.appendChild(item);
    });

    optionModal.showModal();
}

function makeSelectPicker(select) {
    const button = makeButton(select, '');

    select.classList.add('native-hidden');
    select.pickerButton = button;
    selectPickers.push(select);

    button.addEventListener('click', function () {
        openOptions(select);
    });

    syncSelect(select);
}

// ---------- Calendar ----------

// Draws the days of calendarMonth into the calendar grid.
function drawCalendar() {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const today = todayText();

    calendarTitle.textContent = calendarMonth.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
    });
    calendarGrid.innerHTML = '';

    // Empty cells so day 1 lands under the correct weekday.
    for (let i = 0; i < firstDay; i++) {
        calendarGrid.appendChild(document.createElement('span'));
    }

    for (let day = 1; day <= totalDays; day++) {
        const text = dateToText(new Date(year, month, day));
        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'day';
        button.textContent = day;
        button.dataset.date = text;

        if (text === today) {
            button.classList.add('today');
        }

        if (text === calendarInput.value) {
            button.classList.add('selected');
        }

        calendarGrid.appendChild(button);
    }
}

// Opens the calendar on the month of the current value (or today).
function openCalendar(input) {
    const start = input.value !== '' ? parseDate(input.value) : new Date();

    calendarInput = input;
    calendarMonth = new Date(start.getFullYear(), start.getMonth(), 1);
    calendarClear.hidden = input.dataset.clearable !== '1';

    drawCalendar();
    calendarModal.showModal();
}

// Saves the chosen date into the real input and closes the calendar.
// Passing '' clears the date.
function chooseDate(text) {
    calendarInput.value = text;
    syncDate(calendarInput);
    calendarInput.dispatchEvent(new Event('change'));
    calendarModal.close();
}

function makeDatePicker(input) {
    const button = makeButton(input, 'date');

    input.type = 'hidden';
    input.pickerButton = button;
    datePickers.push(input);

    button.addEventListener('click', function () {
        openCalendar(input);
    });

    syncDate(input);
}

// ---------- Events ----------

// Click on a day number.
calendarGrid.addEventListener('click', function (event) {
    const day = event.target.closest('.day');

    if (day) {
        chooseDate(day.dataset.date);
    }
});

// Previous / next month arrows.
document.getElementById('calPrev').addEventListener('click', function () {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
    drawCalendar();
});

document.getElementById('calNext').addEventListener('click', function () {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
    drawCalendar();
});

document.getElementById('calToday').addEventListener('click', function () {
    chooseDate(todayText());
});

calendarClear.addEventListener('click', function () {
    chooseDate('');
});

// Clicking the dark area outside a pop-up closes it.
[optionModal, calendarModal].forEach(function (dialog) {
    dialog.addEventListener('click', function (event) {
        if (event.target === dialog) {
            dialog.close();
        }
    });
});

// Any button with .close-picker closes the pop-up it sits in.
document.querySelectorAll('.close-picker').forEach(function (button) {
    button.addEventListener('click', function () {
        button.closest('dialog').close();
    });
});

// ---------- Start ----------

document.querySelectorAll('select[data-title]').forEach(makeSelectPicker);
document.querySelectorAll('input[type="date"]').forEach(makeDatePicker);
