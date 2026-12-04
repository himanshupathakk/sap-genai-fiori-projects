// CAP bootstrap with a small logging middleware (shows where requests enter the backend).
const cds = require('@sap/cds');
cds.on('bootstrap', app => {
  app.use('/odata/v4/claims', (req, res, next) => {
    const started = Date.now();
    res.on('finish', () => console.info('[claims-api]', req.method, req.originalUrl, res.statusCode, (Date.now() - started) + 'ms'));
    next();
  });
});
module.exports = cds.server;
