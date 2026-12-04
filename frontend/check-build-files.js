const { accessSync, constants } = require('node:fs');
const { createRequire } = require('node:module');
const { basename, dirname } = require('node:path');

// React Scripts 4's checker accesses fs.F_OK, which Node 24 deprecates.
const requireFromBuild = createRequire(require.resolve('react-scripts/scripts/build'));
const checker = requireFromBuild.resolve('react-dev-utils/checkRequiredFiles');
requireFromBuild(checker);
require.cache[checker].exports = files => files.every(file => {
  try {
    accessSync(file, constants.F_OK);
    return true;
  } catch {
    console.log('Could not find a required file.');
    console.log(`  Name: ${basename(file)}`);
    console.log(`  Searched in: ${dirname(file)}`);
    return false;
  }
});
