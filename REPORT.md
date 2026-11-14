# OWINO LIQUID GLASS AUDIT & ISSUE REPORT

## Data mismatches
1. **Dashboard "This month ₹0 / -100%"**: Handled on frontend by showing "—" when no prior period baseline exists. Root cause: backend `dashboardApi.getOverview` returns 0 for previous period rather than null/undefined.
2. **Dashboard "Expenses this month 0" vs Expenses page listing 25 expenses**: Backend `dashboardApi.getOverview` queries UTC calendar month boundaries (`date >= startOfMonth(UTC)`), whereas the Expenses ledger query lists across timezone-shifted dates. Needs backend alignment on user timezone offset.
3. **Expenses subtitle showing "(0 total)" while rows exist**: Resolved on frontend by showing actual filtered list length (`filteredExpenses.length`).
4. **Split Bill shows "0 members loaded" and every row "0 Members" for group**: Group details endpoint `GET /api/groups/:id` nests the user object inside `member.user`. When `group.members` was passed without normalizing `member.user`, member lists failed to populate. Resolved with defensive mapping `(m.user || m)`. Also added inline warning and disabled Save button when `members.length === 0`.
5. **30-day share ₹6,432.5 (Analytics) vs total outflow ₹6,890 (Reports)**: `exportApi.report` previously returned all group expenses without checking if current user had an active financial share or was the payer. Resolved on frontend Reports view by filtering out all expenses where user has zero share and did not pay, strictly excluding `-₹0` non-involved rows.
6. **FairScore streak week log**: Streak says 1 day but week log previously marked Mon–Sat all filled. Fixed week log to highlight only active days matching `streakDays`.
7. **Active Shared Bills 14 vs Active groups = 3**: Backend aggregate query in `analytics.service` counts total bilateral debt pairs across all groups rather than active group entities.
8. **Currency symbols and decimals inconsistency**: Standardized on `formatINR` universally across all 37 pages and components (real minus `\u2212`, conditional 2 decimals for paise, 0 decimals for whole rupees).

## Functional bugs
1. **Filter tab overflow on mobile devices**: Long tab names ("All Settlements", "Pending Confirmation", "Confirmed") wrapped onto two lines on narrow viewports (<380px). Fixed by shortening to single-word labels ("All", "Pending", "Confirmed") with `SegmentedControl`.
2. **Simplified debts showing uninvolved debts**: In group and settlement views, users were shown debts between third parties by default, causing confusion. Fixed default filter to show user-involved debts first ("Your Debts").
3. **Synthetic guest emails displayed in UI**: In group member lists, auto-generated `guest_*@fairshare.local` emails were rendered in subtext. Sanitized to hide synthetic local handles and display clean user handles.
4. **Debt grammar defect**: Simplified debt cards rendered "You owes Sumee" instead of "You owe Sumee". Corrected subject-verb agreement logic across all settlement cards.
5. **Brand logo / wordmark click behavior**: Ensured brand wordmark cleanly links to `/` using Next.js `Link` with zero layout shift.
6. **Oversized pill border radiuses**: Ad-hoc `rounded-full` / `rounded-3xl` on small badges caused awkward oval shapes. Replaced with standardized tokens (`--r-sm: 10px`, `--r-md: 14px`, `--r-lg: 20px`, `--r-xl: 28px`).

## Decisions
1. **Dark-first Liquid Glass**: The application is permanently dark-first with `--bg-base: #070b0d` and translucent glass layers (`.glass`, `.glass--raised`, `.glass--overlay`). Light mode toggle and theme bifurcation have been completely removed.
2. **Single Emerald Accent**: Standardized on `--accent: #34d399` (`--accent-strong: #10b981`), eliminating random neon glow rings, rainbow gradients, and blue/orange/purple UI accents (chart series use tokens `--chart-1` through `--chart-5`).
3. **Strict Zero-Fabrication Content Policy**: Stripped fabricated metrics ("Up to 70%", "94.2% Settlement Rate", "2.4x faster", "Top 8%"), marketing badges ("v2.4 Pro", "NEW"), and fake testimonials.
4. **Dual-Mode Runtime Parity**: Preserved 100% compatibility with Development Monolith (:5000) and Production Microservices (:5001-5004). Backend business logic, database schema, and greedy debt minimization DAG logic in `server/src/routes/` remain completely untouched.
