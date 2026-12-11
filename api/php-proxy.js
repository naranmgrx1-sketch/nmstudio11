'use strict';

function jsonResponse(response, status, error) {
  response.status(status).json({ success: false, error: error });
}

function backendOrigin() {
  const configured = String(process.env.NM_PHP_API_ORIGIN || '').trim();
  if (!configured) {
    throw new Error('NM_PHP_API_ORIGIN is not configured.');
  }

  const origin = new URL(configured);
  if (origin.protocol !== 'https:' || origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('NM_PHP_API_ORIGIN must be an HTTPS origin without a path.');
  }
  return origin.origin;
}

function forwardedHeaders(request) {
  const headers = new Headers();
  ['accept', 'content-type', 'cookie', 'user-agent', 'x-csrf-token'].forEach(function (name) {
    const value = request.headers[name];
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : String(value));
  });

  const forwardedProto = request.headers['x-forwarded-proto'];
  if (forwardedProto) headers.set('x-forwarded-proto', String(forwardedProto));

  const forwardedFor = request.headers['x-forwarded-for'] ||
    (request.socket && request.socket.remoteAddress ? request.socket.remoteAddress : '');
  if (forwardedFor) headers.set('x-forwarded-for', String(forwardedFor));
  return headers;
}

function requestBody(request) {
  if (!request.body) return undefined;
  if (Buffer.isBuffer(request.body)) return request.body;
  if (typeof request.body === 'string') return request.body;
  return JSON.stringify(request.body);
}

module.exports = async function phpProxy(request, response) {
  let target;
  try {
    target = new URL('/api.php', backendOrigin());
    target.search = new URL(request.url || '/api.php', 'https://vercel.invalid').search;
  } catch (error) {
    jsonResponse(response, 503, 'The PHP authentication service is not configured.');
    return;
  }

  try {
    const upstream = await fetch(target.toString(), {
      method: request.method,
      headers: forwardedHeaders(request),
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : requestBody(request),
      redirect: 'manual'
    });
    const contentType = upstream.headers.get('content-type');
    if (contentType) response.setHeader('Content-Type', contentType);
    const setCookie = upstream.headers.get('set-cookie');
    if (setCookie) response.setHeader('Set-Cookie', setCookie);
    response.setHeader('Cache-Control', upstream.headers.get('cache-control') || 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');

    response.status(upstream.status);
    response.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    jsonResponse(response, 502, 'The PHP authentication service is unavailable.');
  }
};
