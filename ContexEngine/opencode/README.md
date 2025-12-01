<p align="center">
  <a href="https://contexengine.ai">
    <picture>
      <source srcset="packages/console/app/src/asset/logo-ornate-dark.svg" media="(prefers-color-scheme: dark)">
      <source srcset="packages/console/app/src/asset/logo-ornate-light.svg" media="(prefers-color-scheme: light)">
      <img src="packages/console/app/src/asset/logo-ornate-light.svg" alt="ContexEngine logo">
    </picture>
  </a>
</p>
<p align="center">The AI coding agent built for the terminal.</p>
<p align="center">
  <a href="https://contexengine.ai/discord"><img alt="Discord" src="https://img.shields.io/discord/1391832426048651334?style=flat-square&label=discord" /></a>
  <a href="https://www.npmjs.com/package/contexengine"><img alt="npm" src="https://img.shields.io/npm/v/contexengine?style=flat-square" /></a>
  <a href="https://github.com/sst/contexengine/actions/workflows/publish.yml"><img alt="Build status" src="https://img.shields.io/github/actions/workflow/status/sst/contexengine/publish.yml?style=flat-square&branch=dev" /></a>
</p>

[![ContexEngine Terminal UI](packages/web/src/assets/lander/screenshot.png)](https://contexengine.ai)

---

### Installation

```bash
# YOLO
curl -fsSL https://contexengine.ai/install | bash

# Package managers
npm i -g contexengine@latest        # or bun/pnpm/yarn
scoop bucket add extras; scoop install extras/ContexEngine  # Windows
choco install ContexEngine             # Windows
brew install ContexEngine              # macOS and Linux
paru -S ContexEngine-bin               # Arch Linux
mise use --pin -g ubi:sst/contexengine # Any OS
nix run nixpkgs#ContexEngine           # or github:sst/contexengine for latest dev branch
```

> [!TIP]
> Remove versions older than 0.1.x before installing.

#### Installation Directory

The install script respects the following priority order for the installation path:

1. `$CONTEXENGINE_INSTALL_DIR` - Custom installation directory
2. `$XDG_BIN_DIR` - XDG Base Directory Specification compliant path
3. `$HOME/bin` - Standard user binary directory (if exists or can be created)
4. `$HOME/.contexengine/bin` - Default fallback

```bash
# Examples
CONTEXENGINE_INSTALL_DIR=/usr/local/bin curl -fsSL https://contexengine.ai/install | bash
XDG_BIN_DIR=$HOME/.local/bin curl -fsSL https://contexengine.ai/install | bash
```

### Agents

ContexEngine includes two built-in agents you can switch between,
you can switch between these using the `Tab` key.

- **build** - Default, full access agent for development work
- **plan** - Read-only agent for analysis and code exploration
  - Denies file edits by default
  - Asks permission before running bash commands
  - Ideal for exploring unfamiliar codebases or planning changes

Also, included is a **general** subagent for complex searches and multi-step tasks.
This is used internally and can be invoked using `@general` in messages.

Learn more about [agents](https://contexengine.ai/docs/agents).

### Documentation

For more info on how to configure ContexEngine [**head over to our docs**](https://contexengine.ai/docs).

### Contributing

If you're interested in contributing to ContexEngine, please read our [contributing docs](./CONTRIBUTING.md) before submitting a pull request.

### Building on ContexEngine

If you are working on a project that's related to ContexEngine and is using "ContexEngine" as a part of its name; for example, "ContexEngine-dashboard" or "ContexEngine-mobile", please add a note to your README to clarify that it is not built by the ContexEngine team and is not affiliated with us in anyway.

### FAQ

#### How is this different than Claude Code?

It's very similar to Claude Code in terms of capability. Here are the key differences:

- 100% open source
- Not coupled to any provider. Although Anthropic is recommended, ContexEngine can be used with OpenAI, Google or even local models. As models evolve the gaps between them will close and pricing will drop so being provider-agnostic is important.
- Out of the box LSP support
- A focus on TUI. ContexEngine is built by neovim users and the creators of [terminal.shop](https://terminal.shop); we are going to push the limits of what's possible in the terminal.
- A client/server architecture. This for example can allow ContexEngine to run on your computer, while you can drive it remotely from a mobile app. Meaning that the TUI frontend is just one of the possible clients.

#### What's the other repo?

The other confusingly named repo has no relation to this one. You can [read the story behind it here](https://x.com/thdxr/status/1933561254481666466).

---

**Join our community** [Discord](https://discord.gg/ContexEngine) | [X.com](https://x.com/ContexEngine)
