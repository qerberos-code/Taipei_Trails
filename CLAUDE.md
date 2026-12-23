# CLAUDE.md

Instructions for Claude when working in this repository.

## Build policy (iOS and Android builds)

Set by Angus on Dec 23, 2026. Expo has been on the **Free plan** since Dec 21, 2026 (EAS Starter cancelled).

1. **Build on Angus's own Mac first:** `eas build --local --platform ios --profile production`, or archive in Xcode. Local builds are free and don't count toward any limit.
2. **Then Xcode Cloud:** 25 compute hours a month are included with the Apple Developer Program.
3. **Expo cloud builds (`eas build` without `--local`) only from the free monthly allowance:** 15 iOS + 15 Android builds a month, reset on the 1st of every calendar month. Every build counts, including failed and simulator builds, so don't start a cloud build just to test something; test locally first.
4. **Never upgrade the Expo plan, buy build credit or turn on paid add-ons without Angus's OK.**

Before starting an Expo cloud build, check how many free builds are left this month (the daily Chief of Staff briefing reports it, or count builds since the 1st with `eas build:list`). If 3 or fewer iOS builds are left, ask Angus first.
