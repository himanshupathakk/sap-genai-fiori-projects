// End-to-end API tests against a real CAP server (needs `npm install`): npm test
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const port = 4979, base = `http://localhost:${port}/odata/v4/claims`;
const child = spawn(process.execPath, [require.resolve('@sap/cds-dk/bin/cds.js'), 'serve', '--in-memory', '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'] });
let logs = ''; child.stdout.on('data', d => logs += d); child.stderr.on('data', d => logs += d);
const auth = u => 'Basic ' + Buffer.from(`${u}:${u}`).toString('base64');
async function call(user, path, method = 'GET', body, expected = 200) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Authorization: auth(user) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const raw = await r.text();
  assert.equal(r.status, expected, `${user} ${method} ${path}: ${raw}`);
  return raw ? JSON.parse(raw) : undefined;
}
const d = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
try {
  for (let i = 0; i < 100; i++) { try { const r = await fetch(base + '/Claims', { headers: { Authorization: auth('bob') } }); if (r.ok) break; } catch {} await new Promise(r => setTimeout(r, 150)); }
  const valid = { title: 'Workshop Hamburg', costCenter: 'CC-1010', items: [{ category: 'Travel', expenseDate: d(3), description: 'Train', amount: 89.9 }, { category: 'Meals', expenseDate: d(3), description: 'Lunch', amount: 18 }] };
  // T01 ownership: alice sees only her own claims, bob (reviewer) sees all
  const aliceList = (await call('alice', '/Claims')).value; assert.ok(aliceList.every(c => c.createdBy === 'alice'));
  assert.ok((await call('bob', '/Claims')).value.length > aliceList.length); console.log('PASS T01 ownership on read');
  // T02 invalid create rejected, nothing inserted
  await call('alice', '/Claims', 'POST', { ...valid, items: [{ ...valid.items[0], amount: -1 }] }, 400);
  await call('alice', '/Claims', 'POST', { ...valid, status: 'Approved' }, 400);
  assert.equal((await call('alice', '/Claims')).value.length, aliceList.length); console.log('PASS T02 invalid create rejected');
  // T03 valid create -> Draft with server-calculated total, separate read returns same data
  const c = await call('alice', '/Claims', 'POST', { ...valid, total: 1 }, 201);
  assert.equal(c.status, 'Draft'); assert.equal(Number(c.total), 107.9);
  const again = await call('alice', `/Claims(${c.ID})?$expand=items`); assert.equal(again.items.length, 2); console.log('PASS T03 create + read back');
  // T04 other employee cannot read or change it
  await call('dave', `/Claims(${c.ID})`, 'GET', undefined, 404);
  await call('dave', `/Claims(${c.ID})`, 'PATCH', { title: 'Hijacked title' }, 403); console.log('PASS T04 foreign claim protected');
  // T05 status cannot be patched directly
  await call('alice', `/Claims(${c.ID})`, 'PATCH', { status: 'Approved' }, 400); console.log('PASS T05 status locked');
  // T06 submit; repeated submit gives 409 without state change
  assert.equal((await call('alice', '/submitClaim', 'POST', { ID: c.ID })).status, 'Submitted');
  await call('alice', '/submitClaim', 'POST', { ID: c.ID }, 409);
  await call('alice', `/Claims(${c.ID})`, 'PATCH', { title: 'Changed after submit' }, 409); console.log('PASS T06 submit + repeat');
  // T07 employee cannot decide; reviewer reject needs reason; carol cannot review own claim
  await call('alice', '/decideClaim', 'POST', { ID: c.ID, decision: 'Approved' }, 403);
  await call('bob', '/decideClaim', 'POST', { ID: c.ID, decision: 'Rejected', reason: '' }, 400);
  assert.equal((await call('bob', '/decideClaim', 'POST', { ID: c.ID, decision: 'Approved' })).status, 'Approved');
  await call('bob', '/decideClaim', 'POST', { ID: c.ID, decision: 'Rejected', reason: 'second decision' }, 409); console.log('PASS T07 review rules');
  const own = await call('carol', '/Claims', 'POST', valid, 201);
  await call('carol', '/submitClaim', 'POST', { ID: own.ID });
  await call('carol', '/decideClaim', 'POST', { ID: own.ID, decision: 'Approved' }, 403); console.log('PASS T08 four-eyes principle');
  // T09 above 1000 EUR needs justification before submit
  const big = await call('alice', '/Claims', 'POST', { ...valid, items: [{ category: 'Training', expenseDate: d(5), description: 'SAP course', amount: 1200 }] }, 201);
  await call('alice', '/submitClaim', 'POST', { ID: big.ID }, 400);
  await call('alice', `/Claims(${big.ID})`, 'PATCH', { justification: 'Required for the BTP project' });
  await call('alice', '/submitClaim', 'POST', { ID: big.ID }); console.log('PASS T09 justification rule + retry');
  // T10 missing ID -> 404
  await call('alice', '/Claims(aaaaaaaa-0000-4000-8000-999999999999)', 'GET', undefined, 404); console.log('PASS T10 missing record');
  console.log('All API tests passed');
} catch (e) { console.error(e.message); console.error(logs.slice(-2000)); process.exitCode = 1; }
finally { child.kill(); }
