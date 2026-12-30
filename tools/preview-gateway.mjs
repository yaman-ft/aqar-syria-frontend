import http from 'node:http';

const listenHost = process.env.PREVIEW_GATEWAY_HOST || '127.0.0.1';
const listenPort = Number(process.env.PREVIEW_GATEWAY_PORT || 4300);
const target = new URL(process.env.PREVIEW_ANGULAR_TARGET || 'http://127.0.0.1:4200');
const username = process.env.PREVIEW_AUTH_USER;
const password = process.env.PREVIEW_AUTH_PASSWORD;
const publicUrl = process.env.PREVIEW_PUBLIC_URL || '';

if (!username || !password)
  throw new Error('PREVIEW_AUTH_USER and PREVIEW_AUTH_PASSWORD are required.');

const expected = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;

function unauthorized(response) {
  response.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="AqarSyriaNL demo preview", charset="UTF-8"',
    'Cache-Control': 'no-store',
  });
  response.end('Preview authentication required.');
}

const server = http.createServer((request, response) => {
  if (request.headers.authorization !== expected) {
    unauthorized(response);
    return;
  }

  const headers = { ...request.headers, host: target.host };
  if (publicUrl) {
    const publicTarget = new URL(publicUrl);
    headers['x-forwarded-host'] = publicTarget.host;
    headers['x-forwarded-proto'] = publicTarget.protocol.replace(':', '');
  }

  const upstream = http.request(
    {
      hostname: target.hostname,
      port: target.port,
      method: request.method,
      path: request.url,
      headers,
    },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    },
  );

  upstream.on('error', () => {
    if (!response.headersSent) response.writeHead(502, { 'Cache-Control': 'no-store' });
    response.end('Preview application is starting.');
  });
  request.pipe(upstream);
});

server.listen(listenPort, listenHost, () => {
  console.log(`Preview gateway listening on http://${listenHost}:${listenPort}`);
});
