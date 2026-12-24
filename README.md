# Aqar Syria marketplace

Phase 14 public marketplace. Browse `/`, `/listings`, `/listings/:slug` and `/map`. See [public marketplace](docs/public-marketplace.md), [design system](docs/design-system.md) and [project context](PROJECT_CONTEXT.md).

```sh
npm ci
npm start
```

Open `http://localhost:4200`. The development proxy targets Laravel at `http://localhost:8000`. For integration, use the reviewed backend revision or a compatible descendant and include `localhost:4200` in Sanctum's stateful domains. Run Filament directly at `http://localhost:8000/admin`.

The [map configuration](docs/map-integration.md) covers production tile attribution. The [screen inventory](docs/ui-ux-screen-inventory.md) records the local visual review.

```sh
npm run build
npm test -- --watch=false
npm run lint
npm run format:check
npm audit
```
