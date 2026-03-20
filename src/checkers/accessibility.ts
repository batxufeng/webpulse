import { CheckResult, CategoryResult, PageData } from './types';
import { getAllTags, getTagAttribute, getHtmlLang, getMetaContent, hasTag, getTagContent } from '../utils/html-parser';
import { computeGrade } from '../scoring';

export function checkAccessibility(page: PageData): CategoryResult {
  const checks: CheckResult[] = [
    checkImageAlt(page),
    checkFormLabels(page),
    checkLanguage(page),
    checkViewport(page),
    checkSemanticHTML(page),
    checkLinkText(page),
  ];

  const weights = [0.25, 0.20, 0.10, 0.15, 0.15, 0.15];
  const score = Math.round(checks.reduce((sum, c, i) => sum + c.score * weights[i], 0));

  return { score, grade: computeGrade(score), checks };
}

function checkImageAlt(page: PageData): CheckResult {
  const imgs = getAllTags(page.html, 'img');
  if (imgs.length === 0) {
    return { name: 'image_alt', label: 'Image Alt Text', value: 'No images found', score: 100, status: 'pass', recommendation: null };
  }

  const withAlt = imgs.filter(img => {
    const alt = getTagAttribute(img, 'alt');
    return alt !== null; // empty alt="" is valid (decorative images)
  });

  const ratio = withAlt.length / imgs.length;
  const missing = imgs.length - withAlt.length;

  if (ratio === 1) {
    return { name: 'image_alt', label: 'Image Alt Text', value: `All ${imgs.length} images have alt text`, score: 100, status: 'pass', recommendation: null };
  } else if (ratio >= 0.8) {
    return { name: 'image_alt', label: 'Image Alt Text', value: `${missing} of ${imgs.length} images missing alt`, score: 60, status: 'warn', recommendation: `Add alt attributes to the ${missing} image(s) missing them.` };
  } else {
    return { name: 'image_alt', label: 'Image Alt Text', value: `${missing} of ${imgs.length} images missing alt`, score: 20, status: 'fail', recommendation: `${missing} images are missing alt text. Add descriptive alt attributes to all images.` };
  }
}

function checkFormLabels(page: PageData): CheckResult {
  const inputs = getAllTags(page.html, 'input').filter(inp => {
    const type = getTagAttribute(inp, 'type')?.toLowerCase();
    return type !== 'hidden' && type !== 'submit' && type !== 'button' && type !== 'reset' && type !== 'image';
  });

  if (inputs.length === 0) {
    return { name: 'form_labels', label: 'Form Labels', value: 'No form inputs found', score: 100, status: 'pass', recommendation: null };
  }

  const labeled = inputs.filter(inp => {
    return getTagAttribute(inp, 'aria-label') || getTagAttribute(inp, 'aria-labelledby') || getTagAttribute(inp, 'id');
  });

  const ratio = labeled.length / inputs.length;
  const missing = inputs.length - labeled.length;

  if (ratio === 1) {
    return { name: 'form_labels', label: 'Form Labels', value: `All ${inputs.length} inputs have labels`, score: 100, status: 'pass', recommendation: null };
  } else if (ratio >= 0.7) {
    return { name: 'form_labels', label: 'Form Labels', value: `${missing} inputs without labels`, score: 50, status: 'warn', recommendation: `Add labels or aria-label to ${missing} input(s) for screen reader accessibility.` };
  } else {
    return { name: 'form_labels', label: 'Form Labels', value: `${missing} of ${inputs.length} inputs unlabeled`, score: 20, status: 'fail', recommendation: 'Most form inputs lack labels. Associate each input with a <label> or add aria-label.' };
  }
}

function checkLanguage(page: PageData): CheckResult {
  const lang = getHtmlLang(page.html);
  if (lang) {
    return { name: 'language', label: 'Language Declaration', value: `lang="${lang}"`, score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'language', label: 'Language Declaration', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add a lang attribute to <html> (e.g., <html lang="en">) for screen readers.' };
}

function checkViewport(page: PageData): CheckResult {
  const viewport = getMetaContent(page.html, 'viewport');
  if (viewport) {
    return { name: 'viewport', label: 'Viewport Meta Tag', value: 'Present', score: 100, status: 'pass', recommendation: null };
  }
  return { name: 'viewport', label: 'Viewport Meta Tag', value: 'Missing', score: 0, status: 'fail', recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> for mobile accessibility.' };
}

function checkSemanticHTML(page: PageData): CheckResult {
  const semanticTags = ['main', 'nav', 'header', 'footer', 'article', 'section', 'aside'];
  const found = semanticTags.filter(tag => hasTag(page.html, tag));

  if (found.length >= 4) {
    return { name: 'semantic_html', label: 'Semantic HTML', value: `Uses: ${found.join(', ')}`, score: 100, status: 'pass', recommendation: null };
  } else if (found.length >= 2) {
    return { name: 'semantic_html', label: 'Semantic HTML', value: `Uses: ${found.join(', ')}`, score: 60, status: 'warn', recommendation: 'Use more semantic HTML5 elements (main, nav, header, footer) instead of generic divs.' };
  } else if (found.length >= 1) {
    return { name: 'semantic_html', label: 'Semantic HTML', value: `Only uses: ${found.join(', ')}`, score: 30, status: 'warn', recommendation: 'Page uses mostly non-semantic markup. Switch to semantic elements for better accessibility.' };
  } else {
    return { name: 'semantic_html', label: 'Semantic HTML', value: 'No semantic elements found', score: 0, status: 'fail', recommendation: 'Use semantic HTML5 elements (<main>, <nav>, <header>, <footer>) for proper structure and accessibility.' };
  }
}

function checkLinkText(page: PageData): CheckResult {
  const links = getAllTags(page.html, 'a');
  if (links.length === 0) {
    return { name: 'link_text', label: 'Link Text Quality', value: 'No links found', score: 100, status: 'pass', recommendation: null };
  }

  const badPhrases = ['click here', 'here', 'read more', 'more', 'link'];
  let badLinks = 0;
  let emptyLinks = 0;

  for (const link of links) {
    const text = link.replace(/<[^>]*>/g, '').trim().toLowerCase();
    if (!text) {
      // Check for aria-label
      if (!getTagAttribute(link, 'aria-label') && !getTagAttribute(link, 'title')) {
        emptyLinks++;
      }
    } else if (badPhrases.includes(text)) {
      badLinks++;
    }
  }

  const issues = badLinks + emptyLinks;
  if (issues === 0) {
    return { name: 'link_text', label: 'Link Text Quality', value: `${links.length} links, all descriptive`, score: 100, status: 'pass', recommendation: null };
  } else if (issues <= 3) {
    return { name: 'link_text', label: 'Link Text Quality', value: `${issues} problematic link(s)`, score: 60, status: 'warn', recommendation: `Found ${emptyLinks} empty and ${badLinks} vague link(s). Use descriptive text like "View pricing" instead of "Click here".` };
  } else {
    return { name: 'link_text', label: 'Link Text Quality', value: `${issues} problematic links`, score: 20, status: 'fail', recommendation: `${issues} links have empty or vague text. Every link should describe its destination.` };
  }
}
