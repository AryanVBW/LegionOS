# Release Notes Template

Use this template when writing release notes for Nexus-V releases.

## Structured Format

```markdown
## Features
- [Feature 1]: Brief description
- [Feature 2]: Brief description

## Bug Fixes
- [Fix 1]: What was fixed and impact
- [Fix 2]: What was fixed and impact

## Changes
- [Change 1]: What changed and why
- [Change 2]: What changed and why

## Breaking Changes
- [Breaking]: Description of breaking change and migration path

## Notes
- Additional information for users
```

## Example

```markdown
## Features
- Added cross-platform support for Linux ARM64 builds
- Improved auto-update mechanism with delta downloads

## Bug Fixes
- Fixed memory leak in screenshot capture on Windows
- Resolved startup crash on macOS Sonoma

## Changes
- Updated Electron to v39.2.4
- Improved build artifact validation

## Notes
- Minimum macOS version is now 12.0 (Monterey)
```

## Platform Icons Reference

| Icon | Platform | Usage |
|------|----------|-------|
| `[WIN]` | Windows | Windows-specific features or notes |
| `[MAC]` | macOS | macOS-specific features or notes |
| `[LNX]` | Linux | Linux-specific features or notes |
| `[PKG]` | Package | Build/packaging related |
| `[UPD]` | Update | Auto-update related |

## Best Practices

1. **Be concise**: Each bullet should be one clear sentence
2. **User-focused**: Write from the user's perspective
3. **Actionable**: For breaking changes, include migration steps
4. **Platform-specific**: Tag items that only affect certain platforms
