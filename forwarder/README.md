# create-specpilot is now create-loxper

Specpilot was renamed to **Loxper**. This package only runs `create-loxper` with the arguments you gave it.

```sh
npx create-loxper@latest
```

**A project made with Specpilot** keeps working. To bring it over to Loxper, run this in the project (commit first):

```sh
npx create-loxper@latest update
```

It moves `.specpilot/` to `.loxper/` and takes the newest workflow into the project, like any update. `--dry-run` shows what would change.

Older versions of `create-specpilot` stay published: a project that hasn't moved over yet still runs its own version for its setup steps.

[Loxper on npm](https://www.npmjs.com/package/create-loxper)
