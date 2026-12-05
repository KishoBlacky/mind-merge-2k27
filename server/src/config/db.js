const mongoose = require('mongoose');
const { env } = require('./env');

mongoose.set('strictQuery', true);

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersAttached = false;

function attachListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    if (!env.isTest) console.log(`[db] MongoDB connected (${mongoose.connection.name})`);
  });
  mongoose.connection.on('reconnected', () => {
    if (!env.isTest) console.log('[db] MongoDB reconnected');
  });
  mongoose.connection.on('disconnected', () => {
    if (!env.isTest) console.warn('[db] MongoDB disconnected');
  });
  mongoose.connection.on('error', (err) => {
    console.error('[db] MongoDB connection error:', err.message);
  });
}

function getDatabaseStatus() {
  return READY_STATES[mongoose.connection.readyState] || 'disconnected';
}

async function connectDB(uri = env.mongoUri) {
  attachListeners();
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    heartbeatFrequencyMS: 10000,
  });
  // Ensure unique indexes exist before serving requests (enforces duplicate prevention).
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDB, disconnectDB, getDatabaseStatus };
