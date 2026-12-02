/*
 * insights.js
 * Fills the "Insights" box with this month's top category,
 * average spent per day and biggest expense.
 *
 * Needs: api.js and format.js loaded first.
 * Called by script.js every time the data is reloaded.
 */

const insightsSection = document.getElementById('insightsSection');
const insightsBox = document.getElementById('insightsGrid');

// Builds one line of the insights list.
function insightRow(label, value) {
    return '<li><span>' + label + '</span><b>' + value + '</b></li>';
}

async function loadInsights() {
    const month = todayText().slice(0, 7);
    const result = await request('/api/insights?month=' + month, 'GET');

    // If the request fails, simply hide the whole box.
    if (!result.ok) {
        insightsSection.hidden = true;
        return;
    }

    const data = result.data;
    const total = Number(data.total);
    const day = new Date().getDate();

    let topText = 'None yet';
    let biggestText = 'None yet';

    // Top category and its share of this month's spending.
    if (data.top) {
        const share = Math.round((Number(data.top.total) / total) * 100);

        topText = escapeHtml(data.top.category) + ' · ' + share + '%';
    }

    // Biggest single expense this month.
    if (data.biggest) {
        biggestText = formatPeso(data.biggest.amount) + ' · ' + escapeHtml(data.biggest.description);
    }

    let html = '<ul class="insight-list">';
    html += insightRow('Top category', topText);
    html += insightRow('Average per day', formatPeso(total / day));
    html += insightRow('Biggest expense', biggestText);
    html += '</ul>';

    insightsBox.innerHTML = html;
    insightsSection.hidden = false;
}
