# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- An error of Gladys right after the connection (restart, too many requests) no longer stops the integration.

## [1.1.0] - 2026-12-06

### Added

- HomGar / RainPoint cloud integration: valves (one device per port, on/off with the configured duration, last watering volume, battery) and soil, weather and rain probes found from the account.
- Scene triggers `watering_started`, `watering_stopped` and `low_battery`; scene actions `start_watering`, `stop_watering` and `refresh_devices`; the `irrigation_status` dashboard widget.
- Configuration action to test the connection; documentation and manifest texts in English, French, German and Spanish; a cover image.

### Changed

- The SDK is at its latest version (`@gladysassistant/integration-sdk` 0.16.1).

### Removed

- The template demo devices (weather, switch, light, plug, motion sensor, camera), the Open-Meteo example and their tests.

[Unreleased]: https://github.com/gboulvin/gladys-homgar-rainpoint/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-homgar-rainpoint/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-homgar-rainpoint/releases/tag/v1.1.0
