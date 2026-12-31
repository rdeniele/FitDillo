// Node 24. Exercise the shipped runtime, model and bridge without a UI or network.
// Stub only device-specific image decoding and the native messaging interface.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const ts = require('typescript');

const asset = (name) => fs.readFileSync('assets/recognition/' + name);
const source = fs.readFileSync('src/features/nutrition/inference.ts', 'utf8');
const library = { exports: {} };
vm.runInNewContext(ts.transpile(source, { module: ts.ModuleKind.CommonJS }), library);
const runtime = Buffer.from(JSON.parse(asset('runtime.json')).script);
assert.equal(
  crypto.createHash('sha256').update(runtime).digest('hex'),
  '654435ead2d823e56d5893ec53be49f6ddb7e827096561aae63501071470cf23',
);
const html = library.exports.documentFor(runtime.toString());
const scripts = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1]);
assert.equal(scripts.length, 2);
const chunks = [];
for (const part of [asset('runtime.zip'), asset('food.zip'), Buffer.from('test')]) {
  const base64 = part.toString('base64');
  const width = 256 * 1024;
  for (let i = 0; i < base64.length; i += width)
    chunks.push([base64.slice(i, i + width), i + width >= base64.length]);
}
const env = {
  console,
  URL,
  Blob,
  Response,
  atob,
  performance,
  setTimeout,
  clearTimeout,
  navigator: { userAgent: 'WebView' },
  location: { href: 'about:blank' },
  fetch(url, options) {
    assert.match(String(url), /^blob:/);
    return fetch(url, options);
  },
  Image: class {
    async decode() {}
  },
  document: {
    createElement: () => ({
      getContext: () => ({
        drawImage() {},
        getImageData: () => ({ data: new Uint8Array(224 * 224 * 4).fill(128) }),
      }),
    }),
  },
};
env.self = env;
env.window = env;
const timeout = setTimeout(() => {
  throw Error('No classifier response');
}, 45000);
env.ReactNativeWebView = {
  postMessage(s) {
    const response = JSON.parse(s);
    if (response === 'next') return setImmediate(() => env.pushPart(...chunks.shift()));
    clearTimeout(timeout);
    assert.equal(chunks.length, 0);
    assert.equal(response.length, 101);
    assert.ok(response.every(Number.isFinite));
    // Compare with the reference export on a grey 224 x 224 input.
    assert.ok(Math.abs(Math.max(...response) - 1.6009074) < 0.0001);
    assert.ok(Math.abs(Math.min(...response) + 0.91266125) < 0.0001);
    console.log('Food-101 runtime and model passed the reference check.');
  },
};
vm.runInNewContext(scripts.join('\n'), env);
