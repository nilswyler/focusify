# Security

Use the latest release. Verify the installer checksum before installing. Builds are ad-hoc signed. An independent copy of the checksum can help detect corruption, but a checksum served beside a download cannot authenticate the publisher.

## Maintainer checks

Run the following from a clean checkout with Node 24 and a Python 3.13 environment containing pip-audit and Bandit.

```sh
npm ci
npm audit --include=dev
npm audit signatures
pip-audit -r tools/listening/requirements.txt
bandit -r -ll scripts tools/listening
npm run check
```

CI checks dependencies on pushes, pull requests and weekly. Review Electron release notes separately for embedded Chromium and Node changes. The optional production tools invoke Node, FFmpeg and ffprobe from the developer’s PATH. Use trusted, updated executables and a private workspace.

## Release review

- Check the [Electron security checklist](https://www.electronjs.org/docs/latest/tutorial/security) when changing the preload, window roles, protocol handlers or IPC.
- Packaging checks the [Electron fuses](https://www.electronjs.org/docs/latest/tutorial/fuses) and verifies the signature. Run the packaged startup check in [Development](docs/Development.md).
- Keep the album URL, sizes and hashes under review. Test recovery in a temporary profile. For new listening samples, verify provenance and content before updating the SHA-256 manifest.
- Do not include session files, personal paths, credentials or private recordings in issue reports.
