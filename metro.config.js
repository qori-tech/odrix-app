const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Apply URL relocation only to the Netlify web build, leaving development and
// native exports on Expo's standard asset paths.
if (process.env.ODRIX_WEB_EXPORT === '1') {
  config.transformer.assetPlugins = [
    ...(config.transformer.assetPlugins ?? []),
    require.resolve('./scripts/netlify-assets.cjs'),
  ];
}

// Windows can exhaust file handles while both Metro worker pools are active.
// Keep Expo's transforms/resolver; only bound concurrency on this platform.
if (process.platform === 'win32') config.maxWorkers = 1;

// Exports and isolated QA installs are not application sources. Preserve Expo's
// exclusions and match only these root folders, including on Windows paths.
const defaults = config.resolver.blockList;
function excludeDirectory(folder) {
  // Metro's Windows watcher tests POSIX-normalized paths; its resolver can pass
  // native paths. Match both, otherwise exclusions silently miss watched folders.
  const absolute = path.resolve(__dirname, folder).split(/[\\/]/)
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[\\\\/]');
  return new RegExp(`^${absolute}(?:[\\\\/]|$)`);
}
const ignoredFolders = ['tmp', 'dist', 'dist-review', '.git'];
if (process.platform === 'win32') {
  // C++/Java/ObjC implementation trees are read by native build tools, not Metro.
  // Keep Libraries, src, assets and JS dependencies available for every platform.
  for (const folder of ['ReactAndroid', 'ReactCommon', 'ReactApple', 'React']) {
    ignoredFolders.push(path.join('node_modules', 'react-native', folder));
  }
}
const excluded = ignoredFolders.map(excludeDirectory);
config.resolver.blockList = [
  ...(Array.isArray(defaults) ? defaults : defaults ? [defaults] : []),
  ...excluded,
];

module.exports = config;
