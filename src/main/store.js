// Shared electron-store instance.
// Import this everywhere instead of calling `new Store()` in multiple files,
// so all reads/writes go through a single object.
const Store = require('electron-store')
module.exports = new Store()
