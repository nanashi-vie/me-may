import { describe, it, expect, vi, afterEach } from 'vitest';
import { handleWorkerRequest, serverOrigins } from './worker-runtime';

const env = {
  MEMAY_API_ORIGIN: 'http://127.0.0.1:8080',
  MEMAY_SITE_ORIGIN: 'http://127.0.0.1:8787',
  ASSETS: { fetch: async () => new Response('asset') },
};
afterEach(() => vi.unstubAllGlobals());
describe('Workers HTTP boundary', () => {
  it('proxies method, query, body and auth headers; preserves separate cookies and server time', async () => {
    vi.stubGlobal('fetch', async (url: URL, init: RequestInit) => {
      expect(String(url)).toBe('http://127.0.0.1:8080/api/v1/auth/login?next=1');
      expect(init.method).toBe('POST');
      expect(await new Response(init.body).text()).toBe('{"email":"test"}');
      const h = new Headers(init.headers);
      expect(h.get('cookie')).toBe('SESSION=old');
      expect(h.get('x-csrf-token')).toBe('csrf');
      expect(h.get('authorization')).toBeNull();
      expect(init.redirect).toBe('manual');
      const headers = new Headers({
        'X-Memay-Server-Time': '2026-10-26T00:00:00Z',
        'Cache-Control': 'public',
      });
      headers.append('Set-Cookie', 'SESSION=new; HttpOnly; Path=/');
      headers.append('Set-Cookie', 'CSRF=token; Path=/');
      return new Response('created', { status: 201, headers });
    });
    const response = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/api/v1/auth/login?next=1', {
        method: 'POST',
        body: '{"email":"test"}',
        headers: { cookie: 'SESSION=old', 'x-csrf-token': 'csrf', authorization: 'not-forwarded' },
      }),
      env,
      async () => null,
    );
    expect(response.status).toBe(201);
    expect(await response.text()).toBe('created');
    expect(response.headers.getSetCookie()).toEqual([
      'SESSION=new; HttpOnly; Path=/',
      'CSRF=token; Path=/',
    ]);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-memay-server-time')).toBe('2026-10-26T00:00:00Z');
  });
  it('keeps encoded slash paths on the configured backend, never an input host', async () => {
    vi.stubGlobal('fetch', async (url: URL) => new Response(new URL(url).origin));
    const r = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/api//other.example/test'),
      env,
      async () => null,
    );
    expect(await r.text()).toBe('http://127.0.0.1:8080');
  });
  it('returns no-store 503 without leaking upstream errors', async () => {
    vi.stubGlobal('fetch', async () => {
      throw Error('secret upstream');
    });
    const r = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/api/v1/books'),
      env,
      async () => null,
    );
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'backend_unavailable', upstreamStatus: 0 });
    expect(r.headers.get('cache-control')).toBe('no-store');
  });
  it('turns a Cloudflare 530 from an unreachable origin into a retryable backend_unavailable', async () => {
    for (const status of [530, 502, 522]) {
      vi.stubGlobal('fetch', async () => new Response('<html>cloudflare error</html>', { status }));
      const r = await handleWorkerRequest(
        new Request('http://127.0.0.1:8787/api/v1/books'),
        env,
        async () => null,
      );
      expect(r.status).toBe(503);
      expect(r.headers.get('retry-after')).toBe('300');
      expect(r.headers.get('cache-control')).toBe('no-store');
      expect(await r.json()).toEqual({ error: 'backend_unavailable', upstreamStatus: status });
    }
  });
  it('passes app errors through unchanged', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ error: 'boom' }, { status: 500 }));
    const r = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/api/v1/books'),
      env,
      async () => null,
    );
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({ error: 'boom' });
  });
  it('renders HTML including index.html through SSR; enforces private headers and real 404', async () => {
    for (const path of ['/quan-tam', '/admin/sach', '/index.html', '/missing']) {
      const r = await handleWorkerRequest(
        new Request('http://127.0.0.1:8787' + path),
        env,
        async (_req, context) => {
          expect(context).toEqual({
            MEMAY_API_ORIGIN: env.MEMAY_API_ORIGIN,
            MEMAY_SITE_ORIGIN: env.MEMAY_SITE_ORIGIN,
          });
          return path === '/missing' ? null : new Response('rendered');
        },
      );
      expect(await r.text()).toBe(path === '/missing' ? 'Not found' : 'rendered');
      expect(r.status).toBe(path === '/missing' ? 404 : 200);
      expect(r.headers.get('cache-control')).toBe('no-store');
      if (path.startsWith('/admin') || path === '/quan-tam')
        expect(r.headers.get('x-robots-tag')).toContain('noindex');
    }
  });
  it('serves the Google Search Console verification file from assets, not SSR', async () => {
    const r = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/googlefacdf9d0f04eae52.html'),
      env,
      async () => new Response('rendered'),
    );
    expect(r.status).toBe(200);
    expect(await r.text()).toBe('asset');
  });
  it('serves static files through assets without rendering and rejects non-page methods', async () => {
    const r = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/main-ABC.js'),
      env,
      async () => {
        throw Error('unexpected SSR');
      },
    );
    expect(await r.text()).toBe('asset');
    const post = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/sach', { method: 'POST' }),
      env,
      async () => null,
    );
    expect(post.status).toBe(405);
  });
});
describe('metrics beacons', () => {
  const beacon = (headers: Record<string, string>, path = '/api/v1/metrics/visit') =>
    handleWorkerRequest(
      new Request('http://127.0.0.1:8787' + path, { method: 'POST', headers }),
      env,
      async () => null,
    );
  it('metrics beacon from a bot is answered locally', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    for (const ua of ['Googlebot/2.1', 'facebookexternalhit/1.1', 'HeadlessChrome/120', '']) {
      const r = await beacon({ 'user-agent': ua, 'cf-connecting-ip': '203.0.113.9' });
      expect(r.status).toBe(204);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('metrics beacon forwards cf-connecting-ip', async () => {
    let headers = new Headers();
    vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
      headers = new Headers(init.headers);
      return new Response(null, { status: 204 });
    });
    const r = await beacon(
      {
        'user-agent': 'Mozilla/5.0 (iPhone)',
        'cf-connecting-ip': '203.0.113.9',
      },
      '/api/v1/metrics/book-views/MM-000001',
    );
    expect(r.status).toBe(204);
    expect(headers.get('cf-connecting-ip')).toBe('203.0.113.9');
    expect(headers.get('user-agent')).toBeNull();
  });
  it('other api calls never forward cf-connecting-ip or user-agent', async () => {
    let headers = new Headers();
    vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
      headers = new Headers(init.headers);
      return new Response('[]');
    });
    await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/api/v1/books', {
        headers: { 'user-agent': 'Mozilla/5.0', 'cf-connecting-ip': '203.0.113.9' },
      }),
      env,
      async () => null,
    );
    expect(headers.get('cf-connecting-ip')).toBeNull();
    expect(headers.get('user-agent')).toBeNull();
  });
});
describe('private asset-like URLs', () => {
  it('keeps privacy headers even when an admin path looks like a static file', async () => {
    const response = await handleWorkerRequest(
      new Request('http://127.0.0.1:8787/admin/preview.json'),
      env,
      async () => null,
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });
});
describe('server origins', () => {
  it('isolates per-request configuration and validates an origin instead of accepting credentials/paths', () => {
    expect(serverOrigins(env).MEMAY_SITE_ORIGIN).toBe('http://127.0.0.1:8787');
    expect(
      serverOrigins({ ...env, MEMAY_SITE_ORIGIN: 'https://books.example' }).MEMAY_SITE_ORIGIN,
    ).toBe('https://books.example');
    expect(serverOrigins(env).MEMAY_SITE_ORIGIN).toBe('http://127.0.0.1:8787');
    for (const value of [
      '',
      'https://name:secret@example.com',
      'https://example.com/path',
      'http://example.com',
      'file:///tmp',
    ]) {
      expect(() => serverOrigins({ ...env, MEMAY_API_ORIGIN: value })).toThrow();
    }
  });
});

describe('deployed Worker origin boundary', () => {
  it('accepts the named workers.dev origin without an account-specific build', async () => {
    const online = {
      ...env,
      MEMAY_API_ORIGIN: 'https://me-may-api.onrender.com',
      MEMAY_SITE_ORIGIN: undefined,
      MEMAY_WORKER_NAME: 'me-may',
    };
    const response = await handleWorkerRequest(
      new Request('https://me-may.account.workers.dev/ve-chung-toi', {
        headers: { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'http' },
      }),
      online,
      async (req, context) => {
        expect(context.MEMAY_SITE_ORIGIN).toBe('https://me-may.account.workers.dev');
        expect(req.headers.get('x-forwarded-host')).toBeNull();
        expect(req.headers.get('x-forwarded-proto')).toBeNull();
        return new Response('SSR');
      },
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('SSR');
  });
  it('refuses spoofed origins instead of trusting arbitrary Host or forwarded headers', async () => {
    for (const origin of [
      'https://other.account.workers.dev',
      'https://me-may.account.workers.dev.evil.example',
      'http://me-may.account.workers.dev',
    ]) {
      const response = await handleWorkerRequest(
        new Request(origin + '/ve-chung-toi'),
        { ...env, MEMAY_SITE_ORIGIN: undefined, MEMAY_WORKER_NAME: 'me-may' },
        async () => new Response('unexpected'),
      );
      expect(response.status).toBe(400);
    }
    const response = await handleWorkerRequest(
      new Request('https://evil.example/ve-chung-toi'),
      env,
      async () => new Response('unexpected'),
    );
    expect(response.status).toBe(400);
  });
  it('redirects HTTP requests on the configured HTTPS host to HTTPS with 301', async () => {
    const prod = {
      ...env,
      MEMAY_SITE_ORIGIN: 'https://memaybooks.com',
      MEMAY_API_ORIGIN: 'https://api.memaybooks.com',
    };
    const redirected = await handleWorkerRequest(
      new Request('http://memaybooks.com/sach?page=2'),
      prod,
      async () => new Response('unexpected'),
    );
    expect(redirected.status).toBe(301);
    expect(redirected.headers.get('location')).toBe('https://memaybooks.com/sach?page=2');

    const evil = await handleWorkerRequest(
      new Request('http://evil.example/sach'),
      prod,
      async () => new Response('unexpected'),
    );
    expect(evil.status).toBe(400);
  });
});

describe('public edge cache', () => {
  function cache() {
    const entries = new Map<string, Response>();
    return {
      match: vi.fn(async (request: Request) => entries.get(request.url)?.clone()),
      put: vi.fn(async (request: Request, response: Response) => {
        entries.set(request.url, response.clone());
      }),
    };
  }
  it('caches anonymous home only, separates releases and keeps browser no-store', async () => {
    const storage = cache();
    vi.stubGlobal('fetch', async () =>
      Response.json({
        enabled: true,
        serverNow: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
      }),
    );
    const render = vi.fn(
      async () =>
        new Response('<html>home</html>', {
          headers: { 'content-type': 'text/html' },
        }),
    );
    const config = { ...env, MEMAY_PUBLIC_CACHE: 'true', MEMAY_VERSION: { id: 'one' } };
    const request = new Request(env.MEMAY_SITE_ORIGIN + '/');
    const first = await handleWorkerRequest(request, config, render, storage);
    const hit = await handleWorkerRequest(request, config, render, storage);
    expect(first.headers.get('x-memay-cache')).toBe('MISS');
    expect(hit.headers.get('x-memay-cache')).toBe('HIT');
    expect(hit.headers.get('cache-control')).toBe('no-store');
    expect(render).toHaveBeenCalledTimes(1);
    await handleWorkerRequest(
      request,
      { ...config, MEMAY_VERSION: { id: 'two' } },
      render,
      storage,
    );
    expect(render).toHaveBeenCalledTimes(2);
    for (const path of ['/?q=private', '/admin', '/quan-tam']) {
      await handleWorkerRequest(new Request(env.MEMAY_SITE_ORIGIN + path), config, render, storage);
    }
    await handleWorkerRequest(
      new Request(request, { headers: { cookie: 'session=1' } }),
      config,
      render,
      storage,
    );
    expect(storage.put).toHaveBeenCalledTimes(2);
  });
  const policy = (seconds: number) =>
    vi.stubGlobal('fetch', async () =>
      Response.json({
        enabled: true,
        serverNow: new Date().toISOString(),
        expiresAt: new Date(Date.now() + seconds * 1000).toISOString(),
      }),
    );
  const page = async () =>
    new Response('<html>page</html>', { headers: { 'content-type': 'text/html' } });
  const visit = (path: string, storage: ReturnType<typeof cache>) =>
    handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + path),
      { ...env, MEMAY_PUBLIC_CACHE: 'true' },
      page,
      storage,
    );

  it.each([
    '/',
    '/sach',
    '/sach?category=PICTURE_BOOK',
    '/sach?page=2',
    '/sach?category=PICTURE_BOOK&page=2',
    '/sach/365-stories-mm-000767',
    '/combo-sach',
    '/combo-sach?page=2',
    '/combo-sach/tron-bo-cb-000001',
  ])('keeps %s for the visitors after the first', async (path) => {
    const storage = cache();
    policy(300);
    expect((await visit(path, storage)).headers.get('x-memay-cache')).toBe('MISS');
    expect((await visit(path, storage)).headers.get('x-memay-cache')).toBe('HIT');
  });

  it.each([
    '/sach?q=bible',
    '/sach?category=PICTURE_BOOK&binding=HARDCOVER',
    '/sach?sort=price_asc',
    '/sach?page=2&page=3',
    '/sach?category=%3Cscript%3E',
    '/sach?page=0',
    '/sach/365-stories-mm-000767?fbclid=1',
    '/combo-sach?category=PICTURE_BOOK',
    '/flash-sale',
    '/chu-de/giang-sinh',
  ])('renders %s for every visitor', async (path) => {
    const storage = cache();
    policy(300);
    await visit(path, storage);
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('keeps a page for five minutes at most and never past the next sale change', async () => {
    const seconds = async (allowed: number) => {
      const storage = cache();
      policy(allowed);
      await visit('/sach', storage);
      const stored = storage.put.mock.calls[0][1];
      return Number(/max-age=(\d+)/.exec(stored.headers.get('cache-control')!)![1]);
    };
    expect(await seconds(3600)).toBeGreaterThan(290);
    expect(await seconds(3600)).toBeLessThanOrEqual(300);
    expect(await seconds(40)).toBeLessThanOrEqual(40);
  });

  it('does not cache errors, cookies, disabled policy or a crossed sale boundary', async () => {
    const storage = cache();
    for (const response of [
      new Response('error', { status: 503 }),
      new Response('private', { headers: { 'set-cookie': 'session=x' } }),
    ]) {
      vi.stubGlobal('fetch', async () =>
        Response.json({
          enabled: true,
          serverNow: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 30000).toISOString(),
        }),
      );
      await handleWorkerRequest(
        new Request(env.MEMAY_SITE_ORIGIN + '/'),
        { ...env, MEMAY_PUBLIC_CACHE: 'true' },
        async () => response,
        storage,
      );
    }
    vi.stubGlobal('fetch', async () => Response.json({ enabled: false }));
    await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + '/'),
      { ...env, MEMAY_PUBLIC_CACHE: 'true' },
      async () => new Response('home'),
      storage,
    );
    vi.stubGlobal('fetch', async () =>
      Response.json({
        enabled: true,
        serverNow: new Date().toISOString(),
        expiresAt: new Date(Date.now() - 1000).toISOString(),
      }),
    );
    await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + '/'),
      { ...env, MEMAY_PUBLIC_CACHE: 'true' },
      async () => new Response('home'),
      storage,
    );
    expect(storage.put).not.toHaveBeenCalled();
  });
});

describe('versioned media and asset caching', () => {
  it.each([640, 480, 1400])(
    'revalidates versioned size %s and never caches errors',
    async (size) => {
      const entries = new Map<string, Response>();
      const storage = {
        match: async (r: Request) => entries.get(r.url)?.clone(),
        put: async (r: Request, response: Response) => {
          entries.set(r.url, response.clone());
        },
      };
      const backend = vi.fn(
        async () =>
          new Response('image', {
            headers: {
              'content-type': 'image/webp',
              'X-Memay-Public-Cache': '30',
            },
          }),
      );
      vi.stubGlobal('fetch', backend);
      const config = { ...env, MEMAY_PUBLIC_CACHE: 'true' };
      const url =
        env.MEMAY_SITE_ORIGIN +
        `/api/v1/books/mm-000001/media/FRONT?size=${size}&format=webp&v=12345678-1234-1234-1234-123456789012`;
      const first = await handleWorkerRequest(new Request(url), config, async () => null, storage);
      const next = await handleWorkerRequest(
        new Request(url, {
          headers: { 'if-none-match': first.headers.get('etag')! },
        }),
        config,
        async () => null,
        storage,
      );
      expect(next.status).toBe(304);
      expect(await next.text()).toBe('');
      expect(backend).toHaveBeenCalledTimes(1);
      expect(next.headers.get('cache-control')).toContain('must-revalidate');
      await handleWorkerRequest(
        new Request(url + '&unexpected=1'),
        config,
        async () => null,
        storage,
      );
      expect(backend).toHaveBeenCalledTimes(2);
      const missing = url.replace('/FRONT?', '/BACK?');
      backend.mockImplementation(
        async () => new Response(null, { status: 404, headers: { 'X-Memay-Public-Cache': '30' } }),
      );
      const gone = await handleWorkerRequest(
        new Request(missing),
        config,
        async () => null,
        storage,
      );
      expect(gone.status).toBe(404);
      expect(gone.headers.get('cache-control')).toBe('no-store');
      expect(entries.has(missing)).toBe(false);
    },
  );
  it('uses immutable only for successful root hashed bundles and self-hosted woff2 fonts', async () => {
    const hashed = await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + '/main-ABC12345.js'),
      env,
      async () => null,
    );
    expect(hashed.headers.get('cache-control')).toContain('immutable');
    const font = await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + '/fonts/nunito-vietnamese.woff2'),
      env,
      async () => null,
    );
    expect(font.headers.get('cache-control')).toContain('immutable');
    const plain = await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + '/logo.png'),
      env,
      async () => null,
    );
    expect(plain.headers.get('cache-control') ?? '').not.toContain('immutable');
  });
});

describe('cache timing during origin latency', () => {
  it('subtracts policy transit and render time before caching across a sale boundary', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const put = vi.fn();
    vi.stubGlobal('fetch', async () => {
      now.mockReturnValue(6000);
      return Response.json({
        enabled: true,
        serverNow: new Date(1000).toISOString(),
        expiresAt: new Date(5000).toISOString(),
      });
    });
    await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + '/'),
      { ...env, MEMAY_PUBLIC_CACHE: 'true' },
      async () => new Response('home'),
      { match: async () => undefined, put },
    );
    expect(put).not.toHaveBeenCalled();
    now.mockRestore();
  });
});

describe('public banner proxy', () => {
  it('preserves immutable cache/conditional requests only for public successful banner content', async () => {
    const path =
      '/api/v1/hero-banners/00000000-0000-0000-0000-000000000001/content?size=3200&format=webp';
    for (const status of [200, 304, 404]) {
      vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
        expect(new Headers(init.headers).get('if-none-match')).toBe('"banner"');
        return new Response(status === 304 ? null : 'image', {
          status,
          headers: {
            'Cache-Control': 'public, max-age=86400, immutable',
            ETag: '"banner"',
            'Content-Type': 'image/webp',
          },
        });
      });
      const result = await handleWorkerRequest(
        new Request(env.MEMAY_SITE_ORIGIN + path, { headers: { 'If-None-Match': '"banner"' } }),
        env,
        async () => null,
      );
      expect(result.status).toBe(status);
      expect(result.headers.get('Cache-Control')).toBe(
        status === 404 ? 'no-store' : 'public, max-age=86400, immutable',
      );
    }
  });
});
describe('public combo image proxy', () => {
  const base = '/api/v1/combos/CB-000001/images/00000000-0000-0000-0000-000000000001/content';
  const run = async (query: string) => {
    vi.stubGlobal('fetch', async () =>
      new Response('image', {
        status: 200,
        headers: { 'Cache-Control': 'public, max-age=86400, immutable', ETag: '"combo"' },
      }),
    );
    return handleWorkerRequest(new Request(env.MEMAY_SITE_ORIGIN + base + query), env, async () => null);
  };
  it('keeps the one-day cache header like banner images', async () => {
    const result = await run('?size=800&format=webp');
    expect(result.headers.get('Cache-Control')).toBe('public, max-age=86400, immutable');
  });
  it('answers no-store for an unexpected query', async () => {
    for (const query of ['?size=800&format=webp&x=1', '?size=999&format=webp', '?size=800&format=gif'])
      expect((await run(query)).headers.get('Cache-Control')).toBe('no-store');
  });
});
describe('old contact page (HOME-FAQ-01)', () => {
  for (const path of ['/lien-he?utm_source=zalo', '/lien-he/?utm_source=zalo'])
    it(`redirects ${path} to /ve-chung-toi keeping query`, async () => {
      const r = await handleWorkerRequest(new Request('http://127.0.0.1:8787' + path), env, async () => {
        throw Error('unexpected SSR');
      });
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toBe('http://127.0.0.1:8787/ve-chung-toi?utm_source=zalo');
    });
});
describe('retired collections (COMBO §8)', () => {
  for (const path of ['/bo-suu-tap', '/bo-suu-tap/', '/bo-suu-tap/mua-he?x=1'])
    it(`redirects ${path} to /combo-sach`, async () => {
      const r = await handleWorkerRequest(new Request('http://127.0.0.1:8787' + path), env, async () => {
        throw Error('unexpected SSR');
      });
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toBe('http://127.0.0.1:8787/combo-sach');
    });
  it('leaves look-alike paths to SSR', async () => {
    const r = await handleWorkerRequest(new Request('http://127.0.0.1:8787/bo-suu-tap-moi'), env, async () => null);
    expect(r.status).not.toBe(301);
  });
});
describe('robots.txt and sitemap.xml (BOOK-URL-01)', () => {
  it('serves robots.txt that hides admin and points to the sitemap on this origin', async () => {
    const r = await handleWorkerRequest(new Request('http://127.0.0.1:8787/robots.txt'), env, async () => null);
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(text).toContain('Disallow: /admin');
    expect(text).toContain('Disallow: /quan-tam');
    expect(text).toContain('Sitemap: http://127.0.0.1:8787/sitemap.xml');
  });
  it('builds sitemap.xml from the backend list with absolute, escaped links', async () => {
    vi.stubGlobal('fetch', async (url: URL) => {
      expect(String(url)).toBe('http://127.0.0.1:8080/api/v1/sitemap');
      return Response.json([
        { path: '/', lastModified: null },
        { path: '/sach/tom-&-jerry-mm-000001', lastModified: '2026-12-01T03:00:00Z' },
      ]);
    });
    const r = await handleWorkerRequest(new Request('http://127.0.0.1:8787/sitemap.xml'), env, async () => null);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('application/xml');
    const xml = await r.text();
    expect(xml).toContain('<loc>http://127.0.0.1:8787/</loc>');
    expect(xml).toContain('<loc>http://127.0.0.1:8787/sach/tom-&amp;-jerry-mm-000001</loc><lastmod>2026-12-01T03:00:00Z</lastmod>');
  });
  it('answers 503 when the backend sitemap is unavailable', async () => {
    vi.stubGlobal('fetch', async () => new Response('down', { status: 530 }));
    const r = await handleWorkerRequest(new Request('http://127.0.0.1:8787/sitemap.xml'), env, async () => null);
    expect(r.status).toBe(503);
  });
});
describe('feedback photo proxy', () => {
  it('keeps the one-day cache header for feedback photos', async () => {
    const oneDay = 'public, max-age=86400, immutable';
    const path = '/api/v1/home-feedback/00000000-0000-0000-0000-000000000001/content?size=800&format=webp';
    vi.stubGlobal('fetch', async () => new Response('image', { headers: { 'Cache-Control': oneDay, ETag: '"photo"' } }));
    const run = (url: string) => handleWorkerRequest(new Request(env.MEMAY_SITE_ORIGIN + url), env, async () => null);
    const kept = await run(path);
    expect(kept.headers.get('Cache-Control')).toBe(oneDay);
    expect(kept.headers.get('ETag')).toBe('"photo"');
    expect((await run(path + '&x=1')).headers.get('Cache-Control')).toBe('no-store');
  });
});
describe('live clip proxy', () => {
  const id = '00000000-0000-0000-0000-000000000001';
  const clip = `/api/v1/live/clips/${id}`;
  const oneDay = 'public, max-age=86400, immutable';
  const range = { Range: 'bytes=0-1', 'If-Range': '"clip"' };
  const run = async (
    path: string,
    reply: { status: number; headers?: Record<string, string> },
    init?: RequestInit,
  ) => {
    const upstream = vi.fn(async (_url: URL, _init: RequestInit) => {
      const headers = new Headers({ 'Cache-Control': oneDay, ETag: '"clip"', ...reply.headers });
      return new Response(reply.status === 304 ? null : 'ab', { status: reply.status, headers });
    });
    vi.stubGlobal('fetch', upstream);
    const response = await handleWorkerRequest(
      new Request(env.MEMAY_SITE_ORIGIN + path, { headers: range, ...init }),
      env,
      async () => null,
    );
    return { response, sent: new Headers(upstream.mock.calls[0][1].headers) };
  };
  const partial = {
    status: 206,
    headers: {
      'Content-Range': 'bytes 0-1/10',
      'Accept-Ranges': 'bytes',
      'Content-Length': '2',
    },
  };
  const expectPartial = async (response: Response) => {
    expect(response.status).toBe(206);
    expect(response.headers.get('Content-Range')).toBe('bytes 0-1/10');
    expect(response.headers.get('Accept-Ranges')).toBe('bytes');
    expect(response.headers.get('Content-Length')).toBe('2');
    expect(await response.text()).toBe('ab');
  };

  it('forwards range and passes 200, 206 and 304 through with the one-day cache header', async () => {
    for (const file of ['video', 'poster']) {
      for (const status of [200, 206, 304]) {
        const { response, sent } = await run(
          `${clip}/${file}`,
          status === 206 ? partial : { status },
        );
        expect(sent.get('range')).toBe('bytes=0-1');
        expect(sent.get('if-range')).toBe('"clip"');
        expect(response.status).toBe(status);
        expect(response.headers.get('Cache-Control')).toBe(oneDay);
        if (status === 206) await expectPartial(response);
      }
    }
  });
  it('answers no-store for 404, a query string or another cache header', async () => {
    const cases: [string, Parameters<typeof run>[1]][] = [
      [`${clip}/video`, { status: 404 }],
      [`${clip}/video?x=1`, { status: 200 }],
      [`${clip}/video`, { status: 200, headers: { 'Cache-Control': 'public, max-age=60' } }],
      [`${clip}/video`, { status: 200, headers: { 'Set-Cookie': 'SESSION=x' } }],
    ];
    for (const [path, reply] of cases) {
      const { response } = await run(path, reply);
      expect(response.status).toBe(reply.status);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
  });
  it('forwards range for the admin preview but keeps it no-store', async () => {
    for (const file of ['video', 'poster']) {
      // Even a cacheable upstream answer must not become cacheable on an admin path.
      const { response, sent } = await run(`/api/v1/admin/live/clips/${id}/${file}`, partial);
      expect(sent.get('range')).toBe('bytes=0-1');
      expect(sent.get('if-range')).toBe('"clip"');
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      await expectPartial(response);
    }
  });
  it('does not forward range anywhere else', async () => {
    const paths = [
      '/api/v1/books',
      `/api/v1/hero-banners/${id}/content?size=800&format=webp`,
      `${clip}/video?x=1`,
      `${clip}/other`,
      '/api/v1/live',
    ];
    for (const path of paths) {
      const { response, sent } = await run(path, { status: 200 });
      expect(sent.get('range')).toBeNull();
      expect(sent.get('if-range')).toBeNull();
      if (path === '/api/v1/live') expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
    const { sent } = await run(
      `${clip}/video`,
      { status: 200 },
      { method: 'POST', headers: range },
    );
    expect(sent.get('range')).toBeNull();
  });
});

describe('Security headers', () => {
  const run = (path: string, origin = 'http://127.0.0.1:8787') =>
    handleWorkerRequest(
      new Request(origin + path),
      { ...env, MEMAY_SITE_ORIGIN: origin },
      async () => new Response('<html></html>', { headers: { 'content-type': 'text/html;charset=UTF-8' } }),
    );

  it('keeps every page out of other sites\' frames', async () => {
    for (const path of ['/admin/don-hang', '/sach', '/quan-tam']) {
      const { headers } = await run(path);
      expect(headers.get('content-security-policy')).toBe("frame-ancestors 'none'");
      expect(headers.get('x-content-type-options')).toBe('nosniff');
      expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    }
  });
  it('asks for HTTPS only on an HTTPS site, and leaves the API alone', async () => {
    expect((await run('/sach')).headers.get('strict-transport-security')).toBeNull();
    expect((await run('/sach', 'https://memay.test')).headers.get('strict-transport-security')).toBe('max-age=2592000');
    vi.stubGlobal('fetch', async () => new Response('{}', { headers: { 'content-type': 'application/json' } }));
    expect((await run('/api/v1/books')).headers.get('content-security-policy')).toBeNull();
  });
});
