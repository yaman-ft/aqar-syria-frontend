# Property editor

A physical property is the persistent record for location, area, type, attributes, amenities and availability. Saving it creates a property UUID. The next page manages uploaded images against that existing UUID and links to the separate commercial listing draft workflow.

The browser reads Syria by code `SY`, then retrieves governorates and descendants from the location catalog. Typed controls keep numeric option IDs, integers, booleans and exact decimal strings. The form distinguishes false and zero from missing values. Laravel validates the active catalog, option membership, limits and coordinate pairs. Changing type asks for confirmation if any attributes have values. On edit, attributes and amenities are included in PATCH only when changed or when a type change requires replacing the attribute collection.

The private address and private coordinates stay in the management resource. The Leaflet picker writes only private coordinates. Approximate visibility allows Laravel to return its eligible reference center. The editor sends neither a public address nor public coordinates. A change to sold or rented can trigger the existing server-side closure of applicable listings.

Media uses `images[]` multipart against the property resource. Local previews use temporary URLs. The UI reads the configured active gallery and file-size limits. The defaults are 15 active images and 5 MiB per image for JPEG, PNG and WebP. The client treats Laravel as authoritative and requires a gallery refresh before trying another upload after an ambiguous failure. Cover selection, complete ordering, alternate text and deletion use the existing management actions. The review snapshot is managed by Laravel.

Verification uses the separate multipart `documents[]` endpoint. The scoped GET first confirms personal ownership, then returns the applicant's latest receipt. Documents use Laravel's authorized attachment route. This identity is scoped to the property and its verification request, and the decision has no effect on listing review status.
