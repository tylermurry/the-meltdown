# Audio polish

- The [scoring clip](review/Scoring.mp4) shows a body hit, face hit and dodge. `node fight-check.mjs` checks the chime played for each award and verifies that a rival hit does not trigger a payout.

- Run `node audio-check.mjs` to check the decoded loop length, single soundtrack across mode changes, saved levels and mute, positional effects, incoming ball movement, headset translation and rotation, and right-stick mute in emulated Quest 3.
- A Chrome recording of a desktop match captured the music, throw, impact and incoming rush. The sample peaked at −2.3 dBFS.
- On a physical headset, compare both speakers and headphones. Turn away from the thrower, dodge left and right, and check that the rush passes on the correct side. Check that a block stops the rush, that music recovers after the impact, and that mute persists after leaving VR.

# Matches • Milestone 4

[Match setup](review/Match.png) · [Desktop scoreboard](review/Hit.png) · [Emulated VR scoreboard](review/Emulated-throw.png) · [Desktop results](review/Results.png) · [Emulated VR results](review/VR-results.png)

- Logic tests cover a 99–99 finish, a winning hit that takes the score to 104, late impacts, replay and difficulty tuning.
- Browser tests exercise both sides reaching 100 using the normal scoring rules. The desktop player wins with face hits. The emulated Quest player stays stationary on Hard until the rivals win. Both tests replay at 0–0.
- The desktop restart test restores a damaged five-block stack. A physical Quest 3 was unavailable. Verify stereo readability, controller comfort and frame pacing on hardware.

# Snowball combat • Milestone 3

[Gameplay clip](review/Snow-fight.mp4) · [Scoop](review/Scoop.png) · [Impact](review/Splat.png) · [Melting snow](review/Melt.png) · [Emulated VR hit](review/Emulated-splat.png)

[Desktop aiming](review/Aim.png) · [Incoming shot](review/Incoming.png) · [Hit](review/Hit.png) · [Cover](review/Cover.png) · [Emulated controller throw](review/Emulated-throw.png)

- The production build and logic tests passed. Swept collision checks cover player movement, both walls, projectile paths, tracked throws and removal of supports.
- In Chrome, a mouse throw hit a target, an incoming shot hit the stationary player and crouching after the next launch produced a dodge. A second dodge used lateral keyboard movement. A ten-block wall built before the match intercepted outgoing and incoming shots and had eight blocks left. The [rival wall](review/Breach.png) also lost a block on impact.
- The [VR pickup test](review/VR-pickup.png) checked that holding a trigger before reaching the pile could not grab or launch a ball. Both hands grabbed from the same central pile, and a hit disarmed the player before release. The pile stayed in the fort while the player strafed.
- IWER packed a block before the match and verified that the same grip motion added no blocks during play. It registered an overhand throw with the right controller and a moving left-hand throw, and avoided a shot by moving the headset laterally. The next hit triggered the snow splat and a left-thumbstick strafe avoided a later shot. These are emulated tests.
- On a physical Quest 3, check both hands, seated and standing pile reach, wrist velocity, haptics and frame pacing. Verify that the wind-up and flight give enough time to lean or duck comfortably at different heights. A physical headset was unavailable for this pass.
- One, two or five opponents attack depending on difficulty. The new combat baseline is 6.2 metres. Their head, body and lower-body hit volumes follow their poses. Milestone 4 restores each fort at the start of a match. Collision uses simplified body and block volumes.

# Fort building • Milestone 2

[Drag preview](review/Preview.png) · [Packed wall](review/Build.png) · [Emulated controller grip](review/Emulated-build.png)

- [Desktop removal](review/Remove.png) and [emulated VR removal](review/Emulated-remove.png) highlight a single target. Tests cover the desktop toggle, right-click, VR aim cancellation and release, settling and rebuilding.
- Both forts now mask the outline against the entire wall using the stencil buffer. Check the exterior ink and softly shaded interior on physical hardware.
- Desktop automation built a 13-block wall with side returns, rejected direct clicks, drags starting on slots and off-grid releases, verified edge drops and stacking, preserved blocks across scene changes and reset the grid.
- IWER exercised both grip buttons and poses. High pickups were rejected. A raised hand after pickup placed the bottom course. A low hand on an occupied column snapped to the next supported course. The test also checked haptics and removal.
- Logic tests checked the pickup area, occupied and unsupported cells, player overlap, capacity, reset and nearest cover intersection. Collision uses boxes approximating the rounded snow. There are no live projectiles in this milestone.
- Production build and art review regression passed. Vite still flags large bundles and Chrome reports a resize warning during emulated XR exit.
- Physical Quest 3 checks remain open. Verify floor alignment, comfortable reach to both returns, visible cubes and previews in stereo, vibration strength, and frame pacing after filling the grid. In particular, check that reaching low does not require touching the floor. IWER validates requests but cannot establish tactile feedback or comfort.

# Art review • Milestone 1

**Art approved. Physical Quest 3 validation pending.**

[Desktop orbit](review/Desktop-orbit.mp4) · [Front](review/Front.png) · [Side](review/Side.png) · [Back](review/Back.png) · [Close-up](review/Close-up.png) · [Play distance](review/Play.png) · [Emulated XR](review/Emulated-XR.png)

## Findings

- All three figures wear cuffed mittens and use paper white, neutral gray shading and ink outlines. The flag and shovel retain their red accents. Rounded overlapping snow masses soften joints, though some repeated courses still look regular. Check the thin marks on the fort and hat at distance.
- **Ink outline** is the proposed default. Expanded back faces give the characters and thrown-snow marks a clear silhouette. The hull adds a second set of triangles for outlined parts. Width varies with distance and tight intersections can hide ink.
- **Line details** uses only modeled strokes for accents. It preserves facial and fabric marks, but the fort loses contrast against the snow in the [emulated side view](review/Emulated-side-lines.png). **No outline** removes those accents too, leaving the base geometry and facial features.
- Selective screen-space edge detection remains an untested alternative. An extra depth or normal pass and per-eye sampling would need profiling. The prototype uses geometry for both eyes. The forest is a cylindrical illustration, so nearby props have stronger motion parallax than distant trees.
- The production build passed with large bundle warnings. Chrome with IWER reported a resize warning while presenting, then exited successfully. One short emulated run recorded 103 callback intervals with a 16.6 ms median and 17.6 ms p95. This measures host scheduling only. The orbit video was assembled from desktop frames and does not measure playback performance.

## Hardware review still required

No physical Quest was available. Capture headset screenshots and video at all five stations. Slowly turn and lean while checking both eyes for flicker, doubled edges, visible gaps and distracting changes in stroke weight. Inspect the fort seams, pom-pom, flag and controller visibility. Record headset refresh rate, session duration and callback statistics for each mode after a warm-up. Check dropped frames and GPU time with headset profiling tools before drawing performance conclusions.


