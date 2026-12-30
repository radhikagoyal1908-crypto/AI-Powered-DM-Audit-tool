import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

export function normalizeAndValidateUrl(rawInput: string): URL {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Please enter a website URL.');
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Invalid URL format. Please enter a valid domain such as https://example.com.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS websites can be audited.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not supported.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname.length > 253) {
    throw new Error('Invalid hostname in URL.');
  }

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Private or internal network addresses cannot be audited.');
  }

  // Require a valid public domain or public IP
  if (!net.isIP(hostname) && !hostname.includes('.')) {
    throw new Error('Please enter a complete public domain name (for example, example.com).');
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error('Private or reserved IP addresses cannot be audited.');
  }

  // Strip fragment for clean fetching
  parsed.hash = '';
  return parsed;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) return null;
    result = (result << 8) | num;
  }
  return result >>> 0;
}

function inCidr4(ip: string, base: string, prefixLen: number): boolean {
  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(base);
  if (ipInt === null || baseInt === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.toLowerCase().trim();

  if (net.isIPv4(cleaned)) {
    return (
      inCidr4(cleaned, '0.0.0.0', 8) ||
      inCidr4(cleaned, '10.0.0.0', 8) ||
      inCidr4(cleaned, '100.64.0.0', 10) ||
      inCidr4(cleaned, '127.0.0.0', 8) ||
      inCidr4(cleaned, '169.254.0.0', 16) ||
      inCidr4(cleaned, '172.16.0.0', 12) ||
      inCidr4(cleaned, '192.0.0.0', 24) ||
      inCidr4(cleaned, '192.0.2.0', 24) ||
      inCidr4(cleaned, '192.168.0.0', 16) ||
      inCidr4(cleaned, '198.18.0.0', 15) ||
      inCidr4(cleaned, '198.51.100.0', 24) ||
      inCidr4(cleaned, '203.0.113.0', 24) ||
      inCidr4(cleaned, '224.0.0.0', 4) ||
      inCidr4(cleaned, '240.0.0.0', 4)
    );
  }

  if (net.isIPv6(cleaned)) {
    // Handle IPv4-mapped IPv6 ::ffff:a.b.c.d
    const v4Mapped = cleaned.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (v4Mapped) {
      return isPrivateOrReservedIp(v4Mapped[1]);
    }
    if (cleaned === '::' || cleaned === '::1') return true;
    // fc00::/7 (unique local), fe80::/10 (link-local), ff00::/8 (multicast)
    if (/^(fc|fd|fe[89ab]|ff)/.test(cleaned)) return true;
    return false;
  }

  return true;
}

export async function assertPublicTarget(url: URL): Promise<void> {
  const hostname = url.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Private or internal network addresses cannot be audited.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private or reserved IP addresses cannot be audited.');
    }
    return;
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve domain "${hostname}". Please verify the website URL is live and spelled correctly.`);
  }

  if (!records || records.length === 0) {
    throw new Error(`Could not resolve DNS records for "${hostname}".`);
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Target domain resolves to a private or reserved network address and cannot be audited.');
    }
  }
}

export interface SafeFetchResult {
  response: Response;
  finalUrl: string;
  redirectChain: string[];
  bodyText: string;
  byteLength: number;
  responseTimeMs: number;
}

export async function safeFetchText(
  initialUrl: URL,
  options: {
    timeoutMs?: number;
    maxRedirects?: number;
    maxBytes?: number;
    method?: 'GET' | 'HEAD';
    accept?: string;
  } = {}
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 12000;
  const maxRedirects = options.maxRedirects ?? 5;
  const maxBytes = options.maxBytes ?? 2_000_000; // 2 MB cap
  const method = options.method ?? 'GET';
  const accept =
    options.accept ?? 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

  const startTime = Date.now();
  const redirectChain: string[] = [];
  let currentUrl = new URL(initialUrl.toString());

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertPublicTarget(currentUrl);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; MarketLensAuditBot/1.0; +https://marketlens.local)',
          Accept: accept,
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
      }
      throw new Error(
        `Unable to connect to ${currentUrl.hostname}. The website may be down or blocking automated requests.`
      );
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      clearTimeout(timer);
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Website returned an invalid redirect without a target URL.');
      }
      if (hop === maxRedirects) {
        throw new Error('Too many redirects encountered while loading the website.');
      }
      redirectChain.push(currentUrl.toString());
      const nextUrl = new URL(location, currentUrl);
      if (nextUrl.protocol !== 'http:' && nextUrl.protocol !== 'https:') {
        throw new Error('Redirect points to an unsupported URL scheme.');
      }
      currentUrl = nextUrl;
      continue;
    }

    let bodyText = '';
    let byteLength = 0;

    if (method === 'GET' && response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            byteLength += value.byteLength;
            if (byteLength > maxBytes) {
              chunks.push(value.subarray(0, Math.max(0, value.byteLength - (byteLength - maxBytes))));
              byteLength = maxBytes;
              await reader.cancel();
              break;
            }
            chunks.push(value);
          }
        }
      } finally {
        clearTimeout(timer);
      }

      const combined = new Uint8Array(byteLength);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }
      bodyText = new TextDecoder('utf-8', { fatal: false }).decode(combined);
    } else {
      clearTimeout(timer);
      const contentLength = response.headers.get('content-length');
      byteLength = contentLength ? Number(contentLength) || 0 : 0;
    }

    return {
      response,
      finalUrl: currentUrl.toString(),
      redirectChain,
      bodyText,
      byteLength,
      responseTimeMs: Date.now() - startTime,
    };
  }

  throw new Error('Unexpected redirect loop.');
}

export function sanitizeExternalHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
