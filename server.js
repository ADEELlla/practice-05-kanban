const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8']
};

const port = Number(process.env.PORT || 4173);
http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = files[pathname];

  if (!file) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  try {
    const data = await fs.readFile(path.join(__dirname, 'public', file[0]));
    res.writeHead(200, { 'Content-Type': file[1] });
    res.end(data);
  } catch {
    res.writeHead(500);
    res.end('Server error');
  }
}).listen(port, '127.0.0.1', () => {
  console.log('Канбан-доска: http://127.0.0.1:' + port);
});
