/**
 * Puts the unlockable app icons in the iOS build.
 *
 * Each icon becomes its own app icon set in the asset catalog, and the build
 * is told to include them as alternates, so iOS can switch to one by name
 * (see modules/app-icon). Xcode writes the Info.plist entries itself from
 * ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES, so nothing is listed twice.
 *
 * Options: { icons: { [iconName]: "./path/to/1024.png" } }. The names must
 * match LOOKS in src/looks/looks.ts.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject } = require('expo/config-plugins');

const CONTENTS = {
  images: [{ filename: 'icon.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
  info: { author: 'expo', version: 1 },
};

function withIconSets(config, icons) {
  return withDangerousMod(config, [
    'ios',
    async (mod) => {
      const { projectRoot, platformProjectRoot, projectName } = mod.modRequest;
      const catalog = path.join(platformProjectRoot, projectName, 'Images.xcassets');
      for (const [name, source] of Object.entries(icons)) {
        const set = path.join(catalog, `${name}.appiconset`);
        fs.mkdirSync(set, { recursive: true });
        fs.copyFileSync(path.resolve(projectRoot, source), path.join(set, 'icon.png'));
        fs.writeFileSync(path.join(set, 'Contents.json'), `${JSON.stringify(CONTENTS, null, 2)}\n`);
      }
      return mod;
    },
  ]);
}

function withBuildSettings(config, names) {
  return withXcodeProject(config, (mod) => {
    const configurations = mod.modResults.pbxXCBuildConfigurationSection();
    for (const entry of Object.values(configurations)) {
      const settings = entry && typeof entry === 'object' ? entry.buildSettings : undefined;
      // Only the app target names an app icon; pods and extensions do not.
      if (!settings || !settings.ASSETCATALOG_COMPILER_APPICON_NAME) continue;
      settings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = `"${names.join(' ')}"`;
      settings.ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = 'YES';
    }
    return mod;
  });
}

module.exports = function withAlternateAppIcons(config, options = {}) {
  const icons = options.icons || {};
  const names = Object.keys(icons);
  if (names.length === 0) return config;
  return withBuildSettings(withIconSets(config, icons), names);
};
