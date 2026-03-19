const http = require('http');
const url = require('url');
const fetch = require('node-fetch');

// 上游：Cloudflare DoH（国内更稳）
const UPSTREAM = 'https://cloudflare-dns.com/dns-query';
// 上游：Google DoH
// const UPSTREAM = 'https://dns.google/dns-query';

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url);

  // 跨域预检
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Accept'
    });
    return res.end();
  }

  // 仅处理 DoH 路径
  if (parsedUrl.pathname !== '/dns-query') {
    res.writeHead(404);
    return res.end('Not Found');
  }

  try {
    // 读取 POST 体
    const body = req.method === 'POST'
      ? await new Promise((resolve) => {
          let data = Buffer.from('');
          req.on('data', chunk => data = Buffer.concat([data, chunk]));
          req.on('end', () => resolve(data));
        })
      : undefined;

    // 转发到上游 DoH
    const resp = await fetch(UPSTREAM, {
      method: req.method,
      headers: {
        Host: new URL(UPSTREAM).host,
        'Content-Type': 'application/dns-message',
        Accept: req.headers.accept || ''
      },
      body,
      timeout: 8000
    });

    const respBody = await resp.buffer();
    const headers = {
      ...Object.fromEntries(resp.headers),
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'max-age=300'
    };

    res.writeHead(200, headers);
    res.end(respBody);
  } catch (err) {
    res.writeHead(502);
    res.end(`Proxy Error: ${err.message}`);
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`DoH Proxy running on port ${PORT}`);
});