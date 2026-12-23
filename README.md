# Aqar Syria marketplace

Phase 13 Angular foundation. See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the reviewed backend revision, routing, session behavior and security findings.

```sh
npm ci
npm start
```

Open `http://localhost:4200`. The development proxy targets Laravel at `http://localhost:8000`. For integration, use the reviewed backend revision or a compatible descendant and include `localhost:4200` in Sanctum's stateful domains. Run Filament directly at `http://localhost:8000/admin`.

```sh
npm run build
npm test -- --watch=false
npm run lint
npm run format:check
npm audit
```
