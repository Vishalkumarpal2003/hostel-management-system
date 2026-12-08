const mongoose = require('mongoose');

let dbState = {
  isMemory: false,
  isConnected: false,
};

let cachedPromise = null;

const connectDB = async () => {
  if (dbState.isConnected) {
    return;
  }

  if (cachedPromise) {
    return cachedPromise;
  }

  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;

  if (process.env.USE_MEMORY === 'true' || (!mongoUri && process.env.STRICT_DB !== 'true')) {
    console.log(
      process.env.USE_MEMORY === 'true'
        ? 'Hostel DB: Using in-memory store (USE_MEMORY=true)'
        : 'Hostel DB: No MONGO_URI configured, initializing zero-config in-memory store'
    );
    dbState.isMemory = true;
    dbState.isConnected = true;
    return;
  }

  cachedPromise = (async () => {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        bufferCommands: false,
      });
      console.log(`Hostel MongoDB Connected: ${conn.connection.host}`);
      dbState.isConnected = true;
      dbState.isMemory = false;
    } catch (err) {
      if (process.env.STRICT_DB === 'true') {
        console.error(`MongoDB connection failed in strict mode: ${err.message}`);
        throw err;
      }
      console.warn(`MongoDB connection failed (${err.message}). Using zero-config in-memory store.`);
      dbState.isMemory = true;
      dbState.isConnected = true;
    }
  })();

  return cachedPromise;
};

const disconnectDB = async () => {
  if (!dbState.isMemory && mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  dbState.isConnected = false;
  cachedPromise = null;
};

const getDBState = () => dbState;

module.exports = { connectDB, disconnectDB, getDBState };
