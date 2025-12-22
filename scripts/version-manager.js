#!/usr/bin/env node
/**
 * Version Manager for Nexus-V Cross-Platform Releases
 * Supports independent versioning for Windows, macOS, and Linux
 * 
 * Built and Produced by The-Nexus-V and AryanVBW
 */

const fs = require('fs');
const path = require('path');

const VERSIONS_FILE = path.join(__dirname, '..', 'versions.json');
const PACKAGE_FILE = path.join(__dirname, '..', 'package.json');

// ANSI colors for terminal output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m'
};

const platformIcons = {
    windows: '🪟',
    macos: '🍎',
    linux: '🐧',
    global: '🌐'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function loadVersions() {
    try {
        if (!fs.existsSync(VERSIONS_FILE)) {
            // Initialize versions.json from package.json
            const pkg = JSON.parse(fs.readFileSync(PACKAGE_FILE, 'utf8'));
            const initialVersions = {
                global: pkg.version,
                platforms: {
                    windows: pkg.version,
                    macos: pkg.version,
                    linux: pkg.version
                },
                lastUpdated: new Date().toISOString(),
                history: []
            };
            fs.writeFileSync(VERSIONS_FILE, JSON.stringify(initialVersions, null, 2) + '\n');
            return initialVersions;
        }
        return JSON.parse(fs.readFileSync(VERSIONS_FILE, 'utf8'));
    } catch (error) {
        log(`❌ Error loading versions: ${error.message}`, 'red');
        process.exit(1);
    }
}

function saveVersions(versions) {
    versions.lastUpdated = new Date().toISOString();
    fs.writeFileSync(VERSIONS_FILE, JSON.stringify(versions, null, 2) + '\n');
}

function parseVersion(version) {
    const match = version.match(/^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/);
    if (!match) return null;
    return {
        major: parseInt(match[1]),
        minor: parseInt(match[2]),
        patch: parseInt(match[3]),
        prerelease: match[4] || null
    };
}

function formatVersion(parsed) {
    let version = `${parsed.major}.${parsed.minor}.${parsed.patch}`;
    if (parsed.prerelease) {
        version += `-${parsed.prerelease}`;
    }
    return version;
}

function bumpVersion(version, type) {
    const parsed = parseVersion(version);
    if (!parsed) {
        log(`❌ Invalid version format: ${version}`, 'red');
        process.exit(1);
    }

    switch (type) {
        case 'major':
            parsed.major++;
            parsed.minor = 0;
            parsed.patch = 0;
            parsed.prerelease = null;
            break;
        case 'minor':
            parsed.minor++;
            parsed.patch = 0;
            parsed.prerelease = null;
            break;
        case 'patch':
            parsed.patch++;
            parsed.prerelease = null;
            break;
        default:
            log(`❌ Invalid bump type: ${type}. Use major, minor, or patch.`, 'red');
            process.exit(1);
    }

    return formatVersion(parsed);
}

function validatePlatform(platform) {
    const validPlatforms = ['windows', 'macos', 'linux', 'global', 'all'];
    if (!validPlatforms.includes(platform.toLowerCase())) {
        log(`❌ Invalid platform: ${platform}`, 'red');
        log(`   Valid platforms: ${validPlatforms.join(', ')}`, 'yellow');
        process.exit(1);
    }
    return platform.toLowerCase();
}

function validateVersion(version) {
    if (!parseVersion(version)) {
        log(`❌ Invalid version format: ${version}`, 'red');
        log('   Use semantic versioning: X.Y.Z or X.Y.Z-prerelease', 'yellow');
        process.exit(1);
    }
    return version;
}

// Commands
function cmdGet(platform) {
    const versions = loadVersions();
    platform = validatePlatform(platform || 'all');

    if (platform === 'all') {
        log('\n📦 Nexus-V Version Status\n', 'bright');
        log(`${platformIcons.global} Global:  ${versions.global}`, 'cyan');
        log(`${platformIcons.windows} Windows: ${versions.platforms.windows}`);
        log(`${platformIcons.macos} macOS:   ${versions.platforms.macos}`);
        log(`${platformIcons.linux} Linux:   ${versions.platforms.linux}`);
        log(`\n🕐 Last updated: ${versions.lastUpdated}\n`);
    } else if (platform === 'global') {
        console.log(versions.global);
    } else {
        console.log(versions.platforms[platform]);
    }
}

function cmdSet(platform, version, options = {}) {
    platform = validatePlatform(platform);
    version = validateVersion(version);
    const versions = loadVersions();
    const dryRun = options.dryRun || process.argv.includes('--dry-run');

    if (platform === 'all' || platform === 'global') {
        const oldVersion = versions.global;
        if (!dryRun) {
            versions.global = version;
            versions.platforms.windows = version;
            versions.platforms.macos = version;
            versions.platforms.linux = version;

            // Add to history
            versions.history.unshift({
                date: new Date().toISOString(),
                action: 'set-all',
                from: oldVersion,
                to: version
            });
            versions.history = versions.history.slice(0, 20); // Keep last 20

            saveVersions(versions);

            // Also update package.json
            const pkg = JSON.parse(fs.readFileSync(PACKAGE_FILE, 'utf8'));
            pkg.version = version;
            fs.writeFileSync(PACKAGE_FILE, JSON.stringify(pkg, null, 2) + '\n');
        }

        log(`\n${dryRun ? '🔍 [DRY RUN] Would set' : '✅ Set'} all platforms to ${version}`, dryRun ? 'yellow' : 'green');
    } else {
        const oldVersion = versions.platforms[platform];
        if (!dryRun) {
            versions.platforms[platform] = version;

            // Add to history
            versions.history.unshift({
                date: new Date().toISOString(),
                action: `set-${platform}`,
                from: oldVersion,
                to: version
            });
            versions.history = versions.history.slice(0, 20);

            saveVersions(versions);
        }

        log(`\n${dryRun ? '🔍 [DRY RUN] Would set' : '✅ Set'} ${platformIcons[platform]} ${platform} to ${version}`, dryRun ? 'yellow' : 'green');
    }
}

function cmdBump(platform, type, options = {}) {
    platform = validatePlatform(platform);
    const versions = loadVersions();
    const dryRun = options.dryRun || process.argv.includes('--dry-run');

    if (platform === 'all' || platform === 'global') {
        const oldVersion = versions.global;
        const newVersion = bumpVersion(oldVersion, type);

        if (!dryRun) {
            cmdSet('all', newVersion);
        } else {
            log(`\n🔍 [DRY RUN] Would bump all platforms: ${oldVersion} → ${newVersion}`, 'yellow');
        }
    } else {
        const oldVersion = versions.platforms[platform];
        const newVersion = bumpVersion(oldVersion, type);

        if (!dryRun) {
            cmdSet(platform, newVersion);
        } else {
            log(`\n🔍 [DRY RUN] Would bump ${platformIcons[platform]} ${platform}: ${oldVersion} → ${newVersion}`, 'yellow');
        }
    }
}

function cmdSync() {
    const versions = loadVersions();
    const globalVersion = versions.global;
    const dryRun = process.argv.includes('--dry-run');

    log('\n🔄 Syncing all platforms to global version...', 'cyan');

    Object.keys(versions.platforms).forEach(platform => {
        const oldVersion = versions.platforms[platform];
        if (oldVersion !== globalVersion) {
            log(`   ${platformIcons[platform]} ${platform}: ${oldVersion} → ${globalVersion}`);
            if (!dryRun) {
                versions.platforms[platform] = globalVersion;
            }
        } else {
            log(`   ${platformIcons[platform]} ${platform}: ${oldVersion} (no change)`);
        }
    });

    if (!dryRun) {
        versions.history.unshift({
            date: new Date().toISOString(),
            action: 'sync',
            to: globalVersion
        });
        versions.history = versions.history.slice(0, 20);
        saveVersions(versions);
        log('\n✅ All platforms synced to ' + globalVersion, 'green');
    } else {
        log('\n🔍 [DRY RUN] Would sync all platforms to ' + globalVersion, 'yellow');
    }
}

function cmdHistory() {
    const versions = loadVersions();

    log('\n📜 Version History\n', 'bright');

    if (versions.history.length === 0) {
        log('   No history available', 'yellow');
        return;
    }

    versions.history.forEach((entry, index) => {
        const date = new Date(entry.date).toLocaleString();
        if (entry.action.startsWith('set-')) {
            const platform = entry.action.replace('set-', '');
            const icon = platformIcons[platform] || '📦';
            log(`${index + 1}. [${date}] ${icon} ${entry.from} → ${entry.to}`);
        } else if (entry.action === 'sync') {
            log(`${index + 1}. [${date}] 🔄 Synced all to ${entry.to}`);
        }
    });
    console.log();
}

function showHelp() {
    console.log(`
${colors.bright}Nexus-V Version Manager${colors.reset}
Manage independent versions for Windows, macOS, and Linux releases.

${colors.cyan}Usage:${colors.reset}
  node scripts/version-manager.js <command> [options]

${colors.cyan}Commands:${colors.reset}
  ${colors.green}get${colors.reset} [platform]              Get version(s). Platforms: windows, macos, linux, global, all
  ${colors.green}set${colors.reset} <platform> <version>    Set version for a platform
  ${colors.green}bump${colors.reset} <platform> <type>      Bump version. Types: major, minor, patch
  ${colors.green}sync${colors.reset}                        Sync all platforms to global version
  ${colors.green}history${colors.reset}                     Show version change history

${colors.cyan}Options:${colors.reset}
  --dry-run                     Show what would change without making changes

${colors.cyan}Examples:${colors.reset}
  node scripts/version-manager.js get                    # Show all versions
  node scripts/version-manager.js get windows            # Get Windows version only
  node scripts/version-manager.js set windows 1.1.0      # Set Windows to 1.1.0
  node scripts/version-manager.js bump linux patch       # 1.0.19 → 1.0.20
  node scripts/version-manager.js bump all minor         # Bump all platforms
  node scripts/version-manager.js sync                   # Sync all to global

${colors.yellow}Built and Produced by The-Nexus-V and AryanVBW${colors.reset}
`);
}

// Main
const args = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const command = args[0];

switch (command) {
    case 'get':
        cmdGet(args[1]);
        break;
    case 'set':
        if (!args[1] || !args[2]) {
            log('❌ Usage: version-manager.js set <platform> <version>', 'red');
            process.exit(1);
        }
        cmdSet(args[1], args[2]);
        break;
    case 'bump':
        if (!args[1] || !args[2]) {
            log('❌ Usage: version-manager.js bump <platform> <major|minor|patch>', 'red');
            process.exit(1);
        }
        cmdBump(args[1], args[2]);
        break;
    case 'sync':
        cmdSync();
        break;
    case 'history':
        cmdHistory();
        break;
    case 'help':
    case '--help':
    case '-h':
        showHelp();
        break;
    default:
        if (command) {
            log(`❌ Unknown command: ${command}`, 'red');
        }
        showHelp();
        process.exit(command ? 1 : 0);
}
