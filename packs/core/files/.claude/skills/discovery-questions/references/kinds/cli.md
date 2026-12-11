# Round 1: command-line tools and scripts

Swap category A (accounts, roles) for these, as **E. Tool & distribution**, unless the tool has users with accounts.

- **Who runs it?** only you · your team · developers anywhere · non-developers following steps
- **Where does it run?** macOS · macOS + Linux · every desktop system incl. Windows · servers and CI only
- **How do people get it?** run from the repository · a package registry (npm, PyPI, crates.io) · downloadable binaries · Homebrew, winget or similar
- **How is it configured?** flags only · a config file in the project · a config file in the user's home · environment variables
- **What does it print?** plain text for people · text + a JSON mode for scripts · a full-screen terminal UI · files only
- **Does it change or delete things?** never: read-only · writes new files only · changes files: needs a dry run · changes or deletes: needs dry run and undo
- **How big are the inputs?** small · thousands of files or rows · millions · streams that never end
- **Updates?** people update by hand · it checks for a new version · auto-update · not needed
- **Does it talk to outside services?** no · one API with a key · several · it works offline only

Process weight: light ★ for a tool used by its author or a small team; full ★ when it changes people's files at scale or handles money or personal data.
