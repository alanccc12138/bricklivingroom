# bricklivingroom

`bricklivingroom` is an open source, agent-first engine for building detailed brick living rooms. It is designed as a clean replacement for the old Little Brick World scene implementation.

The repository has two user paths.

- Manual building in a local browser editor
- Photo-guided building through a Gemini Agent that calls MCP tools

Both paths use the same core document, collision rules and renderer. A scene remains editable after either path completes.

## What the engine models

The hierarchy is intentionally explicit.

```text
brick
  ↓
element
  ↓
element set
  ↓
room template
```

Everything in a room is an `element`. This includes sofas, doors, windows, wall shelves, fireplaces, rugs, lamps, books, plants and seasonal decorations. An element is a named, editable group of bricks with a position, rotation, style and optional parent element.

The core owns the following decisions.

- Discrete stud coordinates and quarter-turn rotation
- Stable IDs for bricks, elements, sets and template instances
- Room boundaries and wall mounts
- Hard volume collisions
- Deterministic static support solving for floor, wall, ceiling, host surfaces and rigid element assemblies
- Intentional rug and mounted-decoration overlap
- WebGL PNG rendering shared by the editor and MCP
- Undoable scene changes

The model provider does not write scene JSON. It calls tools and receives the same validation and render information that a human editor sees.

## Local manual editor

Install dependencies and start the editor.

```bash
npm install
npm run editor
```

Open `http://localhost:4173`.

The editor and `render_room` use a local Chromium-based browser to capture the
same Three.js WebGL scene. Google Chrome is detected on macOS and Linux. Set
`BRICKLIVINGROOM_BROWSER` to an executable path when the browser is installed
elsewhere.

The editor supports the operations needed for a normal build.

- Start from a blank room or a complete room template
- Choose elements from the palette
- Place an element with X, Z, Y elevation and quarter-turn rotation
- Set room dimensions before composing
- Snap selected architecture and wall details to a named wall
- Select an element and nudge, rotate, duplicate or remove it
- Moving or duplicating a host element preserves its attached child hierarchy
- Switch between isometric, top and front views
- Save the current orbit as a reusable camera pose in the scene metadata
- Inspect the current validation status
- Undo changes
- Download the canonical scene JSON

The browser canvas uses a Three.js renderer so the room reads as a LEGO-style model rather than a flat diagram. Bricks have rounded edges, plastic highlights, visible studs, soft shadows and orbit controls. Select an element directly in the 3D view, drag to orbit, and use the wheel to zoom. The isometric, top and front buttons change the WebGL camera. MCP captures this same WebGL canvas as PNG, so an Agent and a person review identical geometry, lighting and occlusion.

## Original part library

The built-in parts are authored in `src/catalog.ts` under the `bricklivingroom-original` library. Dimensions are expressed in studs and every 3D shape is generated procedurally by the renderer. The library includes bricks, rounded furniture bricks, sectional and chaise cushions, recliner backs and footrests, round pouf cushions, nesting-table tops and legs, bar-cart shelves and wheels, built-in media-wall panels, fireplace-bench cushions, upright-piano bodies and keyboards, piano-stool seats, continuous upholstered back rolls, loose sofa pillows and front aprons, upholstery rolls and piping, turned furniture legs and spindles, carved rails and crests, cabinet glass and shelves, fireplace pilasters and mantels, photo and mirror panels, chandelier parts, cylinders, capsules, wedges, slopes, arches, cones, leaves and lamp shades. It does not depend on downloaded LEGO or LDraw meshes, brand artwork, or third-party geometry files. The catalog and source code are covered by this repository's MIT license.

MCP `list_parts` returns the library id, version, geometry mode and matching part definitions so an Agent can choose a part without guessing at external asset names.

Every accepted operation is passed through `SceneEngine`, so the browser editor does not have a second, weaker ruleset.

To open an existing scene, set `BRICKLIVINGROOM_SCENE`.

```bash
BRICKLIVINGROOM_SCENE=/absolute/path/room.scene.json npm run editor
```

## Room templates

The first templates are deliberately complete starting points.

- `modern-family`
- `victorian-reading-room`
- `christmas-gathering`
- `designer-lounge`
- `eclectic-salon`

Templates include room dimensions, palette, furniture placement, architecture, sets and decorations. They are starting layouts rather than immutable output. A user or Agent can move, remove, recolour and add details after applying one.

`designer-lounge` is the special-furniture reference layout. It includes an
L-shaped sectional, recliner, upright piano, console table, display cabinet and
layered coffee-zone styling so a photo-driven Agent has recognizable silhouettes
available before it starts fine placement.

`eclectic-salon` is the complex-photo layout. It adds a chaise lounge, round
pouf, nesting tables, bar cart, built-in media wall, fireplace bench, window
seat and piano stool. Every specialty piece is a normal editable element with
collision and support checks rather than a baked decoration.

## MCP and AgentFirst usage

Start the MCP server with stdio transport.

```bash
npm run mcp
```

To load an existing scene when starting the server.

```bash
BRICKLIVINGROOM_SCENE=/absolute/path/room.scene.json npm run mcp
```

The MCP surface is intentionally high level first.

| Tool | Use |
| --- | --- |
| `get_room` | Read the room summary, element hierarchy and validation |
| `configure_room` | Set room dimensions, wall visibility and palette |
| `list_elements` | Read reusable element templates and current elements |
| `list_room_templates` | Read complete room presets |
| `apply_room_template` | Apply a coherent starting layout |
| `list_parts` | Search primitive parts for detail work |
| `place_element` | Add one complete element |
| `place_element_set` | Add a seating group or decoration group as one change |
| `create_custom_element` | Compose a named editable element from procedural parts |
| `move_element` | Move or rotate an element |
| `nudge_element` | Make a small composition adjustment |
| `populate_surface` | Place a controlled editable group of props on a table, shelf or mantel |
| `snap_element_to_surface` | Move an existing element onto a real host surface and compute its elevation |
| `transform_set` | Move or rotate a seating or decoration set as one composition change |
| `snap_element_to_wall` | Anchor an element to a named wall |
| `duplicate_element` | Repeat a chair, lamp or decoration |
| `repair_element` | Search nearby positions after a hard collision |
| `inspect_element` | Read one element's bounds and bricks |
| `inspect_surfaces` | List exact horizontal support planes on a host element |
| `remove_element` | Remove an element and its bricks |
| `move_brick` | Make a deliberate brick-level edit |
| `paint_bricks` | Recolour selected bricks |
| `paint_element` | Recolour an entire element using a palette name or color value |
| `inspect_collisions` | Run boundary, overlap, support and reference checks |
| `inspect_support` | Explain each brick's static support path and list floating bricks |
| `inspect_spatial_quality` | Review soft composition warnings such as wall distance, walking clearance, entry corridors and free floor area |
| `set_camera_pose` | Save a reusable photo-review camera in scene metadata |
| `frame_elements` | Derive a camera target and distance from selected element bounds |
| `render_room` | Return a PNG captured from the editor's WebGL renderer for visual review, with optional orbit overrides for photo-angle review |
| `undo` | Revert the last accepted scene change |
| `save_scene` | Return canonical scene JSON |

The transport-neutral `AgentSession` in `src/agent.ts` provides the bounded loop used by a host application. The host supplies a Gemini or other model adapter and an MCP tool invoker. The core contains no API key and no provider SDK.

The default loop has four rounds and twelve tool calls per round. Each round is observable. A host can show the round render to the user, run a human review step, or stop early. The loop automatically requests a room summary and collision report after each round.

A good Agent request follows this order.

1. Read the room and available templates
2. Establish room scale and architecture
3. Place large furniture and seating
4. Add rugs, lighting and plants
5. Add table-top, wall and seasonal details
6. Render in isometric and top views
7. Fix every hard collision and visible floating object
8. Save the final scene

## Collision semantics

A hard error blocks a scene change.

- Two unrelated structural elements occupy the same volume
- A brick leaves the room boundary
- An element references a missing brick
- A brick references a missing element
- A set references a missing element
- An explicit support brick is missing
- A brick has no physical support path

Warnings remain visible and do not block editing.

- A wall-mounted brick is not close to a declared room wall
- A built-in wall element has been placed before it is snapped to a named wall

Built-in wall elements can be staged in the room before `snap_element_to_wall`
is called. Their temporary unsupported state is reported as a warning. A
custom wall brick with no geometric wall contact remains a hard error, as does
every floating floor, ceiling or free custom brick.

The core uses a static construction solver. It is not a time-stepped rigid-body
simulation. Every brick must touch the floor, a declared wall, the ceiling, a
parent surface, an explicit support brick, or a supported brick in the same
editable assembly. The `mount` field records intent and cannot make a brick
valid when its geometry is actually floating. This keeps editor and MCP changes
from creating unsupported pieces while keeping the deterministic brick model
simple enough for an Agent to reason about.

Rugs can overlap furniture footprints because they sit under the room composition. Mounted decorations can overlap their host element when the decoration is a surface or wall object. Other overlaps stay hard errors. The report includes support edges so a host application can explain why an element is stable or floating.

## Development

```bash
npm run check
npm test
npm run demo
```

The demo creates a complex room with seating, architecture, books, plants and Christmas decorations under `out/`.

## Photo-set reconstruction fixtures

Generate deterministic review cases with one, two, three, four and five reference views.

```bash
npm run photo-fixtures
```

The command writes `out/photo-sets/` with the built-in style cases, the specialty-furniture case and a fixture-only `living-room-reference` case. Each case contains the reference PNGs, MCP reconstruction PNGs, both scene documents, a manifest and a report. The fixture agent talks to the MCP server through an in-memory transport and follows the same tool sequence a host Agent uses. The reference case keeps two sofas, an oval coffee table, a wall shelf and a floor book visible so renderer changes can be reviewed against the attached sparse-room composition. It is a renderer test fixture and is not exposed as a user room template.

The report includes a deterministic structural score based on element coverage, collision status and brick detail. These fixtures are a repeatable engineering gate for an 80-point target. Visual review remains the final acceptance step because the score does not replace a human comparison with real photographs.

Surface details use the `y` elevation in `place_element` together with `parentElementId`. `populate_surface` places a named group of relative children on the actual overlapping host surface and preserves those parent links. An optional `supportBrickId` targets a specific shelf or mantel level. `snap_element_to_surface` can rehost an existing element and calculate its elevation. `transform_set` moves or rotates an existing furniture or decoration group in one undoable change. This lets a vase, tablecloth, tea service or throw sit on a host surface while remaining an independent editable element. `create_custom_element` accepts local procedural part offsets, colours, quarter-turn rotations and mount types, so an Agent can add a unique mantel plate or trim piece without leaving the canonical scene model.

Furniture and rug templates accept a small style palette. `pattern`, `accent` and `motif` render as deterministic procedural textile or rug textures in the WebGL renderer, so an editable scene can carry visual variation without shipping image assets.

Color inputs accept both hex/CSS values and built-in palette names such as
`cream`, `dark brown`, `tan`, `glass blue` and `charcoal`. The core normalizes
palette names when a scene is written, and the renderer applies the same
normalization to textile and wood texture accents.

The renderer also recognises `woodGrain` and `woodHighlight` style values for dark furniture assemblies. A saved camera pose is used by the editor and MCP renders when no one-off orbit override is supplied. This makes repeated photo-angle review stable while keeping the scene fully editable.

The test suite covers scene editing, collision rejection, intentional decorative overlap, room templates, PNG output, browser editor output, MCP rendering and the bounded Agent loop.

## Schema

The canonical public vocabulary uses `element`, `elementIds` and `elementCount`. The core schema is intentionally independent of Little Brick World. A later integration can translate this scene to an application-specific format after the room has passed the engine's validation and rendering checks.

## Assets and licensing

The source code is MIT licensed. The small built-in palette contains simple part definitions for the demo and tests. If the repository later ships LDraw or other external geometry, those assets and their licenses must remain separate from the MIT code license.

No API keys are stored in this repository.
