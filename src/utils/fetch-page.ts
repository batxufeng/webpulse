import { PageData } from '../checkers/types';

export async function fetchPage(url: string): Promise<PageData> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const start = Date.now();
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'WebPulse/1.0 (https://webpulse.dev; Website Health Scanner)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      redirect: 'follow',
    });
    const ttfb = Date.now() - start;

    const html = await response.text();
    // Limit to 512KB to avoid memory issues
    const truncatedHtml = html.length > 512 * 1024 ? html.slice(0, 512 * 1024) : html;

    return {
      url: response.url,
      html: truncatedHtml,
      headers: response.headers,
      ttfb,
      htmlSizeBytes: new TextEncoder().encode(html).length,
      statusCode: response.status,
    };
  } finally {
    clearTimeout(timeout);
  }
}
