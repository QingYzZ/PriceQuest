const mongoose = require('mongoose');
const createApp = require('./app');
const Watch = require('./models/Watch');
const { existsSync } = require('node:fs');

if (existsSync('.env')) process.loadEnvFile();

async function start() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pricequest';
  const port = Number(process.env.PORT || 3000);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Watch.init();
  createApp(Watch).listen(port, '0.0.0.0', () => {
    console.log('PriceQuest is running at http://localhost:' + port);
  });
}

start().catch(error => {
  console.error('Startup failed (' + error.name + '). Check MongoDB, MONGODB_URI and network access.');
  process.exit(1);
});
