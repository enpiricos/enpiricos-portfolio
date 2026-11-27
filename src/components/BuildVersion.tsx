export function BuildVersion() {
  return (
    <span
      className="build-version"
      data-build-number={__APP_BUILD_NUMBER__}
      data-commit={__APP_COMMIT_SHORT__}
    >
      Build {__APP_BUILD_NUMBER__} · {__APP_COMMIT_SHORT__}
    </span>
  );
}
