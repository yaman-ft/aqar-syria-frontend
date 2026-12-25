# Public listing detail contract proposal

Reviewed Laravel `foundation-auth-updates` at `f3b7247b92b6acc80dbf00b74a15920f36e1ad78`. Relevant sources are `PublicListingController`, `PublicListingResource`, `PublicPropertyResource::locationFields`, `Listing::publiclyVisible`, `ManageListing`, `SnapshotListingImages`, `ManagePropertyController`, `ListingSearch`, `ManageVerification`, and the listings, properties, search, media and verification OpenAPI documents.

## Current response

`GET /api/v1/listings/{slug}` returns a `data` envelope and uses the same resource as the simple-paginated collection. It returns `id`, `property_id`, `title`, `slug`, `purpose`, `price` as a decimal string, `currency_id`, `is_negotiable`, `rental_period`, `published_at`, `expires_at`, `property_type_id`, `location_id`, `total_area` as a nullable decimal string, approved `media`, and conditional approximate coordinates. The map endpoint has a smaller marker response. Successful listing and media reads use `no-store`.

Listing text changes go through draft/rejected states and publication approval. Media membership and captions are snapshotted at submission, and public reads still require currently available managed files. Property type, area and location come from the current property. Search also reads current property attribute and amenity values. Search eligibility and attribute filterability do not establish that a value was approved for display in the listing. The legacy property resource is a separate contract and does not supply the reviewed detail fields.

## Proposed addition

Add a detail-specific projection to the existing `data` object. Keep summary and marker responses small. Each field remains optional during rollout.

| Key                     | Wire type and source                                                                                                                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `description`           | Nullable plain string from the exact approved listing revision                                                                                                                                                                     |
| `attributes`            | Array of approved, allowlisted values with a stable public code, localized label, optional unit and a discriminated type. Preserve decimal strings, boolean false and integer zero. Use localized option entries for select values |
| `amenities`             | Array of approved public codes and localized labels                                                                                                                                                                                |
| `bedrooms`, `bathrooms` | Nullable integers projected from explicitly mapped, reviewed public attributes. Confirm stable codes and property-type applicability before emitting                                                                               |
| `advertiser`            | Nullable object with `kind` and an explicitly consented and reviewed public `display_name`. Organization names must come from an approved public profile. A staff member's identity is private                                     |
| `verification`          | Optional object of explicit public claims, such as a supported organization verification claim, with documented semantics and real-time eligibility. Omit until disclosure authorization, review and revocation are defined        |

A missing value represents an absent public value. A value of zero, false, or an empty list has its ordinary typed meaning. A valid publication state is distinct from an identity, organization, ownership or property verification claim.

## Privacy and moderation

- Use allowlisted projections. Exclude raw property, user, organization, employee and verification records, private addresses and coordinates, contact fields, internal account and assignment identifiers, document metadata and files, review notes, and storage paths.
- Store a versioned public detail snapshot for review. Freeze the proposed facts and descriptive content at submission or bind the approval to their exact revision. Changing live property values after approval must either retain the prior approved projection or suppress affected public fields until re-review. Suppress facts, badges and names when public consent or eligibility is withdrawn. If search can infer unreviewed values through filtering, align filtering with the approved/public projection or explicitly define and test a separate disclosure policy.
- Keep the existing live `publiclyVisible` checks for publication state, expiry, account eligibility and property availability. Withhold orphaned records, and retain the currently trusted coarse location and public media boundaries. Honor current visibility opt-outs without waiting for a new approval. Apply the same visibility rules to media, map, detail, related queries and the sitemap.

## Backend acceptance and Angular integration

Update OpenAPI with summary and detail schemas, allowed absence/null cases, discriminated value types, precision rules and verification semantics. Test list/detail/map/media for draft, rejected, expired by time, suspended, deleted and ineligible records. Test approved-to-edited property and listing transitions, concurrent edits at submission/approval, renewal, consent revocation, verification expiry, location opt-out, unavailable media, decimal and boolean fidelity, and explicit absence of private fields. Check query counts for the public projection.

After Laravel advertises the new fields, Angular can add a typed detail response, render plain text and localized typed facts, and omit unavailable sections. Keep cards and markers on the summary contracts. Add privacy-oriented rendering tests and use only approved fields in description metadata. Backend implementation and tests are a prerequisite for these sections.
