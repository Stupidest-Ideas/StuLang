# StuLang 26.41.1

- Easier Windows installation: download **StuLang-26.41.1-windows-x64.zip**, extract it, and double-click **Install-StuLang.cmd**. No Node.js, administrator access, or manual PATH editing required.
- Open a new terminal and run `stu --version`; it should print **26.41.1**.
- The installer verifies the executable checksum and version before installing, supports reinstalling/upgrading, and warns about older STU commands that could report 1.0.0.
- Release builds now check the executable version and syntax-check an example before publishing the downloads.
- CLI, extension, and lockfile versions are checked together in regression tests.
- Unit tests run consistently on Windows and Unix without accidentally discovering Playwright tests.

For VS Code, download **stulang-26.41.1.vsix** and select **Extensions: Install from VSIX...** in the Command Palette.

The portable **stu.exe** download remains available. Windows executables are unsigned; Windows may display a publisher warning.
