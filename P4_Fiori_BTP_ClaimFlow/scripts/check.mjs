// Quick structure check before building or deploying.
import fs from 'node:fs';
const need = ['db/schema.cds', 'srv/claim-service.cds', 'srv/claim-service.js', 'srv/rules.js', 'app/claimflow/webapp/manifest.json', 'xs-security.json', 'mta.yaml', '.deploy/app-router/xs-app.json'];
let ok = true;
for (const f of need) { const e = fs.existsSync(f); ok &&= e; console.log(e ? 'OK     ' : 'MISSING', f); }
const m = JSON.parse(fs.readFileSync('app/claimflow/webapp/manifest.json'));
console.log('UI5 app id:', m['sap.app'].id);
process.exitCode = ok ? 0 : 1;
