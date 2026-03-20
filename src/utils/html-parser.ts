// Lightweight HTML parsing utilities using regex (no DOM in Workers)

export function getTagContent(html: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = html.match(regex);
  return match ? match[1].trim() : null;
}

export function getMetaContent(html: string, nameOrProperty: string): string | null {
  // Match both name="..." and property="..."
  const regex = new RegExp(
    `<meta\\s+(?:[^>]*?(?:name|property)\\s*=\\s*["']${nameOrProperty}["'][^>]*?content\\s*=\\s*["']([^"']*)["']|[^>]*?content\\s*=\\s*["']([^"']*)["'][^>]*?(?:name|property)\\s*=\\s*["']${nameOrProperty}["'])`,
    'i'
  );
  const match = html.match(regex);
  return match ? (match[1] || match[2] || null) : null;
}

export function getHeadSection(html: string): string {
  const match = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  return match ? match[1] : '';
}

export function getAllTags(html: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}[^>]*(?:\\/>|>[\\s\\S]*?<\\/${tag}>|>)`, 'gi');
  return html.match(regex) || [];
}

export function getTagAttribute(tagHtml: string, attr: string): string | null {
  const regex = new RegExp(`${attr}\\s*=\\s*["']([^"']*)["']`, 'i');
  const match = tagHtml.match(regex);
  return match ? match[1] : null;
}

export function hasTag(html: string, tag: string): boolean {
  const regex = new RegExp(`<${tag}[\\s>]`, 'i');
  return regex.test(html);
}

export function countTags(html: string, tag: string): number {
  return getAllTags(html, tag).length;
}

export function getHtmlLang(html: string): string | null {
  const match = html.match(/<html[^>]*\slang\s*=\s*["']([^"']*)["']/i);
  return match ? match[1] : null;
}

export function getAllHeadings(html: string): { level: number; text: string }[] {
  const regex = /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi;
  const headings: { level: number; text: string }[] = [];
  let match;
  while ((match = regex.exec(html)) !== null) {
    headings.push({
      level: parseInt(match[1]),
      text: match[2].replace(/<[^>]*>/g, '').trim(),
    });
  }
  return headings;
}
