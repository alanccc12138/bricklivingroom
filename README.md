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
- Floor, wall and lower-brick support relationships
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
- Place an element with X, Z and quarter-turn rotation
- Select an element and nudge, rotate, duplicate or remove it
- Switch between isometric, top and front views
- Inspect the current validation status
- Undo changes
- Download the canonical scene JSON

The browser canvas uses a Three.js renderer so the room reads as a LEGO-style model rather than a flat diagram. Bricks have rounded edges, plastic highlights, visible studs, soft shadows and orbit controls. Select an element directly in the 3D view, drag to orbit, and use the wheel to zoom. The isometric, top and front buttons change the WebGL camera. MCP captures this same WebGL canvas as PNG, so an Agent and a person review identical geometry, lighting and occlusion.

## Original part library

The built-in parts are authored in `src/catalog.ts` under the `bricklivingroom-original` library. Dimensions are expressed in studs and every 3D shape is generated procedurally by the renderer. The library includes bricks, rounded furniture bricks, plates, tiles, window frames and sills, door panels and frames, table legs, panels, cylinders, wedges, slopes, arches, cones, leaves and lamp shades. It does not depend on downloaded LEGO or LDraw meshes, brand artwork, or third-party geometry files. The catalog and source code are covered by this repository's MIT license.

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

Templates include room dimensions, palette, furniture placement, architecture, sets and decorations. They are starting layouts rather than immutable output. A user or Agent can move, remove, recolour and add details after applying one.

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
| `list_elements` | Read reusable element templates and current elements |
| `list_room_templates` | Read complete room presets |
| `apply_room_template` | Apply a coherent starting layout |
| `list_parts` | Search primitive parts for detail work |
| `place_element` | Add one complete element |
| `place_element_set` | Add a seating group or decoration group as one change |
| `move_element` | Move or rotate an element |
| `nudge_element` | Make a small composition adjustment |
| `duplicate_element` | Repeat a chair, lamp or decoration |
| `repair_element` | Search nearby positions after a hard collision |
| `inspect_element` | Read one element's bounds and bricks |
| `remove_element` | Remove an element and its bricks |
| `move_brick` | Make a deliberate brick-level edit |
| `paint_bricks` | Recolour selected bricks |
| `inspect_collisions` | Run boundary, overlap, support and reference checks |
| `render_room` | Return a PNG captured from the editor's WebGL renderer for visual review |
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

Warnings remain visible and do not block editing.

- A brick has no floor, wall or lower-brick support
- A wall-mounted brick is not close to a declared room wall

Rugs can overlap furniture footprints because they sit under the room composition. Mounted decorations can overlap their host element when the decoration is a surface or wall object. Other overlaps stay hard errors. The report includes support edges so a host application can explain why an element is stable or floating.

## Development

```bash
npm run check
npm test
npm run demo
```

The demo creates a complex room with seating, architecture, books, plants and Christmas decorations under `out/`.

## Photo-set reconstruction fixtures

Generate three deterministic review cases with one, three and five reference views.

```bash
npm run photo-fixtures
```

The command writes `out/photo-sets/` with the three broad style cases and a fixture-only `living-room-reference` case. Each case contains the reference PNGs, MCP reconstruction PNGs, both scene documents, a manifest and a report. The fixture agent talks to the MCP server through an in-memory transport and follows the same tool sequence a host Agent uses. The reference case keeps two sofas, an oval coffee table, a wall shelf and a floor book visible so renderer changes can be reviewed against the attached sparse-room composition. It is a renderer test fixture and is not exposed as a user room template.

The report includes a deterministic structural score based on element coverage, collision status and brick detail. These fixtures are a repeatable engineering gate for an 80-point target. Visual review remains the final acceptance step because the score does not replace a human comparison with real photographs.

The test suite covers scene editing, collision rejection, intentional decorative overlap, room templates, PNG output, browser editor output, MCP rendering and the bounded Agent loop.

## Schema

The canonical public vocabulary uses `element`, `elementIds` and `elementCount`. The core schema is intentionally independent of Little Brick World. A later integration can translate this scene to an application-specific format after the room has passed the engine's validation and rendering checks.

## Assets and licensing

The source code is MIT licensed. The small built-in palette contains simple part definitions for the demo and tests. If the repository later ships LDraw or other external geometry, those assets and their licenses must remain separate from the MIT code license.

No API keys are stored in this repository.
