interface Env {
  PASTES_KV: KVNamespace;
}

function generateKey(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let key = '';
  for (let i = 0; i < 8; i++) {
    key += chars[Math.floor(Math.random() * chars.length)];
  }
  return key;
}

function contentTypeToLanguage(ct: string): string {
  const mime = ct.split(';')[0].trim();
  if (mime === 'application/json') return 'json';
  if (mime.startsWith('text/')) {
    const lang = mime.substring(5);
    if (['javascript','typescript','python','java','c','cpp','csharp','ruby','go','rust','php','swift','kotlin','scala','html','css','xml','yaml','yml','json','markdown','bash','shell','sql','toml','ini','dockerfile','plaintext'].includes(lang)) return lang;
  }
  return 'plaintext';
}

function languageToContentType(lang: string): string {
  if (lang === 'json') return 'application/json';
  return 'text/' + lang;
}

function corsHeaders(origin: string | null): HeadersInit {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding, Accept',
    'Access-Control-Max-Age': '86400',
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(origin) });

    if (request.method === 'POST' && url.pathname === '/post') {
      const ct = request.headers.get('Content-Type') || 'text/plain';
      const content = await request.text();
      const language = contentTypeToLanguage(ct);
      const key = generateKey();
      await env.PASTES_KV.put(key, content, { metadata: { language, contentType: languageToContentType(language) } });
      return new Response(JSON.stringify({ key }), { status: 200, headers: { 'Content-Type': 'application/json', 'Location': '/' + key, ...corsHeaders(origin) } });
    }

    if (request.method === 'GET' && url.pathname !== '/' && url.pathname !== '/post') {
      const key = url.pathname.substring(1);
      if (!/^[a-zA-Z0-9]+$/.test(key)) return new Response('Bad Request', { status: 400, headers: corsHeaders(origin) });
      const result = await env.PASTES_KV.getWithMetadata(key);
      if (!result.value) return new Response('Not Found', { status: 404, headers: corsHeaders(origin) });
      const m = result.metadata as any;
      return new Response(result.value, { status: 200, headers: { 'Content-Type': m?.contentType || 'text/plain', ...corsHeaders(origin) } });
    }

    return new Response(JSON.stringify({ name: 'paste', version: '1.0.0' }), { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } });
  },
};
