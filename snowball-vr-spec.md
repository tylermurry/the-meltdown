# VR Snowball Fort — MVP Specification

## Vision
A playful, room-scale VR snowball fight in a snowy, hand-drawn comic-book world. Players physically scoop snow, assemble forts, throw snowballs, and dodge incoming snowballs with their real bodies. The visual direction evokes the sparse black-outline, doodled energy of illustrated middle-grade journals, translated into original 3D designs rather than reproducing copyrighted characters or artwork.

## Platform and stack
- Primary device: Meta Quest 3, browser-based immersive WebXR.
- Three.js for rendering; Meta Immersive Web SDK (IWSDK) for XR interactions and locomotion/input integration.
- Use current compatible library versions; verify APIs and Quest browser support before implementation.
- Optimize for standalone headset performance; no native app or backend required for MVP.

## MVP scope

### 1. Art-style validation spike — first milestone
Build a tiny immersive VR scene **before gameplay**:
- One original doodle-style child character (not Greg/Rowley), one hand-packed snow fort, snowy ground, and simple winter props.
- 3D geometry with stylized proportions, restrained white/gray/black palette, selective accent colors, strong readable outlines, minimal toon shading, and illustrated snow textures/impact marks.
- Test characters and fort from front, side, behind, close-up, and normal play distance; test outline stability in stereo and while moving the head.
- Compare feasible Quest-friendly outline techniques (inverted hull, geometry-based lines, selective postprocessing), prioritizing stable stereo, performance, and visual clarity.
- Deliver a headset-launchable scene, captured Quest screenshots/video, frame-time observations, and short notes on visual risks/tradeoffs.
- **Gate:** Do not proceed to full gameplay until the art direction is reviewed and approved.

### 2. Gather and build a fort
- Reach toward the snowy ground with a tracked controller and grab snow.
- Grab produces a clearly visible, hand-held, cubic snow block.
- Show a ghost placement preview and snap to a simple 3D grid near the fort; provide a brief controller haptic pulse when entering/changing a valid snap cell.
- On placement, convert the block visually to a rounded, irregular, hand-packed snow clump; blend seams enough that the finished fort does not look like a Minecraft wall.
- Blocks persist during a round and provide physical cover against snowballs.
- Prevent invalid placement, floating unsupported blocks, and collisions with the player.
- Keep interaction simple: no resource inventory, recipes, crafting menus, or structural simulation.

### 3. Snowball combat
- Grab snow and form an ordinary throwable snowball, with a clear distinction between build-block and snowball actions (prototype simple controller gesture or input selection and test ergonomics).
- Throw using tracked hand/controller velocity; use predictable, forgiving projectile physics and clear impact feedback.
- One AI opponent or scripted thrower is sufficient; no networking needed.
- Incoming projectiles must be readable and slow enough to physically duck or lean away, yet fast enough to feel exciting.
- Real headset position determines whether a projectile hits the player's head/body hit volume; moving the head/body out of its path avoids damage. Avoid an automatic button-dodge mechanic.
- Fort blocks stop incoming snowballs and visibly react on impact.
- No forced physical movement outside the player's safe play area; allow a comfortable standing or seated calibration option if practical.

### 4. Hearts, sessions, and difficulty
- Each round starts with **10 hearts**; each hit removes **half a heart** (20 hits to exhaust).
- Show a clear, compact in-world heart HUD, avoiding obstruction of incoming snowballs.
- A match has **three rounds/sessions**. Reset hearts at the start of each round; show round progress and a simple result at the end.
- Three difficulty settings named **Soft**, **Medium**, and **Difficult**.
- Tune opponent throw speed, cadence, and aim by difficulty. All settings must retain a fair, physically dodgeable window.
- Exact win condition and session length are provisional: default to timed rounds, with surviving or having more remaining hearts than the opponent as the basic outcome; validate with playtesting before finalizing.

## Explicitly post-MVP
- Minecraft-like crafting system, recipe discovery/book, inventory, tools, harvesting trees/carrots, snowman crafting and free placement.
- Ice balls, slushy/special snowballs.
- Character switching or inhabiting named story characters.
- Multiplayer, large arenas, advanced enemy AI, progression, cosmetics, extensive sound/music and narrative content.
- Licensed Diary of a Wimpy Kid characters or direct recreation of protected artwork (would require rights).

## Implementation milestones
1. **Spike:** scaffold Three.js + IWSDK WebXR scene; validate art and performance on Quest 3.
2. **Interaction proof:** scoop, hold, grid-preview, haptics, place and transform a block.
3. **Combat proof:** throw snowballs, cover collision, opponent throws, physical dodging and hit detection.
4. **Game loop:** hearts, three rounds, difficulty selection, restart/results.
5. **Polish/validation:** readability, controller comfort, frame pacing, visual cohesion and headset playtest.

## Acceptance tests
- Quest 3 browser enters immersive VR with tracked hands/controllers.
- Art spike looks convincingly hand-drawn from multiple viewpoints in stereo without distracting outline artifacts.
- Snow pickup requires reaching to the ground; player can place at least a small fort with grid snapping and perceptible haptics.
- Placed snow looks organic, not visibly cubic.
- A fort intercepts an incoming projectile.
- A player can avoid an incoming shot by physically ducking or leaning; a hit removes exactly 0.5 heart.
- HUD starts at 10 hearts and never drops below zero.
- Match advances through three rounds.
- Soft, Medium and Difficult produce noticeably different but fair attacks.
- No persistent motion sickness triggers or sustained severe frame-rate drops in target headset playtests.

## Engineering notes and decisions to validate
- Confirm the current IWSDK interaction, haptics, and controller-velocity APIs against its official examples.
- Define a simple input map that distinguishes block creation from throwing without complex menus.
- Choose whether opponents have health and how a round ends; timed survival is the default placeholder.
- Choose whether snow is unlimited and whether existing forts reset between rounds; default unlimited snow and reset forts each round.
- Aim for stable headset refresh rate and profile actual Quest hardware, not just desktop.
- Use original character designs and a legally distinct illustrated aesthetic.

## Deliverables
- Source repository with runnable local development scripts and Quest browser deployment instructions.
- `SPEC.md` (this document), brief `README.md`, art-spike screenshots/video, and a short validation report.
- Minimal maintainable code, no speculative systems or premature post-MVP features.
