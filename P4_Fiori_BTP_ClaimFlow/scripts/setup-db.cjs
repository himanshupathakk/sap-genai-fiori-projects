// Run once: creates db/claimflow.sqlite with the seed data. An existing database is kept (data survives restarts).
const fs = require('node:fs'); const path = require('node:path'); const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'); const target = path.join(root, 'db/claimflow.sqlite');
if (fs.existsSync(target)) console.log('Existing db/claimflow.sqlite kept. Delete it to reset the demo data.');
else { const r = spawnSync(process.execPath, [require.resolve('@sap/cds-dk/bin/cds.js'), 'deploy'], { cwd: root, stdio: 'inherit' }); process.exitCode = r.status ?? 1; }
