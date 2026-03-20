export function validateUrl(input: string): { valid: boolean; url: string; error?: string } {
  let urlStr = input.trim();

  if (!urlStr) {
    return { valid: false, url: '', error: 'Please provide a URL.' };
  }

  // Add https:// if no protocol
  if (!/^https?:\/\//i.test(urlStr)) {
    urlStr = 'https://' + urlStr;
  }

  try {
    const parsed = new URL(urlStr);

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, url: '', error: 'Only HTTP and HTTPS URLs are supported.' };
    }

    if (!parsed.hostname.includes('.')) {
      return { valid: false, url: '', error: 'Please provide a valid domain name.' };
    }

    // Block private/local IPs
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host.startsWith('192.168.') || host.startsWith('10.') || host.startsWith('172.')) {
      return { valid: false, url: '', error: 'Cannot scan local or private addresses.' };
    }

    return { valid: true, url: parsed.toString() };
  } catch {
    return { valid: false, url: '', error: "That doesn't look like a valid URL. Try something like https://example.com" };
  }
}

export async function hashUrl(url: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(url);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function hashIp(ip: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(ip + '_webpulse_salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
