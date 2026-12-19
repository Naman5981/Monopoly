import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

for (const path of ['../../vercel.json', '../../../vercel.json']) {
  test(`Host and guest routes share browser protections in ${path}`, () => {
    const config = JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
    const rule = config.headers.find(({ source }) => source === '/(.*)');
    assert.ok(rule, 'Expected a policy covering every route');
    const headers = Object.fromEntries(rule.headers.map(({ key, value }) => [key, value]));
    assert.equal(headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(headers['Referrer-Policy'], 'no-referrer');
    const directives = headers['Content-Security-Policy'].split(';').map(value => value.trim());
    assert.ok(directives.includes("base-uri 'self'"));
    assert.ok(directives.includes("object-src 'none'"));
  });
}
