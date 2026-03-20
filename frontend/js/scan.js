const form = document.getElementById('scan-form');
const input = document.getElementById('url-input');
const btn = document.getElementById('scan-btn');
const btnText = btn.querySelector('.btn-text');
const btnLoading = btn.querySelector('.btn-loading');
const errorMsg = document.getElementById('error-msg');

// Auth helper
function getToken() { return localStorage.getItem('wp_token'); }
function getHeaders() {
  const h = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) h['Authorization'] = 'Bearer ' + token;
  return h;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = input.value.trim();
  if (!url) return;

  btn.disabled = true;
  btnText.hidden = true;
  btnLoading.hidden = false;
  errorMsg.hidden = true;

  try {
    const res = await fetch('/api/scan', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ url }),
    });

    const data = await res.json();

    if (!res.ok) {
      if (data.error === 'quota_exceeded') {
        showError(data.message);
        // Show upgrade link
        const link = document.createElement('a');
        link.href = getToken() ? '/pricing.html' : '/login.html';
        link.textContent = getToken() ? ' Upgrade now' : ' Sign up for more';
        link.style.color = '#6366f1';
        errorMsg.appendChild(link);
        return;
      }
      showError(data.message || 'Something went wrong. Please try again.');
      return;
    }

    window.location.href = '/report.html?id=' + data.id;
  } catch (err) {
    showError('Network error. Please check your connection and try again.');
  } finally {
    btn.disabled = false;
    btnText.hidden = false;
    btnLoading.hidden = true;
  }
});

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.hidden = false;
}

// Update nav based on auth
function updateNav() {
  const authLink = document.getElementById('nav-auth');
  if (!authLink) return;

  const token = getToken();
  if (token) {
    authLink.href = '/dashboard.html';
    authLink.textContent = 'Dashboard';
  }
}

// Load recent scans
async function loadRecent() {
  try {
    const res = await fetch('/api/recent');
    const data = await res.json();

    if (data.scans && data.scans.length > 0) {
      const list = document.getElementById('recent-list');
      list.innerHTML = data.scans.map(scan => {
        const domain = new URL(scan.url).hostname;
        const ago = timeAgo(scan.scanned_at);
        const color = scoreColor(scan.overall_score);
        return `<div class="recent-item">
          <a href="/report.html?id=${scan.id}">${domain}</a>
          <span class="recent-score" style="color:${color}">${scan.overall_score}/100</span>
          <span class="recent-time">${ago}</span>
        </div>`;
      }).join('');
    }
  } catch {
    // Silent fail
  }
}

function scoreColor(score) {
  if (score >= 90) return '#22c55e';
  if (score >= 70) return '#84cc16';
  if (score >= 50) return '#f59e0b';
  return '#ef4444';
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + ' min ago';
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours + 'h ago';
  return Math.floor(hours / 24) + 'd ago';
}

updateNav();
loadRecent();
