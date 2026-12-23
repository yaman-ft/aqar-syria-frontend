# Frontend guidance

Angular owns marketplace routes only. Laravel owns `/api`, `/sanctum`, `/admin`, Livewire and Filament assets. Keep Filament navigation as a normal browser navigation to the configured backend origin; never route it through Angular.

Use strict TypeScript, typed API contracts based on verified backend serialization, relative API URLs, Sanctum cookies and XSRF protection. Do not store tokens in browser storage or persist private API responses.
