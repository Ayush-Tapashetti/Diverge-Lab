# Contributing

Bug reports and small improvements are welcome. For anything larger, open an issue first.

## Set up

Needs Node 22.22 or newer.

```bash
cd frontend
npm install
```

## Before a pull request

```bash
cd frontend
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

- Behaviour changes need a test. A new stability claim needs a test that compares it with a simulation.
- Keep the maths in `frontend/src/domain` free of React and the DOM.
- Update `CHANGELOG.md` under "Unreleased".
- Use short commit messages such as `fix: handle an empty loss curve`.

Contributions are released under the [MIT licence](LICENSE).
