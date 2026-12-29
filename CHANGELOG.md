# Changelog

All notable changes to install-optional are documented here.

## [1.4.10] - 2026-12-29

### Fixed

- Matching package libc suffixes on Linux no longer fails on Node 4 and 6; libc detection now delegates to a Node >= 8 worker on Node < 8.

## [1.4.9] - 2026-12-29

### Fixed

- Importing the ES module build from node -e, node -p or a script piped to Node no longer resolves files and dependencies from the current directory (or crashes); it now behaves as it does from a script file.
