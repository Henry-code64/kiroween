COZY INTERIORS — pixel art furniture and decor

32 object types for bedrooms, living rooms, kitchens, studies and bathrooms.
3 coordinated palettes: Sage, Rose, Blue (wood, textiles and pottery).
2 proportion variants per object; some also vary their decoration.
4 world rotations: SE, SW, NW, NE.
768 sprite combinations. Rotations of symmetric parts can look alike.

3072 individual transparent PNGs:
  768 sprites + 768 separate shadows at each of two sizes.
  props/small/<kind>/<kind>_<variant>_<palette>_<facing>.png
  props/large/<kind>/<kind>_<variant>_<palette>_<facing>.png
  ..._shadow.png uses the exact same canvas and pivot as its object.

SCALE AND PLACEMENT
  Small: 14 metres = 96 pixels. Large: 14 metres = 192 pixels.
  Camera: 45 degree azimuth, 30 degree elevation.
  Matches the physical scale of the HOUSES / VILLAGE / FARM series.
  Individual sprites are cropped canvases, not fixed 96x96 or 192x192 images.
  manifest.json gives each sprite's ground-centre pivot in both sizes.
  Place the image's top left at (world_screen_x - pivot.x, world_screen_y - pivot.y).
  Use the same position for its shadow, drawn beneath the sprite.
  World rotations turn geometry; lighting stays fixed. They are not mirrored images.
  Colours are nearest-neighbour pixel art: disable texture filtering and mipmaps.

ATLASES
  atlases/<size>/<palette>_<variant>_<facing>.png and matching shadow sheet.
  48 sprite sheets + 48 shadow sheets. Each contains all 32 object types.
  atlases.json gives image rectangles and pivots relative to those rectangles.
  Rectangles include transparent padding; source sprites are not rotated or trimmed.

EXAMPLES
  examples/rooms.png shows bedroom, kitchen and living-room arrangements.
  Room floors, walls and window are presentation scenery, not included tile assets.

See LICENSE.txt for usage terms.
