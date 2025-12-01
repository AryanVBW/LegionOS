{ lib, stdenv, stdenvNoCC, bun, fzf, ripgrep, makeBinaryWrapper }:
args:
let
  scripts = args.scripts;
  mkModules =
    attrs:
    args.mkNodeModules (
      attrs
      // {
        canonicalizeScript = scripts + "/canonicalize-node-modules.ts";
        normalizeBinsScript = scripts + "/normalize-bun-binaries.ts";
      }
    );
in
stdenvNoCC.mkDerivation (finalAttrs: {
  pname = "ContexEngine";
  version = args.version;

  src = args.src;

  node_modules = mkModules {
    version = finalAttrs.version;
    src = finalAttrs.src;
  };

  nativeBuildInputs = [
    bun
    makeBinaryWrapper
  ];

  configurePhase = ''
    runHook preConfigure
    cp -R ${finalAttrs.node_modules}/. .
    runHook postConfigure
  '';

  env.MODELS_DEV_API_JSON = args.modelsDev;
  env.ContexEngine_VERSION = args.version;
  env.ContexEngine_CHANNEL = "stable";

  buildPhase = ''
    runHook preBuild

    cp ${scripts + "/bun-build.ts"} bun-build.ts

    substituteInPlace bun-build.ts \
      --replace '@VERSION@' "${finalAttrs.version}"

    export BUN_COMPILE_TARGET=${args.target}
    bun --bun bun-build.ts

    runHook postBuild
  '';

  dontStrip = true;

  installPhase = ''
    runHook preInstall

    cd packages/ContexEngine
    if [ ! -f ContexEngine ]; then
      echo "ERROR: ContexEngine binary not found in $(pwd)"
      ls -la
      exit 1
    fi
    if [ ! -f ContexEngine-worker.js ]; then
      echo "ERROR: ContexEngine worker bundle not found in $(pwd)"
      ls -la
      exit 1
    fi

    install -Dm755 ContexEngine $out/bin/ContexEngine
    install -Dm644 ContexEngine-worker.js $out/bin/ContexEngine-worker.js
    if [ -f ContexEngine-assets.manifest ]; then
      while IFS= read -r asset; do
        [ -z "$asset" ] && continue
        if [ ! -f "$asset" ]; then
          echo "ERROR: referenced asset \"$asset\" missing"
          exit 1
        fi
        install -Dm644 "$asset" "$out/bin/$(basename "$asset")"
      done < ContexEngine-assets.manifest
    fi
    runHook postInstall
  '';

  postFixup = ''
    wrapProgram "$out/bin/ContexEngine" --prefix PATH : ${lib.makeBinPath [ fzf ripgrep ]}
  '';

  meta = {
    description = "AI coding agent built for the terminal";
    longDescription = ''
      ContexEngine is a terminal-based agent that can build anything.
      It combines a TypeScript/JavaScript core with a Go-based TUI
      to provide an interactive AI coding experience.
    '';
    homepage = "https://github.com/sst/ContexEngine";
    license = lib.licenses.mit;
    platforms = [
      "aarch64-linux"
      "x86_64-linux"
      "aarch64-darwin"
      "x86_64-darwin"
    ];
    mainProgram = "ContexEngine";
  };
})
