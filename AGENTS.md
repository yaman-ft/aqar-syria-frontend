# Frontend guidance

Angular owns marketplace routes only. Laravel owns `/api`, `/sanctum`, `/admin`, Livewire and Filament assets. Keep Filament navigation as a normal browser navigation to the configured backend origin; never route it through Angular.

Use strict TypeScript, typed API contracts based on verified backend serialization, relative API URLs, Sanctum cookies and XSRF protection. Do not store tokens in browser storage or persist private API responses.

Public search uses the canonical listing routes and URL-backed filters documented in [search-and-filters.md](docs/search-and-filters.md). Preserve decimal strings, public-only media and approximate map coordinates. Use shared logical CSS and locale tokens from the [design system](docs/design-system.md). Test fixtures and screenshots belong outside the production asset tree.
