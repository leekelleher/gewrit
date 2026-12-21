# 105. Settings follow the other tabs

Status: accepted (21-12-2026)

## Context

A tab read the stored settings once, and each change wrote that tab's whole copy. So it dropped a change made in another tab.

## Decision

While the app is connected, `GwSettingsManager` listens for the `storage` event and takes over the stored values of the user.

## Consequences

A change, such as the colour scheme, shows in every tab at once, and no tab writes an old copy. Two changes made at the same moment can still cross: the last write wins.
