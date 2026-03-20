const GRADE_COLORS = { A: '#22c55e', B: '#84cc16', C: '#f59e0b', D: '#ef4444' };
const GRADE_MESSAGES = {
  A: 'Excellent! Your site is in great shape.',
  B: 'Good, with room to improve.',
  C: 'Needs work. We found several issues to fix.',
  D: 'Poor. Significant issues detected — let\'s fix them.',
};
const STATUS_ICONS = { pass: '\u2705', warn: '\u26A0\uFE0F', fail: '\u274C' };
const CATEGORY_LABELS = {
  performance: 'Performance',
  seo: 'SEO',
  security: 'Security',
  accessibility: 'Accessibility',
};

async function loadReport() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');

  if (!id) {
    showError();
    return;
  }

  try {
    const res = await fetch('/api/report/' + id);
    if (!res.ok) {
      showError();
      return;
    }

    const data = await res.json();
    renderReport(data);
  } catch {
    showError();
  }
}

function showError() {
  document.getElementById('report-loading').hidden = true;
  document.getElementById('report-error').hidden = false;
}

function renderReport(data) {
  document.getElementById('report-loading').hidden = true;
  document.getElementById('report-content').hidden = false;

  // Title
  document.title = `WebPulse Report — ${data.url}`;

  // Header
  document.getElementById('report-url').textContent = data.url;
  document.getElementById('report-date').textContent = 'Scanned: ' + new Date(data.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  // Overall score
  const grade = getGrade(data.scores.overall);
  const color = GRADE_COLORS[grade];
  const circle = document.getElementById('overall-circle');
  circle.style.borderColor = color;
  document.getElementById('overall-score').textContent = data.scores.overall;
  document.getElementById('overall-score').style.color = color;
  document.getElementById('overall-grade').textContent = grade;
  document.getElementById('overall-grade').style.color = color;
  document.getElementById('overall-message').textContent = GRADE_MESSAGES[grade];

  // Score cards
  const categories = ['performance', 'seo', 'security', 'accessibility'];
  categories.forEach(cat => {
    const card = document.getElementById('card-' + cat);
    const score = data.scores[cat];
    const g = getGrade(score);
    card.querySelector('.card-score').textContent = score;
    card.querySelector('.card-score').style.color = GRADE_COLORS[g];
    card.style.borderColor = GRADE_COLORS[g];
  });

  // Detail sections
  categories.forEach(cat => {
    const section = document.getElementById('details-' + cat);
    const detail = data.details[cat];
    section.innerHTML = renderDetailSection(cat, detail);
  });

  // Share button
  document.getElementById('share-btn').addEventListener('click', () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      const btn = document.getElementById('share-btn');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Share'; }, 2000);
    });
  });
}

function renderDetailSection(category, detail) {
  const color = GRADE_COLORS[detail.grade];
  const label = CATEGORY_LABELS[category];

  let checksHTML = detail.checks.map(check => {
    const icon = STATUS_ICONS[check.status];
    const recHTML = check.recommendation
      ? `<div class="check-rec">${escapeHtml(check.recommendation)}</div>`
      : '';
    return `<div class="check-item">
      <span class="check-icon">${icon}</span>
      <div class="check-info">
        <div class="check-label">${escapeHtml(check.label)}</div>
        <div class="check-value">${escapeHtml(check.value)}</div>
        ${recHTML}
      </div>
    </div>`;
  }).join('');

  return `
    <div class="detail-header">
      <span class="detail-title">${label}</span>
      <span class="detail-score" style="color:${color}">${detail.score}/100 — ${detail.grade}</span>
    </div>
    <div class="check-list">${checksHTML}</div>
  `;
}

function getGrade(score) {
  if (score >= 90) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

loadReport();
