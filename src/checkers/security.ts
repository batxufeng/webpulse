import { CheckResult, CategoryResult, PageData } from './types';
import { computeGrade } from '../scoring';

export function checkSecurity(page: PageData): CategoryResult {
  const checks: CheckResult[] = [
    checkHTTPS(page),
    checkHSTS(page),
    checkCSP(page),
    checkContentTypeOptions(page),
    checkFrameOptions(page),
    checkXSSProtection(page),
    checkReferrerPolicy(page),
    checkPermissionsPolicy(page),
    checkServerHeader(page),
  ];

  const weights = [0.20, 0.15, 0.15, 0.10, 0.10, 0.05, 0.10, 0.10, 0.05];
  const score = Math.round(checks.reduce((sum, c, i) => sum + c.score * weights[i], 0));

  return { score, grade: computeGrade(score), checks };
}

function checkHTTPS(page: PageData): CheckResult {
  const isHttps = page.url.startsWith('https://');
  if (isHttps) {
    return { name: 'https', label: 'HTTPS', value: 'Enabled', score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'https', label: 'HTTPS', value: 'Not enabled', score: 0, status: 'fail', recommendation: 'Enable HTTPS. Get a free certificate from Let\'s Encrypt or use Cloudflare.' };
}

function checkHSTS(page: PageData): CheckResult {
  const hsts = page.headers.get('strict-transport-security');
  if (!hsts) {
    return { name: 'hsts', label: 'HTTP Strict Transport Security', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add Strict-Transport-Security header with max-age of at least 31536000 (1 year).' };
  }

  const maxAgeMatch = hsts.match(/max-age=(\d+)/);
  const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1]) : 0;

  if (maxAge >= 31536000) {
    return { name: 'hsts', label: 'HTTP Strict Transport Security', value: `max-age=${maxAge}`, score: 100, status: 'pass', recommendation: null };
  } else {
    return { name: 'hsts', label: 'HTTP Strict Transport Security', value: `max-age=${maxAge}`, score: 50, status: 'warn', recommendation: 'HSTS max-age is less than 1 year. Set max-age to at least 31536000.' };
  }
}

function checkCSP(page: PageData): CheckResult {
  const csp = page.headers.get('content-security-policy');
  if (csp) {
    return { name: 'csp', label: 'Content Security Policy', value: 'Present', score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'csp', label: 'Content Security Policy', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a Content-Security-Policy header to prevent XSS and injection attacks.' };
}

function checkContentTypeOptions(page: PageData): CheckResult {
  const val = page.headers.get('x-content-type-options');
  if (val?.toLowerCase() === 'nosniff') {
    return { name: 'content_type_options', label: 'X-Content-Type-Options', value: 'nosniff', score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'content_type_options', label: 'X-Content-Type-Options', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add "X-Content-Type-Options: nosniff" header to prevent MIME-type sniffing.' };
}

function checkFrameOptions(page: PageData): CheckResult {
  const val = page.headers.get('x-frame-options');
  if (val) {
    const upper = val.toUpperCase();
    if (upper === 'DENY' || upper === 'SAMEORIGIN') {
      return { name: 'frame_options', label: 'X-Frame-Options', value: val, score: 100, status: 'pass', recommendation: null };
    }
  }
  return { name: 'frame_options', label: 'X-Frame-Options', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add "X-Frame-Options: DENY" or "SAMEORIGIN" to prevent clickjacking.' };
}

function checkXSSProtection(page: PageData): CheckResult {
  const val = page.headers.get('x-xss-protection');
  if (val) {
    return { name: 'xss_protection', label: 'X-XSS-Protection', value: val, score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'xss_protection', label: 'X-XSS-Protection', value: 'Missing', score: 30, status: 'warn', recommendation: 'Consider adding X-XSS-Protection header (though modern browsers rely on CSP instead).' };
}

function checkReferrerPolicy(page: PageData): CheckResult {
  const val = page.headers.get('referrer-policy');
  if (val) {
    return { name: 'referrer_policy', label: 'Referrer-Policy', value: val, score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'referrer_policy', label: 'Referrer-Policy', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a Referrer-Policy header (e.g., "strict-origin-when-cross-origin").' };
}

function checkPermissionsPolicy(page: PageData): CheckResult {
  const val = page.headers.get('permissions-policy');
  if (val) {
    return { name: 'permissions_policy', label: 'Permissions-Policy', value: 'Present', score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'permissions_policy', label: 'Permissions-Policy', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a Permissions-Policy header to control browser feature access.' };
}

function checkServerHeader(page: PageData): CheckResult {
  const server = page.headers.get('server');
  if (!server) {
    return { name: 'server_header', label: 'Server Header', value: 'Not exposed', score: 100, status: 'pass', recommendation: null };
  }

  // Check if version is exposed (e.g., "Apache/2.4.51" or "nginx/1.21.0")
  if (/\/[\d.]+/.test(server)) {
    return { name: 'server_header', label: 'Server Header', value: `"${server}" (version exposed)`, score: 20, status: 'warn', recommendation: 'Server version is exposed. Remove version info to reduce attack surface.' };
  }

  return { name: 'server_header', label: 'Server Header', value: `"${server}"`, score: 70, status: 'pass', recommendation: null };
}
