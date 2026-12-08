const { seedInitialData } = require('./seedData');

let seedPromise = null;
let seededDone = false;

/**
 * Ensures initial admin and sample hostel records exist exactly once per runtime.
 * Safe for concurrent serverless cold starts via single-flight promise lock.
 */
const ensureSeeded = async () => {
  if (seededDone) return;
  if (!seedPromise) {
    seedPromise = seedInitialData()
      .then(() => {
        seededDone = true;
      })
      .catch((err) => {
        seedPromise = null;
        throw err;
      });
  }
  await seedPromise;
};

const resetSeedState = () => {
  seedPromise = null;
  seededDone = false;
};

module.exports = { ensureSeeded, resetSeedState };
