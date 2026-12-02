/*
 * format.js
 * Small helpers that turn raw values into text for the screen.
 * Dates are always handled as 'YYYY-MM-DD' text.
 */

// Makes text safe to put inside HTML (stops <script> tricks).
function escapeHtml(text) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

    return String(text).replace(/[&<>"']/g, function (letter) {
        return map[letter];
    });
}

// 1234.5 -> '₱1,234.50'
function formatPeso(amount) {
    return '₱' + Number(amount).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

// '2026-11-28' -> 'Nov 28, 2026'
function formatDate(text) {
    const parts = text.split('-');
    const date = new Date(parts[0], parts[1] - 1, parts[2]);

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

// '2026-11' -> 'November 2026'
function formatMonth(text) {
    const parts = text.split('-');
    const date = new Date(parts[0], parts[1] - 1, 1);

    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// Today's date as 'YYYY-MM-DD' (uses the visitor's local time).
function todayText() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return now.getFullYear() + '-' + month + '-' + day;
}
