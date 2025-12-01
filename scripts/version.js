#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Read package.json
const packageJsonPath = path.join(__dirname, '..', 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

// Get current version
const currentVersion = packageJson.version;
console.log(`Current version: ${currentVersion}`);

// Parse command line arguments
const args = process.argv.slice(2);
const newVersion = args[0];

if (!newVersion) {
  console.log('\nUsage: node scripts/version.js <new-version>');
  console.log('Examples:');
  console.log('  node scripts/version.js 1.0.1    # Patch version');
  console.log('  node scripts/version.js 1.1.0    # Minor version');
  console.log('  node scripts/version.js 2.0.0    # Major version');
  console.log('  node scripts/version.js 1.0.0-beta.1  # Pre-release');
  process.exit(1);
}

// Validate version format (basic semver)
const versionRegex = /^(\d+)\.(\d+)\.(\d+)(?:-([a-zA-Z0-9.-]+))?$/;
if (!versionRegex.test(newVersion)) {
  console.error('❌ Invalid version format. Please use semantic versioning (e.g., 1.0.0, 1.1.0-beta.1)');
  process.exit(1);
}

// Update package.json
packageJson.version = newVersion;
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');

console.log(`✅ Updated version to: ${newVersion}`);
console.log('\nNext steps:');
console.log('1. Commit the changes: git add package.json && git commit -m "chore: bump version to v' + newVersion + '"');
console.log('2. Create and push a tag: git tag v' + newVersion + ' && git push origin v' + newVersion);
console.log('3. GitHub Actions will automatically build and release the new version');
