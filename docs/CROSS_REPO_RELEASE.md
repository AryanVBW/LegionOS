# Cross-Repository Release Setup

This document explains how to set up the release workflow to publish from the development repository (`AryanVBW/nexus-v-public`) to the public repository (`The-Nexus-V/nexus`).

## Prerequisites

1. **Personal Access Token**: Create a GitHub Personal Access Token with the following permissions:
   - `repo` (Full control of private repositories)
   - `public_repo` (Access public repositories)
   - `workflow` (Update GitHub Action workflows)

2. **Repository Access**: Ensure the token has access to both repositories:
   - Source: `AryanVBW/nexus-v-public` (where the workflow runs)
   - Target: `The-Nexus-V/nexus` (where releases are published)

## Setup Steps

### 1. Create Personal Access Token

1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Click "Generate new token (classic)"
3. Give it a descriptive name (e.g., "Release Publisher")
4. Set expiration (recommended: 90 days)
5. Select scopes:
   - ✅ `repo` - Full control of private repositories
   - ✅ `public_repo` - Access public repositories
   - ✅ `workflow` - Update GitHub Action workflows
6. Click "Generate token"
7. **Important**: Copy the token immediately (you won't see it again)

### 2. Add Repository Secret

1. Navigate to the source repository: `AryanVBW/nexus-v-public`
2. Go to Settings → Secrets and variables → Actions
3. Click "New repository secret"
4. Name: `RELEASE_TOKEN`
5. Secret: [Paste your personal access token]
6. Click "Add secret"

### 3. Verify Permissions

The token must have write access to:
- `AryanVBW/nexus-v-public` (to run the workflow)
- `The-Nexus-V/nexus` (to create releases)

## Workflow Configuration

The workflow is already configured to:
- Build the application for both Intel (x64) and Apple Silicon (arm64)
- Create releases with proper naming
- Publish to `The-Nexus-V/nexus` repository
- Generate comprehensive release notes

## Usage

### Manual Release

1. Go to Actions → Release VoxKernel in the source repository
2. Click "Run workflow"
3. Enter version number (e.g., `1.2.0`)
4. Click "Run workflow"

### Tag-based Release

1. Create and push a tag:
   ```bash
   git tag v1.2.0
   git push origin v1.2.0
   ```

## Troubleshooting

### Permission Denied

If you get a permission error:
1. Verify the token has the correct scopes
2. Ensure you're a collaborator on both repositories
3. Check that the `RELEASE_TOKEN` secret is correctly set

### Repository Not Found

If the workflow can't find the target repository:
1. Verify the repository name is correct: `The-Nexus-V/nexus`
2. Ensure the token has access to public repositories
3. Check if the repository exists and is accessible

### Release Already Exists

If a release with the same tag already exists:
1. The workflow will automatically delete and recreate the tag
2. Existing releases will be updated with new artifacts

## Security Considerations

- **Token Rotation**: Rotate the personal access token regularly (every 90 days)
- **Least Privilege**: Only grant necessary permissions
- **Audit**: Monitor token usage in GitHub Settings
- **Backup**: Store the token securely (password manager)

## Automation

The workflow will:
1. Build the application for both architectures
2. Generate `.dmg` and `.zip` files for each architecture
3. Create comprehensive release notes
4. Publish to the public repository
5. Update the tag if it already exists

## Release Artifacts

Each release will contain:
- `Nexus-V-{version}-x64.dmg` - Intel DMG
- `Nexus-V-{version}-arm64.dmg` - Apple Silicon DMG
- `Nexus-V-{version}-x64.zip` - Intel ZIP
- `Nexus-V-{version}-arm64.zip` - Apple Silicon ZIP

## Support

For issues with the release workflow:
1. Check the workflow logs in Actions tab
2. Verify the token permissions
3. Ensure both repositories are accessible
4. Review this documentation for common issues
