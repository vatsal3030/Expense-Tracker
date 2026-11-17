# Stitch Prompt Playbook — how to get exact output from AI agents

## Why Stitch keeps drifting
Each `generate_screen_from_text` call is stateless. If the prompt is vague ("make the groups page"), the model fills gaps itself, so screen 12 looks unlike screen 3. The cure is: (1) a rich DESIGN.md, (2) a fixed prompt template, (3) one screen per call, (4) a review gate between batches.

## Step 0 — Replace the design system (once)
1. Put `OWINO_DESIGN_SYSTEM.md` content into Stitch via `upload_design_md` / `update_design_system` (the earlier 40-line version is too thin).
2. Generate **Foundations (A)** and **Components (B)** first. Review them. Do not generate product screens until these look right.
3. Use the approved boards as reference images in every later call.

## Master prompt template (copy for every screen)
```
Use design system "Owino Liquid Glass FinTech" v2 exactly. No new colours, fonts, radii or spacing.
SCREEN: <name> | ROUTE: <route> | DEVICE: <mobile 390 | desktop 1440> | THEME: dark
GOAL (one sentence): <what the user accomplishes>
PRIMARY ACTION (only one): <label>
LAYOUT: <shell: top bar/dock or sidebar>, <grid>, <order of sections top→bottom>
DATA (realistic, Indian context, en-IN grouping): <3–6 concrete rows with names like "Sumeet T.", amounts, dates>
COMPONENTS USED: <from §8 only>
STATE TO RENDER: <default | loading | empty | error | success | offline>
GLASS: E2 for <nav/sheet>, E1 for <hero>, rows are E0 (no blur). Max 2 refractive elements.
RULES: tabular numerals; money sign+colour+label; one primary CTA; touch ≥44px; no FAB; no hover-scale; names as "First L.".
DO NOT: add extra sections, invent features, use gradients outside tokens, use more than 2 fonts.
```

## Example — filled prompt (payment success)
```
SCREEN: Settlement Success | DEVICE: mobile 390 | THEME: dark
GOAL: Confirm the user has paid ₹640 to Sumeet T.
PRIMARY ACTION: Done
LAYOUT: bottom sheet (E2) over dimmed group ledger; centred progress ring → check; amount; payee row; reference ID; "View receipt" ghost; "Done" primary.
DATA: ₹640.00, Sumeet T., "the bhikharis", UPI ref 4082 7716 3301, 16 Nov 2026 10:42
STATE: success (final frame of M06)
MOTION NOTE (annotate on frame): ring fill 360ms spring, check draw, rim sweep 600ms, toast with Undo 8s
```

## Generation order & gates
| Batch | Contents | Gate before next batch |
|---|---|---|
| 1 | A Foundations + B Components | You approve colours, type, glass T1/T2/T3, all component states |
| 2 | E Home + F Groups + G Expenses (M then D) | Spacing/alignment identical across screens; no stair-stepped rows |
| 3 | H Settle + M06–M08 motion boards | Success/pending/failed flow reads clearly |
| 4 | D Auth, I Friends, J Insights, K Activity | Consistency pass |
| 5 | L Account, M System, C Marketing | Final audit |

## Consistency audit (run after each batch, paste to the agent)
```
Audit these screens against OWINO_DESIGN_SYSTEM.md. Report a table: screen | violation | token expected | fix.
Check: off-scale spacing; hex not in tokens; >2 fonts; blur on list rows; >2 refractive elements; missing states; money shown by colour only; missing focus/disabled; touch <44px; duplicate primary CTAs; more than one + button; name format.
Fix only listed violations. Do not redesign.
```

## Handoff to code (only after you approve Stitch)
1. Export tokens → `client/src/styles/tokens.css` (CSS variables from §3–§7) and mirror in `theme.ts`. Components read tokens only.
2. Build glass as 3 classes: `.glass-t1`, `.glass-t2`, `.glass-t3` + a `<LiquidFilters/>` mounted once; select tier with `@supports` + `prefers-reduced-transparency`.
3. Implement in this order: tokens → primitives (Button, Chip, Input, Slab) → shell (dock/sidebar/topbar) → Amount/SplitProof/UpiQr → screens by batch → motion (Framer Motion variants named M01–M18).
4. Per screen: build passes, screenshot at 390/768/1440 beside the Stitch frame, states exist, a11y ≥ 95. No commit until you say so.

## Agent behaviour rules (Karpathy-style)
- Think before coding: restate the task and assumptions; ask if the spec is silent.
- Simplicity: smallest change that satisfies the screen; no new abstractions.
- Surgical: edit only what the task touches; match surrounding code.
- Goal-driven: define the check (screenshot match, build green) first, loop until it passes, report what was and wasn't verified.
