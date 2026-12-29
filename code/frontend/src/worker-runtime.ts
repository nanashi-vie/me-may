/** Only these non-secret origins cross the Angular request-context boundary. */
export interface ServerOrigins {
  MEMAY_API_ORIGIN: string;
  MEMAY_SITE_ORIGIN: string;
}
export interface WorkerEnvironment extends Omit<ServerOrigins, 'MEMAY_SITE_ORIGIN'> {
  MEMAY_SITE_ORIGIN?: string;
  MEMAY_WORKER_NAME?: string;
  MEMAY_PUBLIC_CACHE?: string;
  MEMAY_VERSION?: { id: string };
  ASSETS: { fetch(request: Request): Promise<Response> };
}
export interface EdgeCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<unknown>;
}
export function serverOrigins(value: ServerOrigins): ServerOrigins {
  const origin = (raw: string) => {
    const url = new URL(raw);
    if (
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      !(
        url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
      )
    ) {
      throw new Error('Expected an HTTPS origin (HTTP allowed only for localhost)');
    }
    return url.origin;
  };
  return {
    MEMAY_API_ORIGIN: origin(value.MEMAY_API_ORIGIN),
    MEMAY_SITE_ORIGIN: origin(value.MEMAY_SITE_ORIGIN),
  };
}
/** The longest that a page stays at the edge when a purge fails. The backend allows less before a sale starts or ends. */
const PAGE_CACHE_MS = 300000;

/** Only /sach?category=…&page=… and /combo-sach?page=… are shared: a search or a filter mix rarely has a second visitor. */
function onlyListParams(url: URL): boolean {
  const names = [...url.searchParams.keys()];
  const allowed = url.pathname === '/sach' ? ['category', 'page'] : url.pathname === '/combo-sach' ? ['page'] : [];
  return (
    names.every((name) => allowed.includes(name)) &&
    new Set(names).size === names.length &&
    /^[A-Z_]{0,40}$/.test(url.searchParams.get('category') ?? '') &&
    /^[1-9]\d{0,3}$/.test(url.searchParams.get('page') ?? '1')
  );
}

/** Every answer of the site; a page also gets the headers that keep it out of frames and on HTTPS. */
export async function handleWorkerRequest(...args: Parameters<typeof answer>): Promise<Response> {
  const response = await answer(...args);
  if (!response.headers.get('content-type')?.startsWith('text/html')) return response;
  const page = new Response(response.body, response);
  page.headers.set('Content-Security-Policy', "frame-ancestors 'none'");
  page.headers.set('X-Content-Type-Options', 'nosniff');
  page.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // 30 days, this host only: long enough to matter, short enough to take back.
  if (new URL(args[0].url).protocol === 'https:')
    page.headers.set('Strict-Transport-Security', 'max-age=2592000');
  return page;
}

async function answer(
  request: Request,
  env: WorkerEnvironment,
  render: (request: Request, context: ServerOrigins) => Promise<Response | null>,
  cache?: EdgeCache,
  waitUntil?: (task: Promise<unknown>) => void,
): Promise<Response> {
  const url = new URL(request.url);
  const privatePage = /^\/(admin|quan-tam)(\/|$)/.test(url.pathname);
  const noStore = (response: Response) => {
    const result = new Response(response.body, response);
    result.headers.set('Cache-Control', 'no-store');
    if (privatePage) result.headers.set('X-Robots-Tag', 'noindex, nofollow, nosnippet');
    return result;
  };
  let siteOrigin = env.MEMAY_SITE_ORIGIN;
  if (!siteOrigin) {
    const name = env.MEMAY_WORKER_NAME;
    const labels = url.hostname.split('.');
    if (
      !name ||
      !/^[a-z0-9-]+$/.test(name) ||
      url.protocol !== 'https:' ||
      url.port ||
      labels.length !== 4 ||
      labels[0] !== name ||
      !/^[a-z0-9-]+$/.test(labels[1]) ||
      labels.slice(2).join('.') !== 'workers.dev'
    ) {
      return noStore(new Response('Unrecognized site origin', { status: 400 }));
    }
    siteOrigin = url.origin;
  }
  let origins: ServerOrigins;
  try {
    origins = serverOrigins({ ...env, MEMAY_SITE_ORIGIN: siteOrigin });
  } catch {
    return noStore(new Response('Invalid server configuration', { status: 503 }));
  }
  const siteUrl = new URL(origins.MEMAY_SITE_ORIGIN);
  if (url.protocol === 'http:' && siteUrl.protocol === 'https:' && url.host === siteUrl.host) {
    return noStore(
      new Response(null, {
        status: 301,
        headers: { Location: `${origins.MEMAY_SITE_ORIGIN}${url.pathname}${url.search}` },
      }),
    );
  }
  if (url.origin !== origins.MEMAY_SITE_ORIGIN) {
    return noStore(new Response('Unrecognized site origin', { status: 400 }));
  }
  const anonymous = !request.headers.has('cookie') && !request.headers.has('authorization');
  const page =
    request.method === 'GET' &&
    /^\/(?:(?:combo-)?sach(?:\/[a-z0-9-]+)?)?$/.test(url.pathname) &&
    onlyListParams(url);
  const banner =
    request.method === 'GET' &&
    /^\/api\/v1\/(?:hero-banners\/|home-feedback\/|combos\/[cC][bB]-\d+\/images\/)[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/content$/.test(
      url.pathname,
    ) &&
    ['800', '1600', '3200'].includes(url.searchParams.get('size') ?? '') &&
    ['jpg', 'webp'].includes(url.searchParams.get('format') ?? '') &&
    [...url.searchParams.keys()].sort().join(',') === 'format,size';
  // Live clips are the only answers that need byte ranges: Safari will not play a video without them.
  const clip =
    request.method === 'GET' && !url.search
      ? /^\/api\/v1\/(admin\/)?live\/clips\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/(?:video|poster)$/.exec(
          url.pathname,
        )
      : null;
  const media =
    request.method === 'GET' &&
    /^\/api\/v1\/books\/[a-z0-9-]+\/media\/(FRONT|BACK|SPINE|INSIDE_[1-5])$/.test(url.pathname) &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(url.searchParams.get('v') ?? '') &&
    ['320', '480', '640', '1400'].includes(url.searchParams.get('size') ?? '') &&
    ['webp', 'jpg'].includes(url.searchParams.get('format') ?? '') &&
    [...url.searchParams.keys()].sort().join(',') === 'format,size,v';
  const cacheable = env.MEMAY_PUBLIC_CACHE === 'true' && anonymous && (page || media) && cache;
  const keyUrl = new URL(url);
  if (page) keyUrl.searchParams.set('__release', env.MEMAY_VERSION?.id ?? 'local');
  const key = new Request(keyUrl);
  const finish = (response: Response, status: string) => {
    const result = noStore(response);
    result.headers.set('X-Memay-Cache', status);
    result.headers.delete('X-Memay-Cache-Expires');
    result.headers.delete('X-Memay-Public-Cache');
    if (media && result.ok) {
      result.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      if (
        result.status === 200 &&
        request.headers.get('if-none-match') === result.headers.get('etag')
      )
        return new Response(null, { status: 304, headers: result.headers });
    }
    return result;
  };
  if (cacheable) {
    try {
      const hit = await cache.match(key);
      if (hit && Number(hit.headers.get('X-Memay-Cache-Expires')) > Date.now())
        return finish(hit, 'HIT');
    } catch {
      /* A cache outage falls back to the authoritative origin. */
    }
  }
  const store = async (response: Response, expires: number) => {
    const seconds = Math.floor((expires - Date.now()) / 1000);
    if (
      cacheable &&
      response.status === 200 &&
      !response.headers.has('set-cookie') &&
      !response.headers.has('X-Memay-No-Cache') &&
      seconds > 0
    ) {
      const copy = new Response(response.clone().body, response);
      copy.headers.set('Cache-Control', 'public, max-age=' + seconds);
      copy.headers.set('X-Memay-Cache-Expires', String(Date.now() + seconds * 1000));
      copy.headers.delete('Vary');
      const task = cache.put(key, copy).catch(() => {});
      if (waitUntil) waitUntil(task);
      else await task;
    }
    return finish(response, cacheable ? 'MISS' : 'BYPASS');
  };
  const backendUnavailable = (upstreamStatus: number) =>
    noStore(
      Response.json(
        { error: 'backend_unavailable', upstreamStatus },
        { status: 503, headers: { 'Retry-After': '300' } },
      ),
    );
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    try {
      const metrics = url.pathname.startsWith('/api/v1/metrics/');
      if (
        metrics &&
        (!request.headers.get('user-agent') ||
          /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse/i.test(
            request.headers.get('user-agent') ?? '',
          ))
      )
        return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
      const target = new URL(origins.MEMAY_API_ORIGIN);
      target.pathname = url.pathname;
      target.search = url.search;
      const headers = new Headers();
      for (const name of ['accept', 'content-type', 'cookie', 'x-csrf-token', 'if-none-match']) {
        const value = request.headers.get(name);
        if (value !== null) headers.set(name, value);
      }
      if (clip) {
        for (const name of ['range', 'if-range']) {
          const value = request.headers.get(name);
          if (value !== null) headers.set(name, value);
        }
      }
      const ip = metrics ? request.headers.get('cf-connecting-ip') : null;
      if (ip !== null) headers.set('cf-connecting-ip', ip);
      const started = Date.now();
      const response = await fetch(target, {
        method: request.method,
        headers,
        body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
        redirect: 'manual',
        signal: AbortSignal.timeout(70000),
      });
      // Cloudflare answers an unreachable tunnel origin with 530/52x as a normal response.
      if ([502, 504, 520, 521, 522, 523, 524, 530].includes(response.status))
        return backendUnavailable(response.status);
      if (media && response.ok && response.headers.get('X-Memay-Public-Cache') === '30') {
        const headers = new Headers(response.headers);
        headers.set(
          'ETag',
          '"' +
            url.searchParams.get('v') +
            '-' +
            url.searchParams.get('size') +
            '-' +
            url.searchParams.get('format') +
            '"',
        );
        return store(
          new Response(response.body, { status: response.status, headers }),
          started + 30000,
        );
      }
      // The admin preview (clip[1]) always stays no-store, which keeps its status and range headers.
      const publicClip = clip !== null && !clip[1];
      if (
        ((banner && [200, 304].includes(response.status)) ||
          (publicClip && [200, 206, 304].includes(response.status))) &&
        !response.headers.has('set-cookie') &&
        response.headers.get('Cache-Control') === 'public, max-age=86400, immutable'
      )
        return response;
      return noStore(response);
    } catch {
      return backendUnavailable(0);
    }
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return noStore(
      new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } }),
    );
  }
  if (url.pathname === '/lien-he' || url.pathname === '/lien-he/') {
    return noStore(new Response(null, { status: 301, headers: { Location: `${url.origin}/ve-chung-toi${url.search}` } }));
  }
  if (url.pathname === '/bo-suu-tap' || url.pathname.startsWith('/bo-suu-tap/')) {
    return noStore(new Response(null, { status: 301, headers: { Location: `${url.origin}/combo-sach` } }));
  }
  if (url.pathname === '/robots.txt') {
    const robots = ['User-agent: *', 'Disallow: /admin', 'Disallow: /quan-tam', '', `Sitemap: ${url.origin}/sitemap.xml`, ''];
    return noStore(new Response(robots.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
  }
  if (url.pathname === '/sitemap.xml') {
    try {
      const upstream = await fetch(new URL('/api/v1/sitemap', origins.MEMAY_API_ORIGIN), {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      if (!upstream.ok) return backendUnavailable(upstream.status);
      const entries = (await upstream.json()) as { path: string; lastModified: string | null }[];
      const escape = (value: string) =>
        value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const body = entries
        .map(
          (e) =>
            `<url><loc>${escape(url.origin + e.path)}</loc>` +
            (e.lastModified ? `<lastmod>${escape(e.lastModified)}</lastmod>` : '') +
            '</url>',
        )
        .join('\n');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
      return noStore(new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }));
    } catch {
      return backendUnavailable(0);
    }
  }
  // Google Search Console ownership file (public/google*.html); keep it, or verification is lost.
  if (/^\/google[0-9a-f]{16}\.html$/.test(url.pathname)) return env.ASSETS.fetch(request);
  // Never let an HTML asset or SPA fallback bypass Angular status/privacy/metadata.
  if (/\.[a-z0-9]+$/i.test(url.pathname) && !/\.html?$/i.test(url.pathname)) {
    const asset = await env.ASSETS.fetch(request);
    if (privatePage) return noStore(asset);
    if (
      asset.status === 200 &&
      (/^\/(?:main|styles|chunk|polyfills)-[A-Z0-9]{8,}\.(?:js|css)$/.test(url.pathname) ||
        /^\/fonts\/[a-z0-9-]+\.woff2$/.test(url.pathname))
    ) {
      const result = new Response(asset.body, asset);
      result.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return result;
    }
    return asset;
  }
  try {
    // Cloudflare adds forwarding headers; the validated URL is the authoritative origin.
    // Strip them before Angular validation so untrusted headers cannot force CSR fallback.
    const headers = new Headers(request.headers);
    for (const name of [...headers.keys()]) {
      if (name.toLowerCase().startsWith('x-forwarded-')) headers.delete(name);
    }
    let expires = 0;
    if (cacheable && page) {
      const started = Date.now();
      try {
        const policyResponse = await fetch(origins.MEMAY_API_ORIGIN + '/api/v1/cache-policy', {
          signal: AbortSignal.timeout(3000),
          headers: { accept: 'application/json' },
        });
        if (policyResponse.ok) {
          const policy = (await policyResponse.json()) as {
            enabled: boolean;
            expiresAt: string;
            serverNow: string;
          };
          if (policy.enabled)
            expires =
              started +
              Math.min(PAGE_CACHE_MS, Date.parse(policy.expiresAt) - Date.parse(policy.serverNow));
        }
      } catch {
        /* Render without caching when policy cannot be verified. */
      }
    }
    const renderRequest = new Request(request, { headers });
    const response =
      (await render(renderRequest, origins)) ?? new Response('Not found', { status: 404 });
    return store(response, expires);
  } catch {
    return noStore(new Response('Service unavailable', { status: 503 }));
  }
}
