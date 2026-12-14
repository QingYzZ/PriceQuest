// Run against a disposable collection in the configured database.
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Watch = require('../models/Watch');
const { randomUUID } = require('node:crypto');
if (require('node:fs').existsSync('.env')) process.loadEnvFile();

async function check() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pricequest',
    { serverSelectionTimeoutMS: 10000 });
  const name = 'test_' + randomUUID();
  const TestWatch = mongoose.model(name, Watch.schema, name);
  await TestWatch.init();
  try {
    const key = { owner: randomUUID(), gameId: '123' };
    await TestWatch.updateOne(key, { $set: { title:'Test', targetCents: 499, note: 'Demo' } },
      { upsert:true, runValidators:true });
    assert.equal((await TestWatch.findOne(key)).targetCents,499);
    await TestWatch.updateOne(key, { $set: { targetCents: 0 } }, { upsert:true, runValidators:true });
    assert.equal(await TestWatch.countDocuments(key),1);
    assert.equal((await TestWatch.findOne(key)).targetCents,0);
    await TestWatch.deleteOne(key);
    assert.equal(await TestWatch.countDocuments(key),0);
    console.log('MongoDB create, read, update and delete passed.');
  } finally {
    await TestWatch.collection.drop();
  }
}
check().catch(error => {
  console.error('Database check failed:', error.name, error.code || '');
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
