import { CheckResult, CategoryResult, PageData } from './types';
import { getTagContent, getMetaContent, getHtmlLang, getAllHeadings, getAllTags, getTagAttribute } from '../utils/html-parser';
import { computeGrade } from '../scoring';

export function checkSEO(page: PageData): CategoryResult {
  const checks: CheckResult[] = [
    checkTitle(page),
    checkMetaDescription(page),
    checkH1(page),
    checkHeadingHierarchy(page),
    checkOpenGraph(page),
    checkCanonical(page),
    checkMetaRobots(page),
    checkLang(page),
  ];

  const weights = [0.20, 0.15, 0.15, 0.10, 0.10, 0.10, 0.10, 0.10];
  const score = Math.round(checks.reduce((sum, c, i) => sum + c.score * weights[i], 0));

  return { score, grade: computeGrade(score), checks };
}

function checkTitle(page: PageData): CheckResult {
  const title = getTagContent(page.html, 'title');

  if (!title) {
    return { name: 'title', label: 'Title Tag', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a <title> tag. Keep it between 30-60 characters.' };
  }

  const len = title.length;
  if (len >= 30 && len <= 60) {
    return { name: 'title', label: 'Title Tag', value: `"${title}" (${len} chars)`, score: 100, status: 'pass', recommendation: null };
  } else if (len < 30) {
    return { name: 'title', label: 'Title Tag', value: `"${title}" (${len} chars)`, score: 60, status: 'warn', recommendation: 'Title is too short. Aim for 30-60 characters for better SEO.' };
  } else {
    return { name: 'title', label: 'Title Tag', value: `"${title.slice(0, 50)}..." (${len} chars)`, score: 60, status: 'warn', recommendation: 'Title is too long. Keep it under 60 characters to avoid truncation in search results.' };
  }
}

function checkMetaDescription(page: PageData): CheckResult {
  const desc = getMetaContent(page.html, 'description');

  if (!desc) {
    return { name: 'meta_description', label: 'Meta Description', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a meta description. Keep it between 120-160 characters.' };
  }

  const len = desc.length;
  if (len >= 120 && len <= 160) {
    return { name: 'meta_description', label: 'Meta Description', value: `${len} characters`, score: 100, status: 'pass', recommendation: null };
  } else if (len < 120) {
    return { name: 'meta_description', label: 'Meta Description', value: `${len} characters`, score: 60, status: 'warn', recommendation: 'Meta description is short. Aim for 120-160 characters.' };
  } else {
    return { name: 'meta_description', label: 'Meta Description', value: `${len} characters`, score: 60, status: 'warn', recommendation: 'Meta description is too long. Keep it under 160 characters to avoid truncation.' };
  }
}

function checkH1(page: PageData): CheckResult {
  const headings = getAllHeadings(page.html);
  const h1s = headings.filter(h => h.level === 1);

  if (h1s.length === 0) {
    return { name: 'h1', label: 'H1 Tag', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add exactly one H1 tag to define the main heading of the page.' };
  } else if (h1s.length === 1) {
    return { name: 'h1', label: 'H1 Tag', value: `"${h1s[0].text.slice(0, 60)}"`, score: 100, status: 'pass', recommendation: null };
  } else {
    return { name: 'h1', label: 'H1 Tag', value: `${h1s.length} H1 tags found`, score: 50, status: 'warn', recommendation: 'Use only one H1 tag per page. Use H2-H6 for subheadings.' };
  }
}

function checkHeadingHierarchy(page: PageData): CheckResult {
  const headings = getAllHeadings(page.html);
  if (headings.length === 0) {
    return { name: 'heading_hierarchy', label: 'Heading Hierarchy', value: 'No headings found', score: 40, status: 'warn', recommendation: 'Add structured headings (H1-H6) to organize your content.' };
  }

  let skips = 0;
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level > headings[i - 1].level + 1) {
      skips++;
    }
  }

  if (skips === 0) {
    return { name: 'heading_hierarchy', label: 'Heading Hierarchy', value: `${headings.length} headings, proper hierarchy`, score: 100, status: 'pass', recommendation: null };
  } else {
    return { name: 'heading_hierarchy', label: 'Heading Hierarchy', value: `${skips} level skip(s)`, score: 50, status: 'warn', recommendation: `Heading levels skip ${skips} time(s). Use sequential levels (H1→H2→H3) without skipping.` };
  }
}

function checkOpenGraph(page: PageData): CheckResult {
  const ogTitle = getMetaContent(page.html, 'og:title');
  const ogDesc = getMetaContent(page.html, 'og:description');
  const ogImage = getMetaContent(page.html, 'og:image');

  const present = [ogTitle, ogDesc, ogImage].filter(Boolean).length;

  if (present === 3) {
    return { name: 'open_graph', label: 'Open Graph Tags', value: 'All present (title, description, image)', score: 100, status: 'pass', recommendation: null };
  } else if (present > 0) {
    const missing = [!ogTitle && 'og:title', !ogDesc && 'og:description', !ogImage && 'og:image'].filter(Boolean);
    return { name: 'open_graph', label: 'Open Graph Tags', value: `${present}/3 present`, score: 50, status: 'warn', recommendation: `Missing: ${missing.join(', ')}. Add these for better social media sharing.` };
  } else {
    return { name: 'open_graph', label: 'Open Graph Tags', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add og:title, og:description, and og:image meta tags for social media previews.' };
  }
}

function checkCanonical(page: PageData): CheckResult {
  const links = getAllTags(page.html, 'link');
  const canonical = links.find(l => getTagAttribute(l, 'rel')?.toLowerCase() === 'canonical');

  if (canonical) {
    const href = getTagAttribute(canonical, 'href') || '';
    return { name: 'canonical', label: 'Canonical URL', value: href.slice(0, 60), score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'canonical', label: 'Canonical URL', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a <link rel="canonical"> tag to prevent duplicate content issues.' };
}

function checkMetaRobots(page: PageData): CheckResult {
  const robots = getMetaContent(page.html, 'robots');

  if (!robots) {
    return { name: 'meta_robots', label: 'Meta Robots', value: 'Not set (default: index, follow)', score: 100, status: 'pass', recommendation: null };
  }

  if (robots.toLowerCase().includes('noindex')) {
    return { name: 'meta_robots', label: 'Meta Robots', value: `"${robots}"`, score: 20, status: 'warn', recommendation: 'This page has noindex set — search engines will not index it. Remove noindex if this page should appear in search results.' };
  }

  return { name: 'meta_robots', label: 'Meta Robots', value: `"${robots}"`, score: 100, status: 'pass', recommendation: null };
}

function checkLang(page: PageData): CheckResult {
  const lang = getHtmlLang(page.html);

  if (lang) {
    return { name: 'lang', label: 'Language Declaration', value: `lang="${lang}"`, score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'lang', label: 'Language Declaration', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a lang attribute to the <html> tag (e.g., <html lang="en">).' };
}
