/* global __dirname */
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const cli = path.join(path.dirname(require.resolve('expo/package.json')), 'bin', 'cli');
const result = spawnSync(process.execPath, [cli, 'export', '--platform', 'web'], {
  cwd: path.resolve(__dirname, '..'),
  env: { ...process.env, ODRIX_WEB_EXPORT: '1' },
  stdio: 'inherit',
});
if (result.error) {
  console.error('No se pudo iniciar la exportación web:', result.error.message);
}
process.exitCode = result.status ?? 1;
