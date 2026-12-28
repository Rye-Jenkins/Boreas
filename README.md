# Boreas

A first-person fly fishing game painted like an Adirondack watercolor. Your phone is the rod.

**[Play it](https://rye-jenkins.github.io/Boreas/)**

![A brook trout leaping in front of autumn trees, with a bent fly rod at the right](img/share.jpg)

Walk the banks or drift the river in a canoe, turn over stones to see what's hatching, pick a fly to match, and fish it: dry flies, swung wets, euro nymphs or stripped streamers. The trout hold in the deeper water, and you have to look for them.

## Play

**With a phone as the rod.** Open the game on a computer, choose **Use my phone as the rod**, and scan the code with the phone's camera. Open the link in Safari or Chrome, tap **Pick up the rod** and allow motion. Then cast, mend and set the hook the way you would on a river.

**With a mouse.** Click to cast, and hold longer to reach farther. Flick sideways to mend. Click to set the hook, then hold to wind in and let go when the fish runs.

| Key | |
| --- | --- |
| W A S D | walk, or paddle the canoe |
| Space | same as a click: cast, set the hook, reel |
| M | mend upstream |
| R | strip a streamer |
| E | turn over a stone, or drop and lift the anchor |
| C | get in or out of the canoe |
| F | fly box |
| N | map |
| G | show or hide the ring |
| H | left or right hand |

**On a phone alone.** Choose **Fish on this phone alone**, tap to cast and swipe to mend.

It needs a browser with WebGL 2: current Safari, Chrome, Edge or Firefox.

## Run it yourself

There's nothing to build. Serve the folder and open it:

```bash
python3 -m http.server 8000
```

A phone only shares its motion with pages served over https, so to use one as the rod, use the hosted page or put your copy on https.

## How the phone finds the screen

The code on the big screen holds a random key. Once the phone has scanned it, the two pass small messages through free public [MQTT](https://mqtt.org) relays, which work on nearly any network. The messages are encrypted with that key, so the relays can't read them, and nothing is contacted until you choose to use a phone. If the two devices can also reach each other directly, they switch to that over WebRTC, because it's quicker.

The relays are run by other people and come with no promises. To use your own, set `globalThis.BOREAS_RELAYS = ['wss://…']` before `main.js` loads.

Catches and your place on the river are saved in the browser, on your own device.

## What's where

| | |
| --- | --- |
| `main.js` | the page: buttons, fly box, map, pairing, mouse and touch |
| `sim.js`, `methods.js` | the line, the cast, the drift, the fight |
| `rod.js` | reading a cast, a mend or a hook set from the phone's motion |
| `shoal.js`, `trout.js`, `troutmesh.js` | how trout behave, and the trout itself |
| `river.js`, `world.js` | the painted water and land, and the map of the river |
| `hatch.js` | insects and flies |
| `sound.js` | the river and the reel, made in the browser |
| `link.js` | connecting phone and screen |
| `blender/` | the brook trout |
| `art/` | the Python that painted the trees, skies, flies and reel. Run from the top folder; it overwrites `img/` |

## Change the trout

Open `blender/brook-trout.blend`, push the shape around in Sculpt Mode or paint on its skin, save, then:

```bash
pip install bpy numpy opencv-python
python3 blender/export.py blender/brook-trout.blend
```

Move the surface that's there rather than remeshing it, because the jaw and fins depend on it. Fish in the distance use the simpler `Trout_far`, so change that one to match.

## Credits

The code on screen is drawn by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT licensed. The typeface is Sorts Mill Goudy.
