#!/usr/bin/env node
/**
 * Build Configuration Helper for Nexus-V
 * Supports debug and production build modes with different security settings
 * 
 * Debug builds: Fully debuggable, no restrictions
 * Production builds: Protected against tampering, optimized
 * 
 * Built and Produced by The-Nexus-V and AryanVBW
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Build configuration profiles
const BUILD_PROFILES = {
    debug: {
        name: 'Debug',
        description: 'Fully debuggable build with no restrictions',
        env: {
            NODE_ENV: 'development',
            DEBUG_BUILD: 'true',
            ELECTRON_ENABLE_LOGGING: '1',
            ELECTRON_ENABLE_STACK_DUMPING: '1'
        },
        electronBuilderFlags: [],
        viteDefines: {
            '__DEBUG_BUILD__': 'true',
            '__PRODUCTION_BUILD__': 'false',
            '__ENABLE_DEVTOOLS__': 'true',
            '__ANTI_TAMPER__': 'false'
        },
        features: {
            devTools: true,
            logging: true,
            sourceMap: true,
            minify: false,
            asar: false,  // Unpacked for easier debugging
            antiTamper: false,
            debugProtection: false
        }
    },

    production: {
        name: 'Production',
        description: 'Optimized build with security protections',
        env: {
            NODE_ENV: 'production',
            DEBUG_BUILD: 'false'
        },
        electronBuilderFlags: [],
        viteDefines: {
            '__DEBUG_BUILD__': 'false',
            '__PRODUCTION_BUILD__': 'true',
            '__ENABLE_DEVTOOLS__': 'false',
            '__ANTI_TAMPER__': 'true'
        },
        features: {
            devTools: false,
            logging: false,
            sourceMap: false,
            minify: true,
            asar: true,  // Packed for protection
            antiTamper: true,
            debugProtection: true
        }
    }
};

// Generate electron-builder config overrides based on build type
function generateBuilderConfig(buildType) {
    const profile = BUILD_PROFILES[buildType];

    const overrides = {
        // ASAR configuration
        asar: profile.features.asar,

        // For debug builds, make everything accessible
        asarUnpack: profile.features.asar ? ['**/*.node'] : ['**/*']
    };

    if (buildType === 'debug') {
        // Debug build: No compression for faster builds
        overrides.compression = 'store';
    } else {
        // Production build: Maximum compression
        overrides.compression = 'maximum';
    }

    return overrides;
}

// Generate Vite configuration for build type
function generateViteDefines(buildType) {
    const profile = BUILD_PROFILES[buildType];
    return profile.viteDefines;
}

// Write temporary build configuration
function writeBuildConfig(buildType) {
    const profile = BUILD_PROFILES[buildType];

    const config = {
        buildType: buildType,
        timestamp: new Date().toISOString(),
        profile: profile.name,
        features: profile.features,
        defines: profile.viteDefines
    };

    const configPath = path.join(__dirname, '..', '.build-config.json');
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

    console.log(`\n📝 Build configuration written to .build-config.json`);
    return configPath;
}

// Main function
function main() {
    const args = process.argv.slice(2);
    const command = args[0];
    const buildType = args[1] || 'production';

    if (!BUILD_PROFILES[buildType]) {
        console.error(`❌ Invalid build type: ${buildType}`);
        console.log('   Valid types: debug, production');
        process.exit(1);
    }

    const profile = BUILD_PROFILES[buildType];

    switch (command) {
        case 'info':
            console.log(`\n📦 Build Type: ${profile.name}`);
            console.log(`   ${profile.description}\n`);
            console.log('Features:');
            Object.entries(profile.features).forEach(([key, value]) => {
                const icon = value ? '✅' : '❌';
                console.log(`   ${icon} ${key}: ${value}`);
            });
            console.log();
            break;

        case 'config':
            const configPath = writeBuildConfig(buildType);
            console.log(`\n✅ Configuration ready for ${profile.name} build`);
            break;

        case 'env':
            // Output environment variables for shell sourcing
            Object.entries(profile.env).forEach(([key, value]) => {
                console.log(`export ${key}="${value}"`);
            });
            break;

        case 'defines':
            // Output Vite defines as JSON
            console.log(JSON.stringify(profile.viteDefines, null, 2));
            break;

        default:
            console.log(`
Nexus-V Build Configuration Helper

Usage: node scripts/build-config.js <command> [build-type]

Commands:
  info <type>       Show build type information
  config <type>     Generate build configuration file
  env <type>        Output environment variables
  defines <type>    Output Vite defines as JSON

Build Types:
  debug             Fully debuggable, no restrictions
  production        Optimized with security protections

Examples:
  node scripts/build-config.js info debug
  node scripts/build-config.js config production
  eval $(node scripts/build-config.js env debug)
`);
    }
}

// Export for use in other scripts
module.exports = {
    BUILD_PROFILES,
    generateBuilderConfig,
    generateViteDefines,
    writeBuildConfig
};

// Run if called directly
if (require.main === module) {
    main();
}
