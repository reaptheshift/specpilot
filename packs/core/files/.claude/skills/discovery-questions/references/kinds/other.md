# Round 1: desktop apps, libraries, automations, hardware

Use the section for the kind; add it as category **E**, and keep the general categories that fit.

## Desktop app

- **Systems?** macOS · Windows · macOS + Windows · every desktop incl. Linux
- **Distribution?** direct download · the Mac App Store or Microsoft Store · company deployment · open source releases
- **Signing and notarization?** needed (outside users) · internal only · not sure
- **Offline?** fully offline · online needed for some features · online only
- **Updates?** auto-update · the store's updates · by hand
- **Local files?** none · opens and saves the user's files · watches folders · its own local database

## Library

- **Who uses it?** your own projects · your team · the open-source community · paying customers
- **Published where?** the package registry for its language · a private registry · copied in by hand
- **Compatibility?** newest language version only · the last 2 major versions · as wide as possible · several languages or runtimes
- **Breaking changes?** whenever needed (0.x) · semantic versioning · long-term support versions · never
- **Docs?** README only · reference generated from the code · reference + guides + examples · a docs site

## Automation (scheduled jobs, bots, integrations)

- **What starts it?** a schedule · an event or webhook · a person on demand · a message in chat
- **What may it change on its own?** nothing: reports only · drafts for a person to approve · changes within limits · anything it's allowed to
- **When it fails?** retry quietly · alert someone · stop everything and alert · fall back to a manual step
- **Where does it run?** a serverless platform · a small server · the client's servers · a laptop that's always on

## Hardware (cameras, sensors, devices)

- **What device?** a laptop or desktop with a camera · a small computer (Raspberry Pi) · a phone · a dedicated device
- **What does it read?** camera video · audio · sensor values · another device over USB or Bluetooth
- **Where is the result seen?** on the device · a web page · notifications · a log someone checks later
- **Privacy?** nothing personal · people may appear: blur or don't store · must stay on the device · consent needed
- **How do we test it without the device?** recorded samples (video, audio, sensor logs) · a simulator · only on the real device · not sure

Interface proof (`proof-ladder` skill): recorded inputs as fixtures prove the logic; the live device is the owner's check.
