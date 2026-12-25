const fs = require('fs');
const path = require('path');
const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');

/**
 * Puts the Siri App Shortcuts ("Hey Siri, start Charades") into the app
 * target.
 *
 * iOS reads App Shortcuts from metadata Xcode extracts when it builds the app
 * target itself, so the intents cannot live in a pod like the rest of the
 * native code. This copies modules/charades-shortcuts/app-target/*.swift into
 * ios/<App>/ at prebuild and adds them to the app's sources.
 */
const SOURCE_DIR = path.join(__dirname, '..', 'modules', 'charades-shortcuts', 'app-target');
const FILES = ['CharadesAppShortcuts.swift'];

function withAppShortcuts(config) {
  config = withDangerousMod(config, [
    'ios',
    async (config) => {
      const target = path.join(config.modRequest.platformProjectRoot, config.modRequest.projectName);
      for (const file of FILES) fs.copyFileSync(path.join(SOURCE_DIR, file), path.join(target, file));
      return config;
    },
  ]);

  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const group = config.modRequest.projectName;
    for (const file of FILES) {
      const filepath = `${group}/${file}`;
      if (!project.hasFile(filepath)) {
        IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: group, project });
      }
    }
    return config;
  });
}

module.exports = withAppShortcuts;
