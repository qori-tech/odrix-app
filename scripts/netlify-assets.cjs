/** Netlify's manual uploader can omit folders named node_modules, including
 * Expo's exported icon/font assets. Change their public URL before Metro
 * serializes the modules so bundle hashes and exported files stay consistent.
 */
module.exports = function netlifyAssets(asset) {
  return {
    ...asset,
    httpServerLocation: asset.httpServerLocation.replace(/\/node_modules(?=\/|$)/g, '/vendor'),
  };
};
