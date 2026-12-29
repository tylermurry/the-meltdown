# Desktop and VR Snowball Fort — MVP Specification

## Vision
A playful desktop and room-scale VR snowball fight in a snowy, hand-drawn comic-book world. Players scoop snow, assemble forts, throw snowballs and dodge incoming shots. Desktop uses mouse and keyboard. VR uses tracked motion. The visual direction evokes the sparse black-outline, doodled energy of illustrated middle-grade journals, translated into original 3D designs rather than reproducing copyrighted characters or artwork.

## Platform and stack
- Desktop browsers and Meta Quest 3 via immersive WebXR are equal gameplay targets. Each milestone must support both, with shared rules and equivalent actions. Desktop play must work without a headset or XR runtime.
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
- Start on open snow outside the grid. Drag with the mouse on desktop or reach down and squeeze a controller grip in VR.
- Grab produces a clearly visible, hand-held, cubic snow block.
- Show a ghost placement preview and snap to a simple 3D grid near the fort; provide a brief controller haptic pulse when entering/changing a valid snap cell.
- On placement, convert the block visually to a rounded, irregular, hand-packed snow clump; blend seams enough that the finished fort does not look like a Minecraft wall.
- Outline the outside of each fort. Keep soft shading and hand-drawn details inside the silhouette.
- Blocks persist and provide cover until removed. On desktop, right-click or use Remove and click. In VR, hold the trigger to aim and release over a highlighted block. Blocks above a removed one settle down one level.
- Snap to the next supported layer in the selected column. Show a blue preview only for a valid placement. Prevent unsupported blocks and collisions with the player.
- Keep interaction simple: no resource inventory, recipes, crafting menus, or structural simulation.

### 3. Snowball combat
- In VR combat, reach into a snowball pile with either controller. A fresh trigger press picks up the highlighted ball. Hold through the swing and release to throw along the moving palm’s path. A stationary release drops the ball. Side grips remain dedicated to fort building.
- Throw with mouse aiming and release on desktop or tracked controller velocity in VR; use predictable, forgiving projectile physics and clear impact feedback.
- The opposing line starts 6.2 metres away. Keep the player and their fort within the same reach on both platforms.
- Incoming projectiles must be readable and slow enough to physically duck or lean away, yet fast enough to feel exciting.
- On desktop, movement and crouch controls move the same hit volume. In VR, real headset position determines whether a projectile hits the player's head/body hit volume; moving the head/body out of its path avoids damage. Avoid an automatic button-dodge mechanic.
- A body hit earns 1 point. A face hit earns 5 points and makes the target drop any held snowball and pause for one second. A successful dodge earns 3 points. Show both scores on desktop and in VR.
- A snowball destroys the first fort block it hits on either side. Blocks above it settle down one level. Cover earns no points.
- No forced physical movement outside the player's safe play area; allow a comfortable standing or seated calibration option if practical.

### 4. First to 100 and difficulty
- One continuous match starts at 0–0. The first side to reach or exceed **100 points** wins immediately. Keep the full value of the winning action.
- Show both scores and progress toward 100 on desktop and in VR. Show the winner and final scores with an option to replay.
- Use one rival on **Easy**, two on **Medium**, and five on **Hard**.
- Tune opponent throw speed, cadence, and aim by difficulty. All settings must retain a fair, physically dodgeable window.

### 5. Audio polish
- Loop the stereo soundtrack across scene changes, with separate saved music and effects levels.
- Spatialize snow interactions and impacts. Track incoming projectiles through the air and follow the headset as the player turns or leans.
- Support mute with M on desktop and the right stick click in VR.

## Explicitly post-MVP
- Minecraft-like crafting system, recipe discovery/book, inventory, tools, harvesting trees/carrots, snowman crafting and free placement.
- Ice balls, slushy/special snowballs.
- Character switching or inhabiting named story characters.
- Multiplayer, large arenas, advanced enemy AI, progression, cosmetics and narrative content.
- Licensed Diary of a Wimpy Kid characters or direct recreation of protected artwork (would require rights).

## Implementation milestones
1. **Spike:** scaffold Three.js + IWSDK WebXR scene; validate art and performance on Quest 3.
2. **Interaction proof:** scoop, hold, grid-preview, haptics, place and transform a block.
3. **Combat proof:** throw snowballs, cover collision, opponent throws, physical dodging and hit detection.
4. **Game loop:** first to 100 points, difficulty selection, restart/results.
5. **Polish/validation:** spatial audio, readability, controller comfort, frame pacing, visual cohesion and headset playtest.

## Acceptance tests
- Play each milestone with mouse and keyboard alone and separately in immersive VR. Verify shared placement, removal, cover, combat and match rules as they become available.
- Quest 3 browser enters immersive VR with tracked hands/controllers.
- Art spike looks convincingly hand-drawn from multiple viewpoints in stereo without distracting outline artifacts.
- In VR, snow pickup requires reaching to the ground; player can place at least a small fort with grid snapping and perceptible haptics.
- Placed snow looks organic, not visibly cubic.
- A fort intercepts an incoming projectile.
- A player can evade by moving or crouching on desktop and physically ducking or leaning in VR.
- A body hit adds 1, a face hit adds 5 and a dodge adds 3. Blocks earn no points.
- Verify both exact and over-100 wins. Later impacts cannot change the result. Replay resets scores and forts.
- Easy, Medium and Hard produce noticeably different but fair attacks.
- No persistent motion sickness triggers or sustained severe frame-rate drops in target headset playtests.

## Engineering notes and decisions to validate
- Confirm the current IWSDK interaction, haptics, and controller-velocity APIs against its official examples.
- Define a simple input map that distinguishes block creation from throwing without complex menus.
- Snow is unlimited. Damage persists until the match ends. Restore both starting forts on replay.
- Aim for stable headset refresh rate and profile actual Quest hardware, not just desktop.
- Use original character designs and a legally distinct illustrated aesthetic.

## Deliverables
- Source repository with runnable local development scripts and Quest browser deployment instructions.
- `SPEC.md` (this document), brief `README.md`, art-spike screenshots/video, and a short validation report.
- Minimal maintainable code, no speculative systems or premature post-MVP features.
