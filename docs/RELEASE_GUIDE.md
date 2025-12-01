# Nexus-V Release Guide

**VoxKernel - Complexity ends here.**

This guide explains how to create releases for Nexus-V using the automated GitHub Actions workflow.

## 🚀 Release Process

### 1. Update Version

Use the version script to update the package.json version:

```bash
# Patch version (bug fixes)
npm run version 1.0.1

# Minor version (new features)
npm run version 1.1.0

# Major version (breaking changes)
npm run version 2.0.0

# Pre-release versions
npm run version 1.0.0-beta.1
```

### 2. Commit and Tag

```bash
# Commit the version change
git add package.json
git commit -m "chore: bump version to v1.0.1"

# Create and push the tag
git tag v1.0.1
git push origin v1.0.1
```

### 3. Automated Release

Once you push a tag (e.g., `v1.0.1`), GitHub Actions will automatically:

1. Build the unsigned macOS app
2. Create a GitHub Release
3. Attach the `.dmg` and `.zip` files
4. Generate release notes with installation instructions

## 🔧 Manual Release

You can also trigger a manual release through GitHub Actions:

1. Go to the Actions tab in your repository
2. Select "Release macOS Unsigned" workflow
3. Click "Run workflow"
4. Enter the version number (e.g., `1.0.1`)
5. Click "Run workflow"

## 📦 Build Artifacts

The workflow generates:

- **`.dmg` file**: Standard macOS disk image for distribution
- **`.zip` file**: Archive containing the `.app` bundle
- **Release notes**: Including installation instructions for unsigned apps

## ⚠️ Unsigned Application Notice

All releases are **unsigned** to avoid certificate complexity. Users must run:

```bash
xattr -cr /Applications/Nexus-V.app
```

This command is automatically included in every release description.

## 🏷️ Semantic Versioning

We follow semantic versioning (SemVer):

- **MAJOR**: Breaking changes
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

Examples:
- `1.0.0` - First stable release
- `1.0.1` - Bug fix release
- `1.1.0` - Feature release
- `2.0.0` - Breaking changes
- `1.0.0-beta.1` - Pre-release

## 🔍 Troubleshooting

### Build Failures

If the GitHub Actions build fails:

1. Check the workflow logs for errors
2. Ensure the version number follows SemVer format
3. Verify the build script works locally: `npm run build:unsigned`

### Release Issues

If the release creation fails:

1. Check GitHub token permissions
2. Ensure the repository has the correct settings for releases
3. Verify the tag format (must start with `v`)

### Local Testing

Test the build process locally:

```bash
# Install dependencies
npm install

# Build unsigned version
npm run build:unsigned

# Check the output
ls -la release/
```

## 📋 Release Checklist

Before creating a release:

- [ ] Update version using `npm run version`
- [ ] Test the app locally with `npm run build:unsigned`
- [ ] Update CHANGELOG.md (if applicable)
- [ ] Commit and tag the version
- [ ] Push the tag to trigger the workflow
- [ ] Verify the release was created successfully
- [ ] Test the downloaded `.dmg` file

## 🔄 Rollback

If you need to rollback a release:

1. Delete the GitHub release
2. Delete the tag: `git tag -d v1.0.1 && git push --delete origin v1.0.1`
3. Create a new release with the correct version
