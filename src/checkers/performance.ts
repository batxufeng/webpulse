import { CheckResult, CategoryResult, PageData } from './types';
import { getHeadSection, getAllTags, getTagAttribute, countTags } from '../utils/html-parser';
import { computeGrade } from '../scoring';

export function checkPerformance(page: PageData): CategoryResult {
  const checks: CheckResult[] = [
    checkTTFB(page),
    checkHtmlSize(page),
    checkResourceCount(page),
    checkCompression(page),
    checkRenderBlocking(page),
    checkImageOptimization(page),
  ];

  const weights = [0.25, 0.15, 0.20, 0.15, 0.15, 0.10];
  const score = Math.round(checks.reduce((sum, c, i) => sum + c.score * weights[i], 0));

  return { score, grade: computeGrade(score), checks };
}

function checkTTFB(page: PageData): CheckResult {
  const ms = page.ttfb;
  let score: number, status: CheckResult['status'], recommendation: string | null;

  if (ms < 200) {
    score = 100; status = 'pass'; recommendation = null;
  } else if (ms < 400) {
    score = 80; status = 'pass'; recommendation = null;
  } else if (ms < 600) {
    score = 60; status = 'warn'; recommendation = 'Consider using a CDN or optimizing server response time.';
  } else {
    score = Math.max(0, 40 - Math.floor((ms - 600) / 50));
    status = 'fail';
    recommendation = 'Server response is very slow. Use a CDN, enable caching, or upgrade hosting.';
  }

  return { name: 'ttfb', label: 'Time to First Byte', value: `${ms}ms`, score, status, recommendation };
}

function checkHtmlSize(page: PageData): CheckResult {
  const kb = Math.round(page.htmlSizeBytes / 1024);
  let score: number, status: CheckResult['status'], recommendation: string | null;

  if (kb < 100) {
    score = 100; status = 'pass'; recommendation = null;
  } else if (kb < 300) {
    score = 75; status = 'warn'; recommendation = 'HTML is moderately large. Consider removing inline styles/scripts.';
  } else if (kb < 500) {
    score = 50; status = 'warn'; recommendation = 'Large HTML document. Minimize inline content and unused markup.';
  } else {
    score = 25; status = 'fail'; recommendation = 'HTML is very large. Remove unnecessary inline content, scripts, and styles.';
  }

  return { name: 'html_size', label: 'HTML Size', value: `${kb} KB`, score, status, recommendation };
}

function checkResourceCount(page: PageData): CheckResult {
  const scripts = countTags(page.html, 'script');
  const links = getAllTags(page.html, 'link').filter(t => getTagAttribute(t, 'rel')?.includes('stylesheet')).length;
  const imgs = countTags(page.html, 'img');
  const total = scripts + links + imgs;

  let score: number, status: CheckResult['status'], recommendation: string | null;

  if (total < 30) {
    score = 100; status = 'pass'; recommendation = null;
  } else if (total < 60) {
    score = 70; status = 'warn'; recommendation = `${total} resources found. Consider bundling scripts and lazy-loading images.`;
  } else if (total < 80) {
    score = 45; status = 'warn'; recommendation = `${total} resources is high. Bundle, minify, and lazy-load where possible.`;
  } else {
    score = 20; status = 'fail'; recommendation = `${total} resources is excessive. Significantly reduce scripts, styles, and images.`;
  }

  return { name: 'resource_count', label: 'Resource Count', value: `${total} (${scripts} scripts, ${links} styles, ${imgs} images)`, score, status, recommendation };
}

function checkCompression(page: PageData): CheckResult {
  const encoding = page.headers.get('content-encoding')?.toLowerCase() || '';
  const hasCompression = encoding.includes('br') || encoding.includes('gzip') || encoding.includes('deflate');

  if (hasCompression) {
    const type = encoding.includes('br') ? 'Brotli' : encoding.includes('gzip') ? 'Gzip' : 'Deflate';
    return { name: 'compression', label: 'Compression', value: `${type} enabled`, score: 100, status: 'pass', recommendation: null };
  }

  return { name: 'compression', label: 'Compression', value: 'Not enabled', score: 0, status: 'fail', recommendation: 'Enable Gzip or Brotli compression on your server to reduce transfer size.' };
}

function checkRenderBlocking(page: PageData): CheckResult {
  const head = getHeadSection(page.html);
  const scripts = getAllTags(head, 'script');
  const blocking = scripts.filter(s => {
    if (getTagAttribute(s, 'src') === null) return false; // inline scripts
    return !getTagAttribute(s, 'async') && !getTagAttribute(s, 'defer');
  });

  const blockingStyles = getAllTags(head, 'link').filter(l => {
    return getTagAttribute(l, 'rel') === 'stylesheet' && !getTagAttribute(l, 'media');
  });

  const total = blocking.length + blockingStyles.length;

  let score: number, status: CheckResult['status'], recommendation: string | null;
  if (total === 0) {
    score = 100; status = 'pass'; recommendation = null;
  } else if (total <= 3) {
    score = 60; status = 'warn'; recommendation = `${total} render-blocking resource(s). Add async or defer to scripts, and media queries to stylesheets.`;
  } else {
    score = 25; status = 'fail'; recommendation = `${total} render-blocking resources. Add async/defer to scripts and use media attributes on stylesheets.`;
  }

  return { name: 'render_blocking', label: 'Render-Blocking Resources', value: `${total} resources`, score, status, recommendation };
}

function checkImageOptimization(page: PageData): CheckResult {
  const imgs = getAllTags(page.html, 'img');
  if (imgs.length === 0) {
    return { name: 'image_optimization', label: 'Image Optimization', value: 'No images found', score: 100, status: 'pass', recommendation: null };
  }

  const withDimensions = imgs.filter(img => getTagAttribute(img, 'width') && getTagAttribute(img, 'height'));
  const ratio = withDimensions.length / imgs.length;

  // Check for modern formats in src
  const modernFormats = imgs.filter(img => {
    const src = getTagAttribute(img, 'src') || '';
    return /\.(webp|avif)(\?|$)/i.test(src);
  });
  const modernRatio = modernFormats.length / imgs.length;

  const dimensionScore = ratio >= 0.8 ? 50 : ratio >= 0.5 ? 30 : 10;
  const formatScore = modernRatio >= 0.5 ? 50 : modernRatio >= 0.2 ? 30 : 10;
  const score = dimensionScore + formatScore;

  let status: CheckResult['status'] = score >= 80 ? 'pass' : score >= 50 ? 'warn' : 'fail';
  let recommendation: string | null = null;

  const issues: string[] = [];
  if (ratio < 0.8) issues.push('add width/height attributes to images to prevent layout shift');
  if (modernRatio < 0.5) issues.push('use modern formats (WebP, AVIF) for better compression');
  if (issues.length > 0) recommendation = 'Consider: ' + issues.join('; ') + '.';

  return { name: 'image_optimization', label: 'Image Optimization', value: `${withDimensions.length}/${imgs.length} have dimensions, ${modernFormats.length}/${imgs.length} modern format`, score, status, recommendation };
}
