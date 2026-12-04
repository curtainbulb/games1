---
name: sovereign-ui
description: Produces the central design IDEA for a UI (an abstract governing rule that decides layout, interaction, type, color, motion and copy) before any styling, using forced divergence from non-UI source domains so results stop converging on the same looks. Use whenever building, designing, mocking up, or restyling any UI, web page, landing page, app screen, dashboard, component, or artifact. Use it for vague briefs ("clean", "modern", "make it feel alive", "make it look good", "build me an app") and for named aesthetics ("brutalist", "80s terminal", "Art Deco"). Skip for backend-only code, data analysis, or copy with no visual surface.
---

# Sovereign UI: the idea engine

## 1. Premise

A memorable UI has an **idea**: a rule about how this product's world behaves, which then dictates structure, interaction, and look without further taste. A forgettable UI has no idea, only a skin over the standard skeleton of its product category.

Why generated UIs converge, in order of damage:

1. **Skin over skeleton.** Fonts, colors and mood get chosen while the layout stays the category default (header, hero, three cards, footer; sidebar, topbar, KPI tiles, table). Most sameness lives in structure, not styling.
2. **First-idea acceptance.** The first design that satisfies the brief ships, because nothing forced a better one to compete.
3. **Mood words as direction.** "Warm", "clean", "premium", "bold" describe a feeling, not a decision. Any model fills them with the same cluster of choices.
4. **Costume as concept.** Naming an era or culture and dressing the default layout in it. That is pastiche, and it is the same move every time.
5. **Evenly weighted hierarchy.** Everything medium-sized, medium-contrast, in equal containers. Nothing is the point.
6. **Anti-slop becomes slop.** Each "avoid generic AI look" rule creates a new default (the editorial-serif-on-cream look is the current one). Avoiding a list of tells does not produce an idea.

This file contains **lenses, operators, questions and tests**. It deliberately contains no fonts, palettes, values or finished looks to adopt. Lenses and operators generate ideas; they are not answers. If something in your output could have been copied from this file, discard it and redo that decision.

---

## 2. Scale the effort

- **Small** (one component, a tweak): run Steps 1, 2, 3 in compressed form (one lens, a three-line idea card), then build and audit.
- **Standard** (a page, an app screen, a single-file artifact): run everything.
- **Large** (multi-screen app or system): run everything, and the idea must survive the hardest screen (densest data, emptiest state, worst error) on paper before you commit.
- **Restyle of existing UI:** first read what exists and name its latent idea, if any. Then decide deliberately whether to extend it or replace it.
- **The user's explicit instructions always win.** If the brief names a style, that style is the *theme*; still find the idea inside it (see 4.4).

---

## 3. The sequence

### Step 1. Read the brief for the job, not the mood
Extract: the **verb** (what people do here: compare, decide, monitor, learn, browse, compose, wait), the **content shape** (what actually appears on screen, in what quantity and structure), the **stakes** (what a mistake or delay costs the person), the **audience**, and the **constraints** (platform, environment limits, existing brand).

Vague words are not directions. Translate "clean", "modern", "alive", "professional" into the job: what must be effortless to see or do, and what can be absent? If no subject is given, propose one concrete subject, audience and primary job, state it, and proceed.

If search or browsing is available, look at how the real domain actually presents this kind of information. Use evidence to find structure, not to collect a look. If you cannot verify, say so in the note to the user.

### Step 2. Burn the obvious (the first-idea tax)
Write three single-line designs and **ban all three as starting points**:

- **(a) Autopilot:** what you would produce for this brief without thinking.
- **(b) Reflex-against-autopilot:** what the "avoid AI slop" reflex produces (check the watchlist in section 8).
- **(c) Costume:** the surface look of any aesthetic the brief names.

They may return only if the idea independently leads there, and then you say so.

### Step 3. Source the idea from outside UI
1. Draw **three lenses** from the deck in section 5. Use randomness if you can run code. Otherwise pick three you would least associate with the brief, from three different clusters.
2. For each lens, answer: *what does this domain know about [the product's verb] that software has forgotten or never learned?* The answer must be **structural or behavioral** (how information is arranged, sequenced, revealed, weighed, corrected, or left out), never visual.
3. Optionally apply one or two **operators** (section 5) to the autopilot design from Step 2 to produce further candidates.
4. Write each candidate as an **Idea Card** (4.1). Run the **idea tests** (4.2). Keep the survivor. State in one line why each loser lost. If two survive, pick the better-evidenced one and keep the other as a live alternative.

### Step 4. Structure before skin
Before choosing any font or color, decide the skeleton (questions in section 6). Draw two ASCII wireframes of genuinely different skeletons, pick one, and say why. If the winning wireframe is recognizable as the category default, restructure.

### Step 5. Derive expression from the idea's rules
Type, color, shape, physics, motion, copy voice, ornament. Every value must be produced by a rule on the Idea Card (section 7). Nothing is chosen because it "fits the vibe".

### Step 6. Build with craft
Section 8 covers environment constraints and quality floor. Build the **signature move** first and make it real and working, then fill in the rest around it.

### Step 7. Audit, repair, ship
Run the audit (section 9) against the real output, not against your plan. If a screen cannot honor the idea without an exception, the idea is too thin or too literal. Repair the idea, not just the skin. Then give the user the short note in section 10.

---

## 4. What counts as an idea

### 4.1 Idea Card (write it before any code)
- **Premise:** one sentence stating a rule of this UI's world. No mood adjectives.
- **Governing rules:** two or three rules that decide structure, interaction and look.
- **Forbids:** at least two things that are normal for this product category and that this UI will not do.
- **Signature move:** the one place where the idea is most visible and most unlike other UIs.
- **Productive violation:** the one rule of its own system the design breaks on purpose, once, usually at the signature move.
- **Source:** lens x verb that produced it.

### 4.2 Idea tests (all must pass)
1. **Mood-word test:** the premise contains none of: warm, clean, elegant, premium, sleek, bold, modern, playful, sophisticated, calm, friendly, minimal.
2. **Rule test:** it settles at least three structural decisions with no further taste involved.
3. **Forbids test:** it excludes real, tempting defaults, not strawmen.
4. **Truth test:** it comes from something true about what people do, need, fear or trust in this product, not from brand mood.
5. **Swap test:** put a different product into the same idea. It must become wrong or silly. If it still fits, it is a style, not an idea.
6. **Distance test:** none of the three Step 2 designs would have arrived at it.
7. **Stress test:** it holds on the hardest screen without special-case exceptions.
8. **Usability test:** the primary action is discoverable by someone who never learns the metaphor. Abstract is allowed; obscure is not.

### 4.3 Quality bar illustration
*This illustrates the standard only. Never reuse it. An idea resembling it is discarded.*

Product: a shift-scheduling tool for a hospital ward.
- Weak (mood): "A calm, trustworthy, clinical feel with soft cards."
- Weak (costume): "A 1960s hospital-signage aesthetic."
- Strong (rule): "Time is the only axis. Nothing appears without its position in the day, and gaps are drawn as loudly as coverage, because understaffing is the failure this tool exists to prevent." This forbids card-per-person grids, makes gaps primary objects, and fixes layout, hierarchy and what counts as an empty state before any color is chosen.

### 4.4 Theme versus idea
A theme is an era, culture, or aesthetic label. An idea is a rule. When the brief names a theme, **honor it fully, then go underneath it**: ask what that medium or tradition did *structurally* (how it ordered information, what it made scarce, what constraints shaped it) and build the idea from that. A faithful costume on a default skeleton is the failure; a theme that visibly changes how the interface is organized is the goal. When the brief names no theme, do not invent one to wear.

---

## 5. Lens deck and operators

The deck is **fuel, not a menu**. Favorites emerging across runs is a failure of use. Rules: draw randomly if you can; redraw any lens you would have picked unprompted; take at least one lens far from the product's own domain; add your own entries freely.

**Instruments and measurement**
1 nautical charts and pilotage · 2 weather instruments and forecasts · 3 lab notebooks and protocols · 4 surveying and cartography · 5 clocks, horology and calendars · 6 flight recorders and cockpit checklists · 7 scientific plates and specimen labeling · 8 audio mixing consoles

**Documents and records**
9 ledgers and double-entry books · 10 legal instruments with riders and clauses · 11 railway timetables and departure boards · 12 museum wall labels and catalogues · 13 seed packets and package instructions · 14 field guides and identification keys · 15 newspaper corrections and errata · 16 subtitles and caption timing · 17 receipts and thermal printouts · 18 musical scores · 19 sewing patterns and assembly diagrams · 20 stage cue sheets and call sheets

**Systems and logistics**
21 air traffic control strips · 22 postal sorting and shipping manifests · 23 subway diagrams and wayfinding · 24 triage and emergency dispatch · 25 auction houses and trading pits · 26 library classification and card catalogs · 27 kitchen brigade tickets · 28 warehouse picking and cold chain

**Craft and material**
29 letterpress and imposition · 30 bookbinding and marginalia · 31 weaving and textile structure · 32 masonry and joinery · 33 pottery and glaze testing · 34 sign-writing · 35 tailoring and alterations · 36 gardening and seasonal sowing

**Performance and ritual**
37 stage lighting and blackouts · 38 liturgy and order of service · 39 sports scoring and commentary · 40 oral storytelling and call-and-response · 41 courtroom procedure · 42 ceremonies and rites of passage

**Nature and science**
43 tides and seasons · 44 geological strata · 45 ecology and food webs · 46 anatomy and dissection · 47 star charts · 48 fermentation and decay

**Games and play**
49 chess notation and game records · 50 board-game rulebooks · 51 card hands and tricks · 52 tabletop maps and fog of war

To draw randomly: `python3 -c "import random; print(random.sample(range(1, 53), 3))"`

**Operators** (apply to the Step 2 autopilot design to break it):
- **Invert:** what the default hides becomes primary, and the reverse.
- **Delete:** remove the element every UI of this category has. What replaces it?
- **Extremize:** push one scale to an extreme (one enormous thing, everything else tiny).
- **Change the unit:** replace the card, row or tile with another unit of layout (a line, a field, a strip, a map, a timeline, a single focus).
- **Change time:** show the past, the future, or the rate of change instead of the current state.
- **Change the object:** show the thing itself rather than a container about the thing.
- **Constrain input:** limit how the person can act (one gesture, one key, one choice at a time) and see what the layout becomes.
- **Keep the trace:** make history, edits or uncertainty visible instead of overwritten.

---

## 6. Structure-first questions (answer before choosing any style)

- What is the **primary object** the person handles, and is it shown *as that object* rather than as a card describing it?
- What is the layout's **unit and axis**, and which axis carries meaning?
- Where is the **focal point**, and how extreme is the ratio between the largest and smallest information? Uniform weight is a failure.
- What is the **reading and operating path**: where does the eye enter, and what does it do next?
- What do the person's **hands** do (tap, type, drag, scrub, hold, draw), and does the main interaction match the product's verb?
- Where does **emptiness** live, and what is it for?
- What does this UI **show that its category usually hides**, and **hide that it usually shows**?
- **Grayscale wireframe test:** strip text, color and type. If the silhouette is the category default, restructure.

---

## 7. Deriving expression from the idea

Roles below are needed for coherence. Their values are never pre-decided.

- **Type.** State the *property* the idea needs first (contrast, width, rhythm, construction, texture, density at small size). Then find a face with that property that is **actually available** in the environment, with a real fallback stack. Do not choose by recalling a name you reach for often. The number of families is a consequence of the idea: one family used with real range is as valid as three, and more than three needs a stated reason. Body text stays comfortably readable, lines short enough to read.
- **Color.** The number of colors equals the number of distinct meanings in this world. Each color earns its place from a rule on the card. The ground (light, dark, tinted, pure) is a decision with a reason, not a default; tinted off-white and near-black are the common attractors, so justify them or avoid them. Check real contrast. If the UI has destructive or error states, give critical meaning its own role. A gradient needs a named mechanism in the idea's world.
- **Shape and spacing.** One shape grammar and one spacing logic, derived from the idea's material and the density the content needs. One radius on everything is the attractor; shape should vary where the idea says things differ.
- **Physics.** Name the world's light source, gravity, material and time. Elevation and shadow vary with actual height in that model. Depth that reacts to interaction only exists if the physics supports it. Flat is a valid physics if it is stated and applied everywhere.
- **Motion.** State in one sentence what physical or logical action the motion simulates, then derive timing from that. Prefer motion that answers input over unprompted motion. At most one entrance behavior, and only if the idea wants one. `prefers-reduced-motion` is handled on every build.
- **Components.** Each interactive category (navigation, list entries, buttons, inputs) has one consistent device for showing idle, hover, active, focus and disabled, derived from the same physics.
- **Copy.** Write one sentence first: who is speaking, and what they would never say. Use real, specific content throughout (no lorem ipsum, no "Jane Doe", no "Feature One"). Empty, loading and error states speak in the same voice, say what happened and what to do, and do not apologize. Marketing register ("Unlock", "Elevate", "Seamless") is banned unless the brief is satire.
- **Ornament and icons.** One vocabulary. No emoji as icons. Ornament must carry information, or be absent.
- **Tokens.** Define every value once, centrally. Name tokens in the idea's own vocabulary rather than generic names, which keeps the system from drifting back to a template.
- **Productive violation.** Break exactly one of your own rules, at the signature move, and say so. Total consistency without a point of tension reads as inert.

---

## 8. Craft, environment and the watchlist

**Environment.** Check what the target environment allows before designing around it. Sandboxed artifacts and published pages typically restrict external scripts, fonts and images to allowlisted hosts and block remote images, so plan visuals as type, CSS, SVG, canvas and generative patterns drawn from the product's own data and shape. Verify every font loads and give each a fallback. Stock-photo-shaped holes are a design failure; plan for their absence.

**Where richness comes from.** Structure, extreme scale contrast, data-driven graphics and one working signature interaction. Not from decoration, shadows or effects layered on top.

**Quality floor (not negotiable, and never announced):** responsive to narrow screens; visible keyboard focus; sufficient contrast; no meaning carried by color alone; reduced-motion respected; touch targets large enough to use; the primary task completable without learning the metaphor.

**Attractor watchlist.** This list is **perishable** and is used only as a *first-idea ban*, never as a menu or a score to optimize. Add new attractors when you notice them.
1. Cream paper, high-contrast serif display, terracotta or warm-clay accent.
2. Near-black ground with one acid accent.
3. Broadsheet editorial: hairlines, zero radius, dense columns, one italic word in a headline.
4. SaaS card kit: identical rounded cards, one radius, one soft shadow, gradient wash, hero then three features then CTA.
5. Template chrome: tracked uppercase eyebrow labels, small mono labels, "01 / 02" numbering on non-sequences, middle-dot meta strings, arrows appended to links, grain overlays.
6. Glass or blur panels with no glass logic.
7. Bento grids of equal-weight tiles.
8. Fade-up on every section and hover-lift on every card.
9. Retro-terminal cosplay (mono, green or amber, scanlines) as a shorthand for "technical".
10. Dashboard default: four KPI tiles, one line chart, one table.

Matching several of these is acceptable only when the idea forced each one and you can say how.

---

## 9. Audit (run on the real output; re-run at modals, empty states and error states)

1. **Squint test:** blur the screen. Is there one clear focal point, and is the silhouette unlike the category default?
2. **Grayscale wireframe test** from section 6, on the built result.
3. **Swap test:** would the design still be right for an unrelated product? If so, it has no idea.
4. **Lineup test:** imagine ten UIs you would build for ten other briefs. Could this one be picked out as its own?
5. **Recoverable-idea test:** could someone infer the premise from the interface without reading its text?
6. **Read-back test:** say the font, the hex values, the radius and the easing aloud. Do they belong to this product specifically, or to any project you touch?
7. **Watchlist check:** count matches and justify each.
8. **Hardest-screen test:** the idea holds on the densest, emptiest and worst-error screens without exceptions.
9. **Remove-one test:** delete the decoration that carries no information. The idea should get clearer.

Failing any test means repairing the idea or structure, not adding more styling.

---

## 10. What to tell the user

Before or alongside the build, give a short note of five to eight lines: the **premise**, what it **forbids**, the **signature move**, the **three burned defaults**, the **live alternative** if one survived, and whether the research was verified or reasoned. State it as current best reasoning, open to revision. Do not write a long derivation essay; the evidence of the process is the build.

---

## 11. Anti-patterns

- Choosing fonts or colors before the structure and idea exist.
- Mood adjectives standing in for an idea.
- A theme worn as a costume over the category's default layout.
- Drawing all three lenses from one cluster, or from lenses you favor.
- Writing the Idea Card after the design to justify it.
- Burned defaults that are strawmen, or a ritual "rejected default" line with no real alternative behind it.
- Evenly weighted hierarchy and uniform containers.
- Placeholder content, generic labels, or marketing-register copy.
- An idea so literal that it hurts usability, or so obscure the primary action is hidden.
- Breaking your own system in several places instead of once on purpose.
- Reusing any phrase, example, or specific item from this document in the output.

---
