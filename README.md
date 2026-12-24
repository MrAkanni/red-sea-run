# 🌊 Red Sea Run

**A Temple Run–style Bible adventure, from the Red Sea to the walls of Jericho.**

Leap over sin, flee temptation and put on the armour of God as you run the dry seabed between walls of water, cross the wilderness and the Jordan, and reach Jericho, with Pharaoh's chariots (a picture of slavery to sin) close behind.

### ▶ Play now: https://mrakanni.github.io/red-sea-run/
Works on phones, tablets, PCs and Macs. Tap **📲 Install** on the menu (or add it to your home screen) to install it like an app. It plays offline too.

Built on the same engine as [Kingdom Streetz](https://github.com/MrAkanni/kingdom-streetz).

## Story: six chapters
Short guided runs, each read aloud, with a goal, an ending scene and up to three stars. If you fall you can carry on from where you are.
1. 🌊 **Through the Red Sea** (Exodus 14) 2. 🍞 **Bread from Heaven** (Exodus 16) 3. 🐂 **The Golden Calf** (Exodus 32)
4. 🪨 **Crossing the Jordan** (Joshua 3 and 4) 5. 🎺 **The Walls of Jericho** (Joshua 6) 6. ⭐ **Follow the Star** (Luke 2, Matthew 2)

## The journey: four worlds
Every 1,500 m you turn a corner into the next world, with its own hymn, sounds, sky and Scripture.
- 🌊 **The Red Sea** (Exodus 14): living walls of water from night to sunrise. Leave the sea and the waters return over the chariots (Exodus 14:28).
- 🏜️ **The Wilderness** (Deuteronomy 8:2): sandstone canyons, the palms of Elim, the pillar of cloud, extra manna from heaven, and sandstorms (Isaiah 25:4).
- 🏞️ **The Jordan** (Joshua 3): walls of river water, tall reeds and the ark of the covenant.
- 🧱 **Jericho** (Hebrews 11:30): towering walls with battlements, torches and Rahab's scarlet cord. Praise here and a great shout brings down every sin ahead (Joshua 6:20).

- ⭐ **Bethlehem** (Luke 2, every December): a starry night town with lit windows and lanterns, sheep by the road, angels in the sky, the star going before you, and a nativity at the start. Bring **gold, frankincense and myrrh** to the King (Matthew 2:11).

Reach a world once and you can start your runs there.

## Sin, temptation and the armour of God
- **Every obstacle is a sin:** leap over LIES, GOSSIP and GRUMBLING; duck under thorny PRIDE, ANGER and ENVY; go round STEALING, GREED and IDOLATRY; jump the serpent and the rolling boulder of FEAR.
- **Temptations to avoid:** a golden calf (IDOLS), the FORBIDDEN FRUIT and a bag of silver (LOVE OF MONEY) cost manna and make you stumble (James 4:7).
- **The armour of God (Ephesians 6):** 🥋 Belt of Truth, 🦺 Breastplate of Righteousness, 👡 Gospel Shoes, 🛡️ Shield of Faith, ⛑️ Helmet of Salvation and ⚔️ Sword of the Spirit, each with its own power. Put on all six in one run for **the whole armour of God**.
- ✝️ **Grace** doubles manna, 🕊️ the **Holy Spirit** fills your Spirit meter, 🪄 the **Shepherd's Staff** draws manna in.
- 🌊 **Moses' Rod** (Exodus 14:16) divides the path: every sin ahead slides to the sides between two banks of water.
- 🎯 **David's Sling** knocks down the sins in your lane, ☀️ **Joshua's Long Day** slows everything, 🔥 the **Chariot of Fire** bursts through, 🏺 the **Never-Empty Jar** pours out manna, and 🪔 the **Lamp to My Feet** lights the safest path.
- 🙌 **Praise** with a full Spirit meter to soar on eagles' wings and receive one of the **nine gifts of the Spirit** (1 Corinthians 12).

## Play your way
- **Choose your runner:** Bible heroes (Miriam, Joshua, Deborah, Young David, Ruth, Queen Esther, Daniel) or make your own: grown-up or child, 10 skin tones, eye colour, 14 hairstyles including head cloth, gele, braids and locs, glasses, beard, cross necklace, robes, dresses, ankara and kente.
- **🐑 Companions:** a lamb (gathers manna from the next lane), a donkey (carries extra manna home) or a dove (fills your Spirit meter faster).
- **Family players:** each child keeps their own runner and progress.
- **🧸 Little ones** (very gentle, corners turn by themselves), **Easy, Normal or Hard,** a guided first run that teaches each move, and on-screen **button controls** for little ones.
- **🔥 Faith streak** multiplier, **🎯 missions** that level up your score multiplier, a **daily challenge**, a **daily gift**, 12 hidden **scrolls**, **🍇 Fruit of the Spirit** upgrades, **35 trophies**, 🦅 **head starts** and 🍞 **Save me**.
- **📖 Bible Quiz:** 40 questions on Exodus, Joshua, Christmas, the armour of God and more; right answers earn manna
- **🔊 Read aloud:** recorded narration of every verse, story and quiz question (the device's own voice is the fallback)
- **👑 Leaders:** a private leaderboard for a family or church group, joined with a code
- **Settings:** sound, music style, graphics quality (auto-lowers on weaker phones), camera shake, swipe hints, vibration, controls, larger text and reduced motion.
- **📤 Share your score**, and **💾 Save & transfer** progress between devices.

## Controls
| | Touch | Keyboard |
|---|---|---|
| Change path / turn a corner | Swipe left or right | ← → or A D |
| Jump | Swipe up | ↑, W or Space |
| Slide | Swipe down | ↓ or S |
| Praise (full Spirit meter) | 🙌 button | E |
| Pause | ❚❚ button | Esc or P |

Prefer buttons to swiping? Choose **Settings → Controls → Buttons**.

Scripture quotations are from the King James Version (public domain). Hymns are public-domain melodies.

## Leaderboard
Scores are stored in Firestore (project `kingdom-streetz`, collection `rsrGroups`). Players appear under made-up names such as "Brave Lion"; typed names never leave the device. Anyone with a group's code can read and write that group's scores, so share it only with people you know. `firestore.rules` is the **complete** rule set for the project, covering Kingdom Streetz as well: paste it into **Firebase console → Firestore Database → Rules → Publish**.

## Credits
- Narration: Piper text-to-speech, voice "Cori" (en_GB), trained on public-domain LibriVox recordings.
- Hymns: arranged for this game and rendered with the GeneralUser GS sound bank by S. Christian Collins.

## Tech
HTML and JavaScript modules with [Three.js](https://threejs.org) (r170, vendored in `lib/`). There's no build step, so it runs on any static host, including GitHub Pages.
