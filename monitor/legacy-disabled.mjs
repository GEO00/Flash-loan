console.error('Legacy trading/deployment entry points are disabled in this review build. Use npm run scan or npm start for read-only quotes, and npm run test:local for local atomic execution checks. Review the execution contracts, ABI/configuration and independent security findings before any live deployment.');
process.exitCode=1;
