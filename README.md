# The Meltdown

[Play on GitHub Pages](https://tylermurry.github.io/the-meltdown/) · [Start a match](https://tylermurry.github.io/the-meltdown/?fight)

Build a fort before the battle or jump straight into a first-to-100 snowball fight on desktop and Meta Quest 3. Once the battle starts, you can dodge and throw, but you cannot build, remove or repair blocks. The opposing line starts 6.2 metres away. Rivals take turns crouching, scooping snow and throwing at your position. They sidestep between throws. Both sides earn **1 point for a body hit**, **5 for a face hit** and **3 for a dodge**. Face hits also leave a melting splat, knock any held snowball loose and pause the target for one second. A snowball destroys the first block it strikes on either fort. Blocks above it settle down one level.

## Deployment

[GitHub Actions](https://github.com/tylermurry/the-meltdown/actions/workflows/pages.yml) runs the logic tests and builds the game on pull requests to `main` and pushes to `main`. Each successful push to `main`, including a merged pull request, publishes the checked `dist/` directory to GitHub Pages. Run `npm test` locally for the full browser and emulated VR suite.

## Run locally

Use Node 24 and run `npm ci`, then `npm run dev`. Open the printed URL. Select **Snowball fight** or append `?fight` to open the match screen directly. Select **Build fort** or append `?build` for the fort editor.

## Sound

Audio starts on the first click or keypress. Use the speaker button to adjust music and effects separately. Press **M** or click the **right thumbstick** in VR to mute or restore both. The browser remembers these settings. Headphones make it easier to tell which side a snowball passes on.

The game plays a 39.2-second stereo [Cheese Touch loop](public/audio/cheese-touch-loop.mp3). The music dips briefly for incoming throws and impacts. Snow effects use world positions and follow the rendered camera or the midpoint between the headset eyes.

[Watch the scoring effects](review/Scoring.mp4). Your points pop up in a gold burst as the scoreboard flashes. Body hits get a single ding, dodges get a quick sliding whistle and bullseyes get a rising jackpot chime with a sparkling tail. Packing a block and choosing a difficulty play a softer tick. All use the Effects volume.

## Match rules

Choose Easy, Medium or Hard. Select **Ready to fight** to start immediately, or **Build fort** to prepare cover first. In the editor, **Ready to fight** starts the match with your layout and chosen difficulty. The first side to reach **100 points** wins. The winning action earns its full value, so a face hit at 99 ends the match at 104.

The scoreboard shows both scores and progress toward 100. Fort damage lasts for the match. Restarting or replaying restores both starting forts and clears both scores.

| Difficulty | Rivals | Time between throws | Flight time | Aim locks before release |
| --- | ---: | ---: | ---: | ---: |
| Easy | 1 | 4.6 s | 0.71 s | 0.52 s |
| Medium | 2 | 3.5 s | 0.56 s | 0.30 s |
| Hard | 5 | 2.8 s | 0.445 s | 0.18 s |

A disarmed rival must pause and scoop again. Harder rivals aim closer to the center of your face.

## Desktop combat

- Hold the left mouse button to scoop. Aim with the dotted arc, then release to throw. Snow is unlimited.
- Watch the thrower and the **Incoming!** warning. After the throw, hold **A** or **D** to move, or hold **Space** to crouch. Left and right arrows also work. Release to stop where you are. You can also dodge late in the wind-up.
- Crouch behind the wall and step sideways to throw around it.
- **Restart** returns to difficulty selection, where **Build fort** opens the original layout for editing. **End fight** returns to the scene. Choose **Play again** after the match.

## Desktop building

Drag from clear snow in the foreground to a dashed slot. Release when you see the blue preview. Start each pickup outside the dashed slots. To stack, drag onto the top block or just above it. Right-click a block to remove it, or choose **Remove**, click the highlighted block and select **Done** to resume building. Blocks above it settle down one level.

**Reset fort** clears the wall. **Scene** returns to the art viewer. Switching views and entering or leaving VR preserve the wall until reset or reload.

## Quest 3

1. Run `npm run build` and serve dist/ from a trusted HTTPS static host. For LAN development, `npm run quest` prints an HTTPS network URL. Its self-signed certificate can prevent immersive access. Use a trusted HTTPS origin in that case.
2. Open the URL in Meta Quest Browser, select **Enter VR** and allow immersive access. Use Touch controllers and a calibrated floor. Start centered, facing the other fort.
3. Enter VR from the scene to open [match setup](review/VR-setup.png). Press **B or Y** to cycle difficulty. Use the **trigger** to start immediately or **A or X** to [build a fort](review/VR-builder.png) first. In the editor, press **A or X** again when ready to fight. During battle, **B or Y** ends the match and returns to setup.
4. **Throw** from the [snowball pile](review/VR-pickup.png) on the ground in the middle of your fort. Reach down until a ball turns blue. Hold the index trigger and release during a forward swing. Release while still to drop it. The pile refills in place. Lean or duck to dodge, or use the left thumbstick to strafe.
5. **Build before play** by holding the side grip within 32 cm of clear snow. Keep the controller above the floor.
6. Reach forward to move the ghost onto a slot. Horizontal reach is amplified. Aim horizontally at a column. The blue preview snaps to the next supported layer regardless of hand height. Full stacks and blocked positions have no preview. A short pulse marks a new valid slot where supported.
7. Release on blue to pack the snow. Release elsewhere to discard it. Snow is unlimited. Exit VR to reset the fort from the browser.
8. In the fort editor, with an empty hand, hold either trigger and aim at a block. Release on the orange highlight to remove it. Aim away before releasing to cancel.

The grid is five blocks across, with two more along each side. Each column supports five courses. Combat uses `Fort.firstHit(from, to, radius)` to intersect a snowball's path with the packed blocks.

## Art review and tests

On desktop, drag to orbit, scroll to zoom and use the arrow buttons to change views. For the original headset review controls, append `?review` to the URL before entering VR. Trigger cycles outline styles and grip changes viewpoints.

`npm test` runs logic tests and Playwright with installed Google Chrome and IWER. It refreshes the PNGs in review/. See [validation notes](VALIDATION.md).

The scene uses Three.js through IWSDK's Super Three alias. IWSDK may request controller profiles from jsDelivr. [Meta WebXR overview](https://developers.meta.com/vr/documentation/web/webxr-overview/) · [Hosting guidance](https://developers.meta.com/vr/documentation/web/web-hosting/)
