# Data model

## Item catalog (`src/data/*.json`)
An array of items:

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | Unique, stable, kebab-case |
| `category` | `"food"` \| `"furniture"` \| `"clothes"` | |
| `subcategory` | string | e.g. `hat`, `top`, `bed`, `snack` |
| `name` | string | Display name |
| `price` | number | Stitches, integer >= 0 |
| `sprite` | string | Sprite key or path under `src/assets` |
| `requiredLevel` | number, optional | Integer >= 1. Absent means no requirement |

Rules: ids are unique; every `sprite` must exist (placeholder allowed); 4 to 5 items per category for MUST scope. Validate the catalog in a unit test.

## Save format
Versioned JSON stored in localStorage under one key.

```json
{
  "version": 1,
  "stitches": 0,
  "exp": 0,
  "level": 1,
  "energy": 100,
  "ownedItems": ["item-id"],
  "placedItems": [{ "id": "item-id", "x": 0, "y": 0 }],
  "petColor": "green"
}
```

- `stitches`, `exp`, `energy` are non-negative integers. `level` is an integer >= 1 and derived from `exp` by a core function.
- `ownedItems` has no duplicates. Every placed item id must be in `ownedItems`.
- Changing the shape requires bumping `version` and adding a migration function in `src/core`.
- Loading must never throw: invalid or missing data falls back to a fresh default save.
- Tests: save then load round-trips (property test), and malformed input returns the default.
