# Frontend Design Contract

## screenArchitecture
market-console. The product surface is a live valuation desk. No marketing hero,
no scrollable landing page. The terminal fills the viewport on first paint.

## aboveTheFold
On first load the operator sees a single dense terminal, no scrolling required
to reach the product:

- A phosphor ticker rail across the very top, scrolling appraised listings as
  symbol chips (LST id, category glyph, fair midpoint, delta versus seller ask,
  colored green for a band above ask and muted red for a band below ask).
- A left column: the listings tape, a dense monospace table of every good with
  columns for symbol, category, condition grade, ask, fair band, and state. Rows
  are selectable. A category filter strip and a live desk summary sit above it.
- A center column: the valuation gauges for the selected good. A primary radial
  band gauge draws the low, mid, and high of the fair band as an arc with a
  settling needle at the midpoint, plus a confidence meter and an ask marker so
  the operator can read the ask against the fair band at a glance.
- A right column: the inspector panel for the selected good. Full attributes,
  description, appraisal rationale, comparables list, revision counter, and the
  two desk actions (list a new good, request appraisal on the selected good).
- A bottom transaction strip: the consensus tape. When a write is in flight it
  stages the transaction hash and status lifecycle as a horizontal readout.

## primaryInteraction
Operate the desk. The loop is: scan the tape, select a good, read its gauges and
inspector, then either list a new good or request an appraisal. Requesting an
appraisal opens the consensus tape at the bottom which polls the transaction
through its lifecycle and settles the gauges when the band becomes canonical.
This is not submit-text-then-feed: the center of the app is a live valuation
instrument reading on-chain state, and writing is one action among reading,
selecting, filtering, and inspecting.

## layoutMap
- Top full width: PriceTicker rail.
- Command bar under the ticker: desk identity, network, contract address chip,
  wallet control, desk summary counters.
- Left rail (about 32 percent): category filter strip plus ListingsTape table.
- Center (about 34 percent): ValuationGauge stack for the selected good.
- Right rail (about 34 percent): InspectorPanel with actions.
- Bottom full width: ConsensusTape transaction strip.

## visualMetaphor
Professional trading terminal. A Bloomberg-adjacent valuation desk where goods
trade as instruments and the AI appraiser prints a fair price band the way a
market prints a quote. Phosphor readouts on a near-black ground.

## motionSystem
Five named animations, all implemented in code:
1. Entry: deskBoot. On mount, the terminal panels wipe in top to bottom with a
   brief scanline pass, and the ticker begins scrolling. Purpose: the desk comes
   online like an instrument powering up.
2. Background or canvas loop: tickerScroll. A device-pixel-ratio-aware canvas
   draws and continuously scrolls the price ticker chips. Purpose: a living
   market surface. Pauses when the tab is hidden and respects reduced motion.
3. Hover or pointer-reactive: rowSweep. Hovering or selecting a tape row runs a
   phosphor highlight sweep left to right across the row. Purpose: tactile
   selection feedback on a dense grid.
4. Transaction lifecycle: consensusPulse. While a write is in flight the
   consensus tape emits a traveling pulse along the strip and the current status
   segment glows. Purpose: make the pending state a signature surface.
5. On-chain state update: needleSettle plus deltaFlash. When a fresh band lands,
   the gauge needle animates from its old midpoint to the new one with an easing
   settle, and any changed figure flashes green or amber for a moment. Purpose:
   read a state change as a market tick.

## effectStack
- Canvas ticker loop (device-pixel-ratio aware, rAF, visibility aware).
- SVG gauges with animated needle and arc band.
- Scanline plus phosphor bloom overlay via CSS masks and gradients.

## componentShapeLanguage
Terminal rows and mechanical gauges. Sharp rectangular panels, hairline dividers,
no rounded cards, tabular monospace figures, thin uppercase labels. Zero
gradient-blob or glass aesthetic.

## customVisualComponents
At least four metaphor specific components:
1. PriceTicker: the scrolling canvas ticker rail of appraised instruments.
2. ListingsTape: the dense selectable monospace listings table.
3. ValuationGauge: the SVG radial band gauge with settling needle, confidence
   meter, and ask marker.
4. InspectorPanel: the selected-good detail and action console.
5. ConsensusTape: the bottom transaction lifecycle strip with traveling pulse.

## bannedFromThisBuild
- No generic centered hero.
- No equal feature cards.
- No horizontal stats strip under a hero.
- No chip row under a hero.
- No submit-form-to-feed main skeleton.
- No three-column footer.
- No generic dark navy plus purple gradient identity.
- No rounded glass cards.
- No emojis, no em dash.

## proofOfDifference
Against verdict-wall (agent-1): that build is an evidence-wall corkboard with
red thread and a tilting justice scale, blueprint cyan on slate, condensed
grotesque display, and a case-file dossier README. This build is a data-dense
market console: near-black phosphor terminal, scrolling canvas ticker, radial
band gauges, monospace listings tape, amber and green data, market datasheet
README. Different metaphor (trading desk versus courtroom), different palette
(phosphor green/amber versus blueprint cyan), different component language
(gauges and tape versus pinned evidence cards), different motion (ticker scroll
and needle settle versus thread-draw and scale tilt).

Against wordbound (agent-3): that build is a playful 3D word-game match room with
kinetic typography, magenta and lime tiles, and an arcade rulebook README. This
build has no 3D, uses a sober near-black analyst terminal, mechanical gauges, and
a terse datasheet voice. Different archetype (market console versus match room),
different dimension (dense 2D canvas versus real 3D), different tone (analyst
briefing versus arcade manual).
