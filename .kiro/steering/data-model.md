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
  "version": 3,
  "stitches": 0,
  "exp": 0,
  "level": 1,
  "energy": 100,
  "ownedItems": ["item-id"],
  "placedItems": [{ "id": "item-id", "x": 0, "y": 0, "rot": 0 }],
  "petColor": "green",
  "wallStyle": "wall-sage",
  "floorStyle": "floor-oak",
  "wornItems": []
}
```

- `stitches`, `exp`, `energy` are non-negative integers. `level` is an integer >= 1 and derived from `exp` by a core function.
- `ownedItems` has no duplicates. Every placed item id must be in `ownedItems`, and each item is placed at most once.
- `placedItems`: `x`, `y` are the item's first tile; `rot` is 0 to 3 (facing SE, SW, NW, NE). Every placement must fit the room rules in `src/core/room.ts`.
- `wallStyle` and `floorStyle` are owned wall and floor items.
- `wornItems` are owned accessories (`src/data/accessories.json`, category `clothes`), at most one per slot (head, ears, face, body).
- Room-only data (sprite, footprint, table-top height in px, wall/floor style) lives in `src/data/roomItems.json`, keyed by item id. Room items use category `furniture` with sub-categories walls, floors, rugs, seating, tables, beds, storage, kitchen, bath, decor, addons (3 to 5 items each).
- Changing the shape requires bumping `version` and adding a migration function in `src/core`.
- Loading must never throw: invalid or missing data falls back to a fresh default save.
- Tests: save then load round-trips (property test), and malformed input returns the default.
