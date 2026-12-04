// Copies the UI5 webapp into the application router so it is served on BTP at /claimflow/index.html
const fs = require('node:fs'); const path = require('node:path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, '.deploy/app-router/resources/claimflow');
fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(path.join(root, 'app/claimflow/webapp'), target, { recursive: true });
console.log('UI copied to', target);
