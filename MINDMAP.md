# World Tycoon: Codebase Architecture & Mindmap

- **Match presentation** — [Start and Resume preview](world-tycoon/match-opening.html) uses [MatchOpening.svelte](world-tycoon/src/svelte/previews/MatchOpening.svelte) and [shared fade](world-tycoon/src/svelte/lobby/matchOpening.css). Lobby and resume dialog stay inert over the first board render, then the HUD store starts the fade and camera clock. Solo, host, guest and saved games run the same intro after token creation in [engine.js](world-tycoon/src/game/engine.js). [theatre.js](world-tycoon/src/three/theatre.js) drives camera and HUD timing. [matchIntro.js](world-tycoon/src/three/board/matchIntro.js) temporarily poses pieces during rendering. [matchSounds.js](world-tycoon/src/game/audio/sfx/matchSounds.js) preloads Set-the-table.mp3 and Winning-move.mp3 and fades prior effects. Fireworks are silent. Host FULL_STATE_SYNC carries an optional victoryResult with winnerIndex, type, title, desc and teamId for the existing victory dialog. [Transition tests](world-tycoon/test/multiplayer/matchTransitions.test.js) cover presentation and peer synchronization.

Board ownership flags use `BOARD_FLAG_SCALE` (0.89) from `ownershipFlag.js` for both the live placement animation and the on-tile view. Inspector sizing is independent.

- **Board pieces** — [modelParts.js](world-tycoon/src/three/assets/modelParts.js) merges painted geometry for the [World garden](world-tycoon/src/three/assets/parkGarden.js), [tiered fountain](world-tycoon/src/three/assets/parkFountain.js), [Chance deck and treasury](world-tycoon/src/three/assets/specialPieces.js), and [Mount Abu and Sam Dunes](world-tycoon/src/three/assets/rajasthanResorts.js). Board tiles retain their special models on refresh. Upright flyouts keep flat art. Both peers derive side-tile spacing and the raised rear row for five to eight pawns from active seat order in coords.js and tokens.js. [Board piece tests](world-tycoon/test/multiplayer/boardPieces.test.js) cover layout, color and edition changes.
- **Ownership flags and resorts** — [buildings.js](world-tycoon/src/three/assets/buildings.js) supplies the board and city inspector with [crown flags](world-tycoon/src/three/assets/ownershipFlag.js) and [beach resorts](world-tycoon/src/three/assets/resortModel.js). Live flags share one animated cloth geometry. Resorts use teal trim until claimed, then add a pennant and owner or team accents. Both peers render from the existing ownership state. [Asset tests](world-tycoon/test/multiplayer/flagResortAssets.test.js) cover tile fit, color and ownership changes.

- **Classic city buildings** — [buildings.js](world-tycoon/src/three/assets/buildings.js) wraps [propertyModels.js](world-tycoon/src/three/assets/propertyModels.js) for board tiles, city inspection and lobby displays. The four levels are Cottage, flat-roof Villa, clock-tower Manor and Skyscraper. Classic meshes share cached geometry and vertex colors. Smoke and beacon animations remain separate. Custom skins keep their own models. [propertyPreview.test.js](world-tycoon/test/multiplayer/propertyPreview.test.js) checks level separation, tile fit and host/guest refreshes using owner and team colors.

- **Property model preview** — [property-preview.html](world-tycoon/property-preview.html) mounts [Properties.svelte](world-tycoon/src/svelte/previews/Properties.svelte). [propertyScene.js](world-tycoon/src/svelte/previews/propertyScene.js) renders the same models alone or on illustrative Cairo tiles with the eight player themes.

- **Property shortcuts and affordability** — BuyCityModal.svelte accepts Space or Enter for the active buyer. main.js handles Space to roll outside modals. PropertyLandingStrategy.js checks the discounted purchase or first upgrade price before either peer enters MODAL. UpgradeCityModal.svelte shows +2 when the level cap allows it and disables it when cash covers only +1.
- **Fullscreen Escape** — LobbyHeader and TopBar call `toggleGameFullscreen` in `world-tycoon/src/ui/fullscreen.js`. On Windows the game checks Keyboard Lock before entering fullscreen. If rejected (including Vivaldi), `src/svelte/modals/ModalsRoot.svelte` offers F11 or game fullscreen via the local `fullscreenMode` store in `hudStore.js`. Browser fullscreen keeps Escape available to dialogs. `AuctionModal.svelte` shows P alone when the browser reserves Escape. Host and guest choose independently.

> [!NOTE]
> This guide is the official architectural mindmap and quick-reference index for the World Tycoon codebase.
> **Rule**: Always check this file first when navigating the code. Whenever modules or architecture changes happen, update this document immediately.
>
> ### 🛡️ Mandatory Engineering Standards:
> 1. **Always Code in Svelte**: All UI views, screens, HUD overlays, modals, drawers, cards, banners, and tooltips MUST be authored in Svelte 5 (`src/svelte/`). Never write new vanilla JS DOM manipulations, imperative `innerHTML` templates, or manual `document.getElementById` styling hacks.
> 2. **Minimize JS Usage to Absolute Minimum**: Plain JavaScript is strictly restricted to non-DOM core logic: deterministic game rules, state containers, Three.js WebGL rendering pipelines, Web Audio procedural synthesis, and P2P binary networking. All data touching the screen MUST flow through reactive Svelte stores (`modalStore`, `hudStore`, `lobbyStore`, `bannerStore`).
> 3. **Code in Least Code (Extreme Simplicity)**: Write the shortest, cleanest, and most concise implementation possible. Eliminate boilerplate, leverage Svelte declarative bindings (`bind:`, `$state`, `$derived`), eliminate duplicate state, and ruthlessly purge dead code.
> 4. **Multiplayer-First Parity (Mandatory)**: Every feature, mechanic, modal, and state transition MUST be architected, configured, and tested for both Host and Guest perspectives (packet protocol, broadcast relay, execution, and state sync). Zero desyncs.
> 5. **Strict Svelte vs. JS Boundary**: Write **all UI** (screens, HUD, modals, banners, drawers) in **Svelte 5** (`src/svelte/`) driven exclusively by reactive stores (`lobbyStore`, `hudStore`, `modalStore`, `bannerStore`, `debugStore`). Keep **plain JS** (`src/game/`, `src/network/`, `src/three/`) strictly for non-DOM engine rules, persistence, P2P protocol/sync, and Three.js rendering—these modules must only emit state into Svelte stores (no `document.getElementById`, `.innerHTML`, or manual `.classList` UI mutations).
> 6. **Centralized Light & Dark Theme Tokens (`--wt-*` / `.wt-*`)**: Never duplicate `isDarkTheme ? ... : ...` ternaries in new Svelte files. Use the centralized CSS tokens (`--wt-surface`, `--wt-surface-subtle`, `--wt-border`, `--wt-divider`, `--wt-text`, `--wt-text-muted`, `--wt-btn-sec-*`, `--wt-accent-*`) and utility classes (`.wt-modal-card`, `.wt-subtle-row`, `.wt-subtle-card`, `.wt-divider-*`, `.wt-muted`, `.wt-btn-secondary`) in `src/style.css`, which `hudStore` toggles automatically via `body.theme-dark-ui`.

---

## 1. High-Level System Mindmap

During guest recovery, `p2pReconnect.js` advances `p2pState.js`’s recovery generation. `turnCycle.js` and `PropertyLandingStrategy.js` use it to discard stale dice and rent continuations. `engine.js` prepares the recovered turn before applying authoritative balances, positions, auction state and phase.

The minimum-increment auction case in `world-tycoon/test/aiBalanceAndMultiplayer.test.js` injects a fixed roll through `evaluateBotAuctionBid` to keep the assertion deterministic.

Guest recovery keeps the grace timer running through transport open and seat acceptance. `p2pGuest.js` waits for `JOIN_ACCEPTED` before forwarding recovery snapshots. The retry loop preserves the accepted connection while waiting for state. The engine calls `finishGuestReconnect()` in `p2pReconnect.js` after applying fresh state. Timeout and solo takeover detach the guest peer.

Host refresh recovery in `p2pHost.js` restores the latest hosted room’s private seat tokens from tab-scoped `sessionStorage` only when resuming the same active room. Creating a fresh room clears the saved assignments. Tokens stay outside lobby packets and match saves.

Multiplayer reconnects use a room-specific session token in `p2pGuest.js`. `p2pReconnect.js` retries through the same join flow. `p2pHost.js` keeps tokens in a private WeakMap keyed by lobby seat, reserves token-backed seats during play, and checks connection ownership before profile edits. Only the current connection delivers packets. `engine.js` checks snapshot sequence before reconnect and Chance effects. Regression tests live in `test/multiplayer/{p2pHostGuestSync,multiplayerSyncLifecycle}.test.js` and `test/multiplayerAuthorityAndReconnect.test.js` under `world-tycoon`.

Both `vercel.json` and `world-tycoon/vercel.json` apply the same browser protections to host and guest pages. They disable MIME sniffing and referrer disclosure, restrict base URLs to the same origin, and block embedded objects. Keep both configs aligned with `world-tycoon/test/multiplayer/browserHeaders.test.js`.

```mermaid
flowchart TD
    App["World Tycoon App (main.js)"]
    
    subgraph Core ["Core Architecture"]
        Container["Container.js (DI Registry)"]
        EventBus["EventBus.js & Events.js (Pub/Sub)"]
    end

    subgraph State ["Game State & Data"]
        GState["state.js (Central State)"]
        GData["data.js (Tiles, Themes, Constants)"]
        GRules["rules.js (Rent, Monopolies, Bankruptcy)"]
        Economy["economyBoost.js (Match Event, Grants, City Quotes)"]
        GPersist["persistence.js (Storage & Profiles)"]
    end

    subgraph Engine ["Game Engine & Turn Cycle"]
        GEngine["engine.js (Coordinator)"]
        TurnCycle["turnCycle.js (Turn Lifecycle & Watchdogs)"]
        Controllers["controllers/ (Human, AI, Remote)"]
        Strategies["strategies/ (Tile Landings: Property, Tax, Chance, Flight, Festival)"]
        Auctions["auction.js (Bank Auctions and Resort Transfers)"]
    end

    subgraph Graphics ["Three.js 3D Engine"]
        Scene["scene.js & theatre.js"]
        ThreeCore["three/core/ (Camera, Lighting, Input, Frame Pacing)"]
        Board["three/board/ (Tiles, Coordinates, Diorama, Rajasthan)"]
        Pawns["three/pawns/ (Tokens, Movement, Speech)"]
        Assets["three/assets/ (Dice, Buildings, Landmarks, Avatars)"]
        Env["three/environment/ & effects.js (Clouds, Confetti, Fireworks, Balloons)"]
    end

    subgraph Network ["P2P Multiplayer Engine"]
        P2P["p2p.js (Facade)"]
        P2PHost["p2pHost.js (Authoritative Host Logic)"]
        P2PGuest["p2pGuest.js (Guest Sync & Action Queue)"]
        P2PProto["protocol.js (Packet Formats & Message Types)"]
        P2PState["p2pState.js (Room Codes & Peer Connections)"]
    end

    subgraph UI ["User Interface & Modals"]
        UIHUD["ui/hud/ (Cards, Controls, Status Pills)"]
        UIModals["ui/modals/ (Buy, Upgrade, Auction, Chance, Victory)"]
        UISetup["ui/setup/ (Lobby, Match Settings, Customizer)"]
        UIAnim["ui/anim/ (Anime.js Tokens, Transitions & Modals)"]
        SvelteLayer["svelte/ (Svelte 5 Reactive Overlays & Stores)"]
    end

    subgraph Audio ["Audio Engine"]
        AudioCtx["audio/context.js (Master, Effects and Spatial Audio)"]
        SFX["audio/sfx.js (UI, Board and Event Sounds)"]
        Music["audio/music.js (Adaptive Music and Boost Arrangement)"]
    end

    App --> Core
    App --> State
    App --> Engine
    App --> Graphics
    App --> Network
    App --> UI
    App --> Audio

    Engine --> State
    Engine --> Graphics
    Engine --> Audio
    Engine --> UI
    Network --> State
    Network --> Engine
    TurnCycle --> Economy
    Economy --> GPersist
    Economy --> Music
    Economy --> SvelteLayer
```

---

## 2. Directory & Module Navigation

### 2.1 Core Orchestration & State
- [`world-tycoon/src/main.js`](world-tycoon/src/main.js): App bootstrap, event wiring, canvas initialization, and lifecycle coordination.
- [`world-tycoon/src/core/Container.js`](world-tycoon/src/core/Container.js): Lightweight dependency injection container.
- [`world-tycoon/src/core/EventBus.js`](world-tycoon/src/core/EventBus.js): Central publish-subscribe message broker.
- [`world-tycoon/src/core/Events.js`](world-tycoon/src/core/Events.js): Global event name constants (`TURN_START`, `TILE_LANDED`, `DICE_ROLLED`, `MONOPOLY_TRIGGERED`).
- [`world-tycoon/src/game/state.js`](world-tycoon/src/game/state.js): Primary source of truth (`gameState`, `matchSettings`, `debugState`, `cycleGameSpeed`).
- [`world-tycoon/src/game/data.js`](world-tycoon/src/game/data.js): Tile metadata for World and Rajasthan boards, avatar definitions, color groups, and Chance tables.
  - **Rajasthan Edition Rebalancing & Cultural Polish**:
    - Rebalanced all 22 cities and 2 resorts by real-world economic prominence, tourism prestige, and metropolitan GDP (Jaipur & Udaipur at Dark Blue $540k-$600k; Jodhpur, Amer & Neemrana at Green $450k-$480k; Kota & Ajmer elevated to Yellow $400k; Pali moved from $450k to Pink $260k; Rawatbhata at Light Blue $190k; Bharatpur & Alwar at Brown $120k-$140k).
    - Monotonic price progression strictly maintained across all 8 color sets.
    - Added rich cultural subtitles to every tile for Inspector dossiers and hover tooltips.
    - Updated corner tiles (`DESERT JAIL` on tile 8, `PUSHKAR FAIR` on tile 16, `ROYAL EXPRESS` on tile 24, and `ROYAL TAX` on tile 29).
    - Customized `RAJASTHAN_CHANCE_WHEEL_PRIZES` with the 7 distinctive Royal Fortune Cards: Amber Fort Vault (+$400K cash), Pushkar Fair Caravan (move to Tile 16, collect pot & trigger 2x rent boost), Heritage Trust Audit (-$200K tax into festival pool), Maharaja's Royal Architect (free Haveli house upgrade or $250K fallback grant), Thar Desert Sandstorm (Desert Jail detainment), Palace on Wheels Express (move to START for +$350K salary), and Magic Carpet Ride (`random_move` teleport to any random board tile; World edition adds Mystery Warp `random_move`).
    - Edition-aware Chance deck UI in `ChanceWheelModal.svelte` with `ROYAL FORTUNE DECK` header, crown crest, and royal decree buttons.
- [`world-tycoon/src/game/matchStats.js`](world-tycoon/src/game/matchStats.js): Per-match stat tracker (`buyouts`, `rentPaid`, `highestAuctionWin`, `auctionBluffs`) powering post-match Awards & Roasts badges on `VictoryModal.svelte`.
- [`world-tycoon/src/game/rules.js`](world-tycoon/src/game/rules.js): Business rules for rent multipliers, full color group detection (`ownsFullColorGroup`), near-monopoly threat detection (`checkNearMonopolyGroup`), side monopolies, debt liquidation, and buyout immunity (`isPropertyBuyoutImmune`).
- **Pacing & Hostile Takeover Balance Overhaul (4–5 Player Tuning)**:
  - **Bank Acquisition Tax (30% Sink)**: Hostile buyouts cost `2x base + houses`. Seller receives `1.4x base + houses`, while `0.6x base` (30% of base buyout fee) is burned directly as a municipal tax to curb inflation.
  - **2-Takeover Hard Cap (Protected Landmarks)**: Each property tracks `takeoverCount`. On the 2nd buyout, the property converts into a permanent Protected Landmark (`takeoverCount >= 2`) with buyout immunity, preventing endless cycling.
  - **Multi-House Construction (+2 Levels)**: Players and AI bots can upgrade up to 2 levels in a single visit if cash permits, accelerating properties to Level 4 (Skyscrapers) for natural immunity.
  - **Tuned Match Economy**: 4–5 player starting cash defaults to $1.5M (2–3 players keep $2M); passing START salary tuned to $250k and landing super bonus to $350k.
- **Team Mode (2v2, 3v3 and 4v4)**:
  - [`world-tycoon/src/game/data.js`](world-tycoon/src/game/data.js): `TEAM_META` metadata defining Team Red (`#ef4444`) and Team Blue (`#3b82f6`).
  - [`world-tycoon/src/game/rules.js`](world-tycoon/src/game/rules.js): `isTeammate`, `getTeamMembers`, `calculateTeamNetWorth`, `validateTeamModeBalance` (balanced 2v2, 3v3, or 4v4 pre-start validation), team-aware `ownsFullColorGroup` (shared color groups across allies), `calculateTileRent` ($0 partner rent immunity), and victory evaluator (`quad_monopoly` with 4 required color groups, team line monopoly, team bankruptcy elimination).
  - [`world-tycoon/src/game/engine/strategies/PropertyLandingStrategy.js`](world-tycoon/src/game/engine/strategies/PropertyLandingStrategy.js): Teammate property handling ($0 rent, partner house building, hostile buyout immunity) and ally rent debt bailout support.
  - [`world-tycoon/src/game/state.js`](world-tycoon/src/game/state.js): `matchSettings.teamMode`, `player.teamId`, automatic assignment of team colors (`#ef4444` / `0xef4444` and `#3b82f6` / `0x3b82f6`) in `resetGameStateForNewMatch`, and syncing `PLAYER_THEMES` so tile flags and houses reflect team colors.
  - [`world-tycoon/src/ui/setup/matchSettingsUI.js`](world-tycoon/src/ui/setup/matchSettingsUI.js) & [`world-tycoon/src/svelte/lobby/MatchSettingsPanel.svelte`](world-tycoon/src/svelte/lobby/MatchSettingsPanel.svelte): `[ 👑 Solo FFA ]` vs `[ 🤝 Team Mode ]` match configuration selector with automatic team color propagation.
  - [`world-tycoon/src/ui/setup/playerCards.js`](world-tycoon/src/ui/setup/playerCards.js) & [`world-tycoon/src/svelte/lobby/PlayerSetupCards.svelte`](world-tycoon/src/svelte/lobby/PlayerSetupCards.svelte): Pure `lobbyStore` roster state sync (legacy HTML string builder removed); `PlayerSetupCards.svelte` and `HeroPreview.svelte` render all lobby cards, team toggle pills (`[ 🔴 RED ]` / `[ 🔵 BLUE ]`), and hero archetype controls declaratively.
  - [`world-tycoon/src/svelte/lobby/HeroPreview.svelte`](world-tycoon/src/svelte/lobby/HeroPreview.svelte): Dynamic color palette suppression in Team Mode (`{#if !state.isTeamMode}`), replaced by an active `🔴 TEAM RED` or `🔵 TEAM BLUE` badge pill, and blocking individual color swaps in `playerCustomization.js`.
  - [`world-tycoon/src/three/assets/avatars.js`](world-tycoon/src/three/assets/avatars.js): Strict Red and Blue 3D figurine generation in Team Mode (`charColor` 0xef4444 vs 0x3b82f6 on suit, lapels, sleeves, night aura, and pedestal glow ring), while preserving distinct archetype headwear and glasses for individual player identification.
  - [`world-tycoon/src/ui/hud/cards.js`](world-tycoon/src/ui/hud/cards.js) & [`world-tycoon/src/svelte/hud/PlayerCards.svelte`](world-tycoon/src/svelte/hud/PlayerCards.svelte): Spatial team HUD grouping local team players strictly on left column and opponent team players on right column, uniform Red (`#ef4444`) card theme for Team Red and Blue (`#3b82f6`) card theme for Team Blue, `🤝 ALLY` partner badge, and dynamic Team Net Worth pills with unclipped numeric metrics.
  - [`world-tycoon/test/teamMode.test.js`](world-tycoon/test/teamMode.test.js): Comprehensive unit test suite covering team detection, net worth, rent immunity, shared monopolies, quad monopoly win, 5-player balancing, unbalanced distribution rejection, uniform HUD team colors, color select locking, and 3D pawn team materials.
- **Resort sets** pair Bali with Riviera and Mount Abu with Sam Dunes. Owned resorts transfer through public auctions and are immune to hostile buyouts. Completing the pair enables the higher resort rent tier, including shared ownership in Team Mode.

#### Economy Boost

- [`economyBoost.js`](world-tycoon/src/game/economyBoost.js) schedules a single optional event per match. The 15-, 30-, 45-, 60-, and 75-minute modes draw a hidden trigger from 35% to 55% elapsed and start at the first eligible round boundary. Untimed engine configurations use round 4, 5, or 6.
- During the two active rounds, each scheduled player turn receives a $100K grant once per player per round. `quoteCityPrice` applies an unlimited 20% discount to direct city purchases and all city upgrade levels. Rent, deed valuation, resorts, auctions, and buyouts use their usual rules.
- [`turnCycle.js`](world-tycoon/src/game/engine/turnCycle.js) advances the boost on the host or in local play. [`persistence.js`](world-tycoon/src/game/persistence.js) saves the trigger and grant record. [`p2pHost.js`](world-tycoon/src/network/p2pHost.js) shares the active phase and validates guest quotes during boost-enabled matches.
- [`MatchSettingsPanel.svelte`](world-tycoon/src/svelte/lobby/MatchSettingsPanel.svelte) offers the lobby toggle, off by default. [`TopBar.svelte`](world-tycoon/src/svelte/hud/TopBar.svelte) shows the announcement and countdown beside the clock, and the buy, upgrade, and inspector views show the savings. [`DebugDrawer.svelte`](world-tycoon/src/svelte/debug/DebugDrawer.svelte) can start or end the boost in a test match.
- [`economyBoost.test.js`](world-tycoon/test/economyBoost.test.js) checks the trigger windows, grant deduplication after reload, expiry, and quoted prices.

---

### 2.2 Turn Cycle & Landing Strategies
The turn cycle and tile interactions follow the Strategy and Factory patterns:

Normal rolls use independent dice. Island rolls use a 20% doubles chance. Bot property decisions use [`aiPropertyDecisions.js`](world-tycoon/src/game/engine/strategies/aiPropertyDecisions.js) for cash reserves, color-set opportunities, and shared Economy Boost pricing.

```mermaid
flowchart LR
    Roll["Roll Dice"] --> Move["Pathfinding Movement"]
    Move --> Dispatcher["TileLandingRegistry.js"]
    
    Dispatcher --> SProp["PropertyLandingStrategy.js"]
    Dispatcher --> STax["TaxLandingStrategy.js"]
    Dispatcher --> SChance["ChanceLandingStrategy.js"]
    Dispatcher --> SAirport["AirportLandingStrategy.js"]
    Dispatcher --> SFest["FestivalLandingStrategy.js"]
    Dispatcher --> SStart["StartLandingStrategy.js"]
    Dispatcher --> SIsl["IslandLandingStrategy.js"]

    SProp --> Modal["Open Interactive Modal"]
    STax --> Deduct["Apply Tax & Pot"]
    SChance --> Wheel["Trigger Fortune Wheel"]
    SAirport --> Tour["Choose Destination Flight"]
    SFest --> Boost["Double City Rent"]
    
    Modal --> EndTurn["turnCycle.js (advanceTurn)"]
    Deduct --> EndTurn
    Wheel --> EndTurn
    Tour --> EndTurn
    Boost --> EndTurn
```

- [`world-tycoon/src/game/engine.js`](world-tycoon/src/game/engine.js): Coordinates turn transitions and state validation; restores active `auction` state and maintains `gameState.phase = 'AUCTION'` on guest peers during `FULL_STATE_SYNC` without triggering unintended turn advancements.
- [`world-tycoon/src/game/engine/turnCycle.js`](world-tycoon/src/game/engine/turnCycle.js): Turn timer watchdog, double rolls, and host-authoritative handoffs after a 500 ms pause or a longer celebration. Includes phase guards (`AUCTION`, `VICTORY`), and game-over checks.
- [`world-tycoon/src/game/engine/auction.js`](world-tycoon/src/game/engine/auction.js): Sold property public auction engine with dynamic 3-option bidding increments, 5-second countdown timer reset on bid, sequential queue management for liquidated properties, delegated dynamic AI heuristics in [`aiAuctionDecisions.js`](world-tycoon/src/game/engine/strategies/aiAuctionDecisions.js) (per-match randomized archetypes, 3-tier jump bidding, bluff price-pushing, win-condition all-ins, Team Mode ally protection, snap/snipe reaction delays), full turn-phase synchronization (`gameState.phase = 'AUCTION'`), background timer suppression (`cancelAllGameTimers`, `clearAuctionTimers`), early conclusion detection when non-leading bidders pass, instant `displayedCash` HUD reflection, host-authoritative multiplayer orchestration (`applyAuctionStartFromHost`, `applyAuctionBidFromHost`, `applyAuctionConcludeFromHost`), and P2P synchronization.
- [`world-tycoon/src/game/engine/landings.js`](world-tycoon/src/game/engine/landings.js): High-level landing dispatcher.
- [`world-tycoon/src/game/engine/strategies/ITileLandingStrategy.js`](world-tycoon/src/game/engine/strategies/ITileLandingStrategy.js): Base strategy interface.
- [`world-tycoon/src/game/engine/strategies/PropertyLandingStrategy.js`](world-tycoon/src/game/engine/strategies/PropertyLandingStrategy.js): Handles buy, buyout, upgrade, rent transfers, and multiplayer rent debt liquidation synchronization (`ACTION_RENT_DEBT`, `ACTION_SELL_CITY_FOR_RENT`, `ACTION_SETTLE_RENT`, `ACTION_UPGRADE_CITY`, `ACTION_BANKRUPTCY`) with single-authority landing cash mutations (`isResponsibleForLandingMutation` in `p2pState.js`), `clearRentDebtWatchdog()` for host AFK safety fallback, AI heuristics delegated to [`aiPropertyDecisions.js`](world-tycoon/src/game/engine/strategies/aiPropertyDecisions.js), and shared auction scheduling (`scheduleSoldPropertiesAuction` in `auction.js`).
- [`world-tycoon/src/game/engine/strategies/TaxLandingStrategy.js`](world-tycoon/src/game/engine/strategies/TaxLandingStrategy.js): Net-worth and flat tax calculations with property liquidation support (`openSellCitiesModal`) preventing premature bankruptcy and public auction synchronization for AI liquidated properties.
- [`world-tycoon/src/game/engine/strategies/ChanceLandingStrategy.js`](world-tycoon/src/game/engine/strategies/ChanceLandingStrategy.js): Card draws and fortune spins; coordinates synchronized 3D Tarot fan deck sweep and flipped card reveal (`revealChanceWinnerCard`) across all peers, non-destructive `handleRemoteChancePrize` packet handling, instant `displayedCash` HUD reflection, and authoritative host `broadcastFullGameState` state persistence.
- [`world-tycoon/src/game/engine/strategies/AirportLandingStrategy.js`](world-tycoon/src/game/engine/strategies/AirportLandingStrategy.js): World tour and flight mechanics; enforces global `gameState.phase = 'WORLD_TOUR'` across all peers (host and guests), broadcasts authoritative state from Host, isolates interactive flight banner and highlights to the active player, and dismisses deed inspector modals.
- [`world-tycoon/src/game/engine/tileClick.js`](world-tycoon/src/game/engine/tileClick.js): Board tile click delegator routing raycaster events; protects World Tour destination selection and Festival Boost choices with failsafe checks, preventing accidental deed inspector modal opens during flight selection.
- [`world-tycoon/src/game/engine/strategies/FestivalLandingStrategy.js`](world-tycoon/src/game/engine/strategies/FestivalLandingStrategy.js): Festival host selection and rent doubling.

---

### 2.3 Player Controllers (Polymorphic Design)
- [`world-tycoon/src/game/controllers/IPlayerController.js`](world-tycoon/src/game/controllers/IPlayerController.js): Base contract for turn action dispatch.
- [`world-tycoon/src/game/controllers/HumanPlayerController.js`](world-tycoon/src/game/controllers/HumanPlayerController.js): Hooks into DOM HUD buttons and touch inputs.
- [`world-tycoon/src/game/controllers/AIPlayerController.js`](world-tycoon/src/game/controllers/AIPlayerController.js): Bot turn orchestration. Property purchase, upgrade, and buyout decisions use cash reserves and color-set opportunities.
- [`world-tycoon/src/game/controllers/RemotePlayerController.js`](world-tycoon/src/game/controllers/RemotePlayerController.js): Proxies actions over WebRTC from remote players.
- [`world-tycoon/src/game/controllers/PlayerControllerFactory.js`](world-tycoon/src/game/controllers/PlayerControllerFactory.js): Instantiates correct controller based on slot config.

---

### 2.4 Three.js 3D Graphics Engine

```mermaid
flowchart TD
    ThreeRoot["three/scene.js (Canvas & Render Pipeline)"]

    subgraph BoardSub ["Board & Tiles"]
        Coords["board/coords.js (Tile Positions, Footprints, Spacing, Pawn Offsets)"]
        Tiles["board/tiles.js (Mesh Assembly & Dynamic Rectangular Border Frames)"]
        TileCanvas["board/tileCanvas.js (Facade & Emissive Maps)"]
        TileCanvasUtils["board/tiles/canvasUtils.js (Vector Icons, Neon Text, Grids)"]
        CityTileRenderer["board/tiles/cityTileRenderer.js (Hero Rent & City/Resort Renderers)"]
        SpecialTileRenderer["board/tiles/specialTileRenderer.js (Start, Jail, Festival, Airport, Tax, Chance)"]
        Skins["board/skins.js (Material & Mesh Switcher)"]
        SkinTextures["board/skinTextures.js (Procedural Wood, Cyberpunk, Marble Textures)"]
        Rajasthan["board/rajasthan/ (Haveli, Palace, Desert Assets)"]
    end

    subgraph CoreSub ["Core 3D Engine"]
        Camera["core/camera.js (Cinematics & Focus Controls)"]
        Lighting["core/lighting/ (Themes: Day, Sunset, Night)"]
        Input["core/input.js (Raycasting & Board Clicks)"]
        Loop["core/loop.js (60 FPS Update & Animation Loop)"]
    end

    subgraph PawnsSub ["Tokens & Pawns"]
        Tokens["pawns/tokens.js (3D Character Meshes & Hats)"]
        Movement["pawns/movement.js (Curved Arc Board Walking)"]
        Speech["pawns/speech.js (In-World Thought & Speech Bubbles)"]
    end

    subgraph AssetsSub ["Assets & Effects"]
        Dice["assets/dice.js (Physically Animated Rolling Dice)"]
        Buildings["assets/buildings.js (Houses, Hotels, Landmarks)"]
        Effects["effects.js (Confetti Cannons, Fireworks, Sparks)"]
    end

    ThreeRoot --> BoardSub
    ThreeRoot --> CoreSub
    ThreeRoot --> PawnsSub
    ThreeRoot --> AssetsSub
```

- [`world-tycoon/src/three/scene.js`](world-tycoon/src/three/scene.js): Scene management, renderer initialization, shadow map configuration, and unified facade re-exporting `setEmpireSpotlight`.
- [`world-tycoon/src/three/stages/lobbyStage.js`](world-tycoon/src/three/stages/lobbyStage.js): Executive 3D Hero stage for title and setup screens: architectural marble & brushed brass plinth, studio three-point lighting (key, fill, rim), gold bullion stacks, precision dice, dynamic spinning turntable, and real-time custom avatar synchronization.
- [`world-tycoon/src/three/board/coords.js`](world-tycoon/src/three/board/coords.js) lays out 3.50 × 3.50 corner tiles and 2.96 × 3.60 side tiles with equal 0.1225-unit gaps along the loop. Tile meshes, pawn routes and highlights share these positions. [`lamps.js`](world-tycoon/src/three/core/lighting/lamps.js) keeps ten lamps around the garden and street, with the tile approaches clear.
- [`world-tycoon/src/three/board/tiles/cityTileRenderer.js`](world-tycoon/src/three/board/tiles/cityTileRenderer.js): 2D Canvas tile texture rendering for cities and resorts with bold Hero Rent numerals (148px), uncluttered deed hierarchy, soft seafoam/sand gradient, expanded top district color header band (`y=28..108` clear of 3D rim/buildings) + bottom district color footer bar (`y=464..482` for 360° visibility), solid faces using player or team color, high-contrast rent text, and a distinct `🎪 2× FESTIVAL` capsule badge + gold rent hero for festival-boosted properties via `drawFestivalBadge`.
- [`world-tycoon/src/three/board/tileCanvas.js`](world-tycoon/src/three/board/tileCanvas.js): Single-source-of-truth 2D tile canvas texture generator, eliminating dual-map emissive font offsets and text doubling glitches, with edge-to-edge owner-color faces on cities and resorts in every lighting mode, original district bands, a 9-stop Gaussian elliptical white halo (`drawRentFade`) behind owned rent, and gold Festival accents. Host and guest render from shared property ownership and player or team colors.
- [`world-tycoon/src/three/board/tiles.js`](world-tycoon/src/three/board/tiles.js): 3D board tile blocks with dynamic rectangular frame geometry (`geoW x geoD`), architectural building placement pushed back to outer margin (`z = -1.35` for flags, cottages, skyscrapers, and dedicated resort beach cabanas with palms & sun parasols), clean proportional footprint, cached 3D wrapped district side ribbons on unowned city/resort blocks (`applySideFaceMaterials`), luxury owner-tinted 3D border frames with dynamic amber gold emissive boost for festival host cities, local player signature rim glow, and `refreshTileAndGroup()` for updating sibling 2x monopoly rent textures on ownership changes.
- [`world-tycoon/src/three/board/highlights.js`](world-tycoon/src/three/board/highlights.js): Highlight rings, runway targeting beacons, monopoly set halos (`setMonopolyTileHighlights`, `clearMonopolyTileHighlights`), threat beacons (`setMonopolyThreatBeacon`), and facade re-exporting `setEmpireSpotlight` from [`empireSpotlight.js`](world-tycoon/src/three/board/empireSpotlight.js) (3D Empire Spotlight illuminating territories via glowing border frames and floor ground light pools without intrusive floating rings).
- [`world-tycoon/src/three/theatre.js`](world-tycoon/src/three/theatre.js): Cinematic camera choreography (Intro fly-in, victory orbit, hostile buyout focus, and monopoly threat glide) with zero board-spinning azimuth disturbance, smooth property glide (gentle 1.55x zoom), authentic 3D board tile flight launch (`flyingThreatCard.js`), `cancelActiveCutscene`, and deterministic isometric camera reset `(0, 0, 0, zoom = 1.0)`.
- [`world-tycoon/src/three/board/flyingThreatCard.js`](world-tycoon/src/three/board/flyingThreatCard.js): Authentic 3D board tile cinematic flight for Monopoly Threat: physically vacates the board slot so only the authentic tile is visible (zero duplication), generates 100% upright canvas texture (`isUpright = true`), strictly rotation-locks to camera/screen coordinates at all times (never oriented to board side), springs up into clear sky (+3.8 units), hovers for ~2.5s with amber aura and warm point light, swoops cleanly back down into board tile slot, and restores board tile.
- [`world-tycoon/src/three/core/camera.js`](world-tycoon/src/three/core/camera.js): Dynamic camera modes (isometric overview, pawn chase, modal zoom) and quadrant rotation (`rotateBoardLeft`, `rotateBoardRight` in 90° snaps; `resetCameraView` back to home 45° overview).
- [`world-tycoon/src/three/core/input.js`](world-tycoon/src/three/core/input.js): Raycasting, tile clicking, tactile hover lifts, and drag-panning when zoomed. Two fingers pan at any zoom while their distance scales the view proportionally. Compact landscape uses a 1.0× minimum for wheel and pinch zoom. Desktop keeps 0.70×. The initial board point tracks the midpoint within camera bounds. Camera gestures stay local to each peer. Mouse orbit rotation removed in favor of HUD controls pill.
- [`world-tycoon/src/three/core/lighting/themes.js`](world-tycoon/src/three/core/lighting/themes.js): Lighting presets for Day, Sunset, and Cyberpunk/Night.
- [`world-tycoon/src/three/pawns/movement.js`](world-tycoon/src/three/pawns/movement.js): Hop and walk animations around board corners.
- [`world-tycoon/src/three/assets/dice.js`](world-tycoon/src/three/assets/dice.js): 3D dice physics rolling with chamfered pip textures; legacy 2D overlay DOM loops retired.
- [Sakura Court](world-tycoon/src/three/board/sakuraCourt.js) replaces Cyber via board/skins.js (legacy cyberpunk saves resolve to sakura). `skins.js` caches all wood, sakura, and elegant materials and resets tree/fountain meshes across style switches. `effects.js`, `skyDome.js`, and `core/lighting/{themes,anim}.js` provide dedicated `sakura:day`, `sakura:sunset`, and `sakura:night` sky, lobby, and rose-gold lantern palettes (dead `cyberpunk` branches removed). See test/sakuraCourt.test.js for clearance checks.
- [`world-tycoon/src/three/assets/landmarks.js`](world-tycoon/src/three/assets/landmarks.js) keeps stable corner groups for raycasting and presses. Edition changes rebuild their children and dispose the previous meshes. [rajasthanCornerModels.js](world-tycoon/src/three/assets/rajasthanCornerModels.js) places the Royal Gateway, Desert Jail fort, Pushkar tents and Royal Express locomotive along the same shoulders as World Tour. [rajasthanCornerFace.js](world-tycoon/src/three/board/tiles/rajasthanCornerFace.js) paints the matching board faces. Both peers use the synced edition. Upright flyouts retain their original artwork.
- [`world-tycoon/src/three/assets/worldCornerModels.js`](world-tycoon/src/three/assets/worldCornerModels.js) builds the Global Edition's raised Start gate and crossing, Island hut and palms, Festival tent, and World Tour control tower and jet. The models sit on the tile shoulder so pawn positions stay clear. [`worldCornerFace.js`](world-tycoon/src/three/board/tiles/worldCornerFace.js) draws the terrain, title, and tile rules. It paints the Festival path toward the tent entrance and emphasizes the existing 2x multiplier, and paints the World Tour runway beneath the jet. World Tour's model and face both turn toward the Zurich side. Host and guest render from the existing synchronized board edition.
- [`world-tycoon/src/three/board/tiles/specialTileRenderer.js`](world-tycoon/src/three/board/tiles/specialTileRenderer.js): 2D Canvas tile texture rendering for special tiles (Start, Island/Desert Jail, Festival/Pushkar Fair, World Tour/Royal Express, Chance, and Tax) with dynamic edition-aware corner subtitles and vector icons (locomotive, desert fort).
- [`world-tycoon/src/three/board/tiles/canvasUtils.js`](world-tycoon/src/three/board/tiles/canvasUtils.js): Low-level vector paths (`train`, `fort`, `compass`, `palm`, `sparkle`, `airplane`), neon typography, and cadastral grid utilities.
- [`world-tycoon/src/three/board/rajasthan/assembly.js`](world-tycoon/src/three/board/rajasthan/assembly.js): Rajasthan court with a sandstone citadel, rear palm groves, caravan camp and stepwell. [Palace details](world-tycoon/src/three/board/rajasthan/palaceDetails.js) add arched windows, cornices and an entrance stair.

---

### 2.5 Multiplayer & P2P Networking

```mermaid
sequenceDiagram
    autonumber
    actor Host as Host Player
    actor Guest as Guest Player
    
    Host->>Host: Create Room Code (p2pHost.js)
    Guest->>Host: Connect via PeerJS (p2pGuest.js)
    Host-->>Guest: ACK + Full Game State Snapshot
    
    Note over Host,Guest: Gameplay Begins
    
    Guest->>Host: Send ACTION (ROLL, BUY, UPGRADE)
    Host->>Host: Validate Action against Game Rules
    Host->>Host: Mutate State & Update Turn Cycle
    Host-->>Guest: Broadcast Action & State Diff
    Guest->>Guest: Apply Update & Trigger Visuals
```

- [`world-tycoon/src/network/p2p.js`](world-tycoon/src/network/p2p.js): Unified multiplayer API facade.
- [`world-tycoon/src/network/protocol.js`](world-tycoon/src/network/protocol.js): Packet schemas and action constants (`ACTION_RENT_DEBT`, `ACTION_SELL_CITY_FOR_RENT`, `ACTION_SETTLE_RENT`, `ACTION_PAY_RENT`, `ACTION_BANKRUPTCY`, `ACTION_BUYOUT_CITY`, `ACTION_AUCTION_START`, `ACTION_AUCTION_BID`, `ACTION_AUCTION_PASS`, `ACTION_AUCTION_CONCLUDE`, `ACTION_GUEST_TEAM_SELECT`, `ACTION_TEAM_BAILOUT`).
- [`world-tycoon/src/network/p2pHost.js`](world-tycoon/src/network/p2pHost.js): Authoritative host room server, validates turns, broadcasts snapshots with monotonic `turnNumber`, maintains signaling heartbeats (`startHostHeartbeat`), auto-reconnects on tab sleep, validates and relays gameplay actions across connected peers (with host-side validation of `ACTION_AUCTION_BID` and `ACTION_AUCTION_PASS` prior to peer broadcast), includes active auction state in `FULL_STATE_SYNC`, freezes AFK timer during remote rent debt deliberation and auctions, restores `isAI: false` on active game guest re-links, and handles room ID collisions.
- [`world-tycoon/src/network/p2pGuest.js`](world-tycoon/src/network/p2pGuest.js): Client synchronization, remote action dispatch (`ACTION_RENT_DEBT`, `ACTION_PAY_RENT`), protected local hopping phase in `onSyncState` preventing transient snapshots from stomping `MOVING`, monotonic `turnNumber` guard preventing double-advance or turn-skipping, in-game reconnect keeping 3D game canvas active instead of bouncing to lobby, 14-second watchdog connection timeout, progressive handshake status, and fast WebRTC ICE failure detection.
- [`world-tycoon/src/network/p2pState.js`](world-tycoon/src/network/p2pState.js): Connection status, peer references, room metadata, Anycast STUN servers list, Metered enterprise TURN relays (`ICE_SERVERS` with UDP, TCP, and TLS TURNS on ports 80/443), and heartbeat timers.
- [`world-tycoon/src/network/p2pReconnect.js`](world-tycoon/src/network/p2pReconnect.js): Resilient P2P session resurrection (`reconnectHostRoom`), guest 30-second disconnect grace window with live countdown (`startGuestReconnectGracePeriod`), and autonomous AI bot takeover fallback (`convertRemotePlayersToBots`). Freezes turn clocks, timers, rolls, and property actions via `networkState.isReconnecting` to prevent desyncs during peer recovery.
- [`world-tycoon/test/multiplayer/multiplayerSyncLifecycle.test.js`](world-tycoon/test/multiplayer/multiplayerSyncLifecycle.test.js): Comprehensive synchronization test suite covering monotonic `turnNumber` turn transitions, spectator watchdog isolation, hop phase protection, solvent rent synchronization, in-game reconnect state recovery, and buyout watchdog debouncing.

---

### 2.6 User Interface, Modals & HUD

[`LobbyPlayArea.svelte`](world-tycoon/src/svelte/lobby/LobbyPlayArea.svelte) renders the match summary, host and guest start states, and room-code copy action. The lobby and match HUD draw from their Svelte stores across desktop and mobile landscape layouts. [mobileLandscape.css](world-tycoon/src/svelte/lobby/mobileLandscape.css) styles the compact title, player and settings tabs, room sidebar, HUD and match dialogs. HeroPreview mounts LobbyPlayArea in both layouts. Compact guests use LobbyNetworkStatus for invites and stay in the waiting state. Header controls adapt to the available safe width. TopBar uses a two-column utility menu on short displays.
- **Svelte 5 Declarative Architecture (`src/svelte/`) (MANDATORY STANDARD: Always code in Svelte, minimize JS to non-DOM core logic, code in least code)**:
  - **Rule**: Every screen, card, modal, button, and banner is authored in `.svelte`. Zero innerHTML strings, zero direct DOM creation in JS. Svelte reactive stores (`modalStore`, `hudStore`, `lobbyStore`, `bannerStore`) hold the state; Svelte components handle the rendering with minimum code.
  - `stores/hudStore.js`: Central reactive store for turn phases, timer, roll states, game speed, toasts, and audio volume.
  - `stores/bannerStore.js`: Central reactive store for declarative in-game event banners (Player Eliminated, Hostile Takeover, Doubles, Boarding Pass, Monopoly Complete, Monopoly Threat, Rent Transfer Settlement Pill, and GO Salary Burst Banner).
  - `stores/debugStore.js`: Reactive Developer & QA Testing Suite store for forced dice, tile teleports, player finances, event triggers, and automated test scenarios.
  - `stores/modalStore.js`: Reactive state slices for all 20 Svelte game modals with synchronous `isAnyModalOpen` predicate for global hotkey gating (Space to roll; pinned `leaderboard` does not block Space or board clicks); `toggleLeaderboardPin()` controls local per-peer pinning with zero background blur and animated pin icon in `LeaderboardModal.svelte`. A legacy `syncModalDom` bridge remains for visibility and transition compatibility.
  - `stores/lobbyStore.js`: Pre-game match setup and room-status store for player slots, host/peer roles, connection states, match parameters, and selected character data.
  - `hud/`: Svelte HUD components (`TopBar.svelte` with dynamic countdown match clock counting down remaining match time when timed or elapsed time when unlimited, with rose pulse urgency when <= 60s, always-visible `#hud-camera-controls-pill` for Turn Left / Reset Compass / Turn Right, conditional game speed button automatically hidden during multiplayer, `StatusPill.svelte` with reactive `<svelte:window>` Space-to-roll hotkey listener, `PlayerCards.svelte`, `GameHud.svelte`, `GameBanners.svelte`, `FloatingOverlays.svelte`, `EventLogDrawer.svelte`) mounted at `#svelte-hud-mount` with single-source-of-truth declarative DOM, bottom-left live event log drawer and trigger pill (`#hud-bottom-left-container` / `#btn-hud-event-log` leaving player cards and 3D diorama unobstructed when kept permanently open), speech bubbles, tile tooltips, flight/festival banners, and top offset positioning.
  - `debug/`: Pure Svelte 5 Developer & QA Suite (`DebugDrawer.svelte`) mounted at `#svelte-debug-mount`, completely retiring and deleting the 35KB legacy `debugPanelTemplate.js` string template generator.
  - `components/`: Reusable Svelte 5 UI primitives (`ActionChipShell.svelte` encapsulating bottom-center floating chip styling and transitions; `NetWorthChart.svelte` renders the smooth-spline interactive timeline chart with turn scrubber crosshair, area glow, accessible marker shapes, X-axis milestones, and player spotlighting shared by Victory and Leaderboard).
  - `modals/`: Declarative modal views (`ResumeMatchModal.svelte`, `DisconnectNoticeModal.svelte`, `ConfirmExitLobbyModal.svelte`, `ReconnectGraceModal.svelte`, `BuyCityModal.svelte`, `UpgradeCityModal.svelte`, `SellCitiesModal.svelte`, `AuctionModal.svelte`, `RulesModal.svelte`, `VictoryModal.svelte` with compact Option A bento stats & ranked match leaderboard standings, `BuyoutModal.svelte`, `InspectorModal.svelte`, `ChanceWheelModal.svelte`, `FestivalBoostModal.svelte`, `LeaderboardModal.svelte`, `MonopolyCelebrationModal.svelte`, `EditNameModal.svelte`, `ModalsRoot.svelte`) mounted at `#svelte-modals-mount`.
  - `App.svelte`: Root Svelte shell uniting GameHud, ModalsRoot, and DebugDrawer under a single declarative top-level mount.
    - **Session & Network Modals**: Modern spatial glassmorphic modals (`ResumeMatchModal.svelte`, `DisconnectNoticeModal.svelte`, `ConfirmExitLobbyModal.svelte`, `ReconnectGraceModal.svelte`) with dynamic radial halos, zero text truncation, reactive timer chips, and instant solo AI takeover fallbacks.
    - **Competitive & Celebration Modals**: Declarative presentations (`LeaderboardModal.svelte`, `MonopolyCelebrationModal.svelte`) with reactive standings, momentum velocity pills, row-hover trajectory spotlighting, shared Svelte SVG smooth-spline net worth chart (1 snapshot per full round via `next <= prevIdx` + transient live tip, synced over P2P `FULL_STATE_SYNC`), and deed cards. `LeaderboardModal.svelte` is anchored as a bottom-left drawer (`pb-[56px] sm:pb-[64px] items-start justify-end max-h-[calc(100vh-76px)]`) above the `#btn-hud-leaderboard` local standing pill (`#Rank of N • NetWorth` in `EventLogDrawer.svelte`), mutually exclusive with `#event-log-drawer`. `MonopolyCelebrationModal.svelte` is redesigned as a non-blocking Option C Bottom Action Dock (`fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2`) featuring 0% background dimming (3D board and glowing tile rings 100% visible), dual-hue semantic palette (District Accent Hue + Gold Currency Pop over Obsidian glass), zero duplicate microcopy (purged "conquered the set", repeated `/ visit` on deed cards, and redundant dismiss controls), authoritative rule-engine rent calculation (`calculateBaseTileRent`), direct `✕` close button with ESC key listener, and a smooth 4.5s depleting timer bar. Legacy paper ribbon CSS and 85% blackout scrims completely purged.
    - **In-Flow Playfield Action Chips**: Fast-paced routine decisions (`UpgradeCityModal.svelte`, `BuyCityModal.svelte`, `BuyoutModal.svelte`) built on top of the reusable `<ActionChipShell />` component anchored at bottom-center (`fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-[1000]`) with zero full-screen screen dimmers, allowing uninterrupted 3D board visibility, instant 1-click upgrades without redundant prompts, and dedicated high-contrast glowing emerald rent progression capsules (`bg-emerald-950/80 border-emerald-400/60`).
    - **Executive Property Dossier (`InspectorModal.svelte`)**: Sleek dark glassmorphic card (`bg-slate-950/95`) with dynamic atmospheric district gradient glow, spinning 3D diorama canvas, high-contrast ownership strip with owner color tags, telemetry-styled rent progression table with glowing active tier ring, and financial intel (Build Cost; mortgage permanently removed).
    - **Property Level Metadata (`rules.js`)**: Clean Code single-source-of-truth helper (`getPropertyLevelMetadata`) delivering unified labels, icons, and tier badges across inspector cards, portfolios, and HUD dialogs.
    - **Chance Result Toast**: Celebratory fortune wheel payout (`modal-chance-result` in `ChanceWheelModal.svelte`) renders as a compact Option A arcade pill (`fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[1100]`) with instant hero reward recognition, single concise flavor line, and zero boilerplate text slop.
  - `src/ui/setup/lobbyGestures.js` shares primary-pointer horizontal intent between avatar rotation and compact lobby tabs. Local, host and guest use the same 48px swipe threshold and local mobileLobbyTab. Landscape lobbies use compact controls up to 560px high or 1023px wide.
  - `lobby/`: Single authoritative declarative lobby architecture mounted at `#svelte-lobby-mount` via `LobbyScreen.svelte` (orchestrating `LobbyHeader.svelte` with semantic profile button and A2 Royal Navy & Double Dice brand lockup synced with `public/favicon.svg`, `favicon.png`, `apple-touch-icon.png`, and `og-thumbnail.jpg`, `LobbyRoster.svelte` with fixed-height spatial stability, pinned Add/Remove buttons, and Solo `Open Seat` placeholders, `PlayerSetupCards.svelte`, `HeroPreview.svelte` with 24px color swatches, `MatchSettingsPanel.svelte` with consolidated single-source-of-truth room status & accessible steppers, `MultiplayerPortal.svelte`, and `LobbyNetworkStatus.svelte`), completely retiring the 23.7KB legacy `landing-screen.html` template and eliminating all 8 fragmented slot mounts in `main.js`.
- **HUD Controllers**:
  - [`world-tycoon/src/ui/hud/controls.js`](world-tycoon/src/ui/hud/controls.js): Roll button, fast-forward toggle (enforces 1x real-time lock in multiplayer), turn controls, and lock-toasts update `hudStore`; includes `revealGameHud()` and `hideGameHud()` lifecycle controllers.
  - [`world-tycoon/src/ui/hud/cards.js`](world-tycoon/src/ui/hud/cards.js): Builds player HUD view data with instant cash reflection (`displayedCash` kept strictly synchronized with authoritative `player.cash` on every mutation, immediate reactive updates to `hudStore`, and green/red cash pulse feedback via `spawnFloatingCashOnHUD`); `PlayerCards.svelte` owns card markup and updates with interactive empire spotlighting (`setEmpireSpotlight`), exact Concept C Dynamic Arcade Pass split-deck architecture (`.hud-ticket-c`), 64px protruding avatar coin medallion pinned strictly in foreground (`z-index: 40`) with 3.5px white border rim and 50px recessed `.avatar-inner` (`.clay-avatar`) aperture floating over background ticket body (`z-index: 10`, dynamic content-wrapping `width: fit-content !important; min-width: 140px; max-width: 320px;` expanding dynamically to wrap player names without fixed-width caps or truncation, 18px coin indent, borderless flat-corner docking edge `border-left: none` / `border-right: none` completely preventing border clipping or coinciding outline cuts, circular jail bars strictly encapsulated within avatar coin frame via `.avatar-frame::after` and spring-scale animation in `jail.js` with loose DOM card bars suppressed, 90px/96px top bar clearance, and 18px inter-card gap), smooth 60 FPS / 30 FPS 3D avatar animation in `tokens.js` without low-FPS throttling, soft ambient spotlight halo (retiring ugly rectangular bounding box), high-contrast white economy cash shelf with bold `$1.84M` brand font and unboxed `💵` banknote icon, bilateral left/right column mirroring, and synchronized `#fde047` gold halo aura on active turn with animated `TURN` badge.
  - [`world-tycoon/src/ui/hud/statusPill.js`](world-tycoon/src/ui/hud/statusPill.js): Turn phase notification state and activity-log actions; `StatusPill.svelte` owns the status and toast markup.
- **Modals (Svelte-Driven)**:
  - [`world-tycoon/src/ui/modals/buyCity.js`](world-tycoon/src/ui/modals/buyCity.js): Property purchase prompt (driven by Svelte `BuyCityModal.svelte`) previews current and post-purchase player or team set progress. A completion shows base rent before and after the purchase using the same rent tiers as gameplay.
  - [`world-tycoon/src/ui/modals/buyoutCity.js`](world-tycoon/src/ui/modals/buyoutCity.js): Acquisition buyout of opponent property (driven by Svelte `BuyoutModal.svelte`; features synchronized multi-peer takeover banner, dramatic Web Audio takeover brass/impact SFX, and 1.5s Three.js cinematic camera panning zoom).
  - [`world-tycoon/src/ui/modals/upgradeCity.js`](world-tycoon/src/ui/modals/upgradeCity.js): Constructing villas, hotels, and landmarks (driven by Svelte `UpgradeCityModal.svelte`); features defensive `try...catch` error guarding, affordability gating (skips modal and concludes turn when `player.cash < tile.houseCost`), level 4 Landmark Skyscraper cheer portraits, reliable multi-peer `ACTION_UPGRADE_CITY` packet broadcasting, ally property investment in Team Mode (deducts upgrade funds from the visiting player's bank while preserving ally ownership, displaying `🤝 Ally's City` pill), strict success guarding preventing false animations when funds are insufficient, and real-time synchronized 3D gold coin showers, board shockwaves, and Landmark cinematic reveals across all multiplayer peers via `engine.js`'s `onUpgradeCity`.
  - [`world-tycoon/src/ui/modals/sellRent.js`](world-tycoon/src/ui/modals/sellRent.js): Liquidating cities to satisfy rent debts or tax/fine deficits, with multi-peer debt phase synchronizer, bank debtor support, timer freeze locks (`cancelAllGameTimers`, `clearAuctionTimers`), and non-blackout spatial bottom liquidation dock leaving 3D board 100% visible (driven by Svelte `SellCitiesModal.svelte`).
  - [`world-tycoon/src/game/engine/auction.js`](world-tycoon/src/game/engine/auction.js): Sold property public auction engine with dynamic 3-option bidding increments, 5-second countdown timer reset on bid, sequential queue management for liquidated properties, AI bot valuation, and P2P synchronization (driven by Svelte `AuctionModal.svelte` floating action chip with amber gradient `from-amber-500 to-amber-700`).
  - [`world-tycoon/src/ui/modals/inspector.js`](world-tycoon/src/ui/modals/inspector.js): Property inspection view (driven by Svelte `InspectorModal.svelte` with dynamic district ambient glow, 3D rotating diorama preview, structured rent progression schedule with resort tiers derived from shared set ownership, real-time upgrade/downgrade actions, and declarative dataflow via `buildInspectorSliceData`; Level 4 Skyscraper Landmark upgrade logs landmark milestones).
  - [`world-tycoon/src/ui/modals/system.js`](world-tycoon/src/ui/modals/system.js): Official game rules and help guide (driven by Svelte `RulesModal.svelte`).
  - [`world-tycoon/src/ui/modals/victory.js`](world-tycoon/src/ui/modals/victory.js): Match outcome and reward data, rematch actions, and monopoly celebration timing; Svelte owns victory and celebration rendering (`MonopolyCelebrationModal.svelte`). Color group monopoly completion (`checkAndTriggerMonopoly`) and near-monopoly threat detection (`checkAndTriggerMonopolyThreat`) with synchronized multi-peer broadcasts (`ACTION_MONOPOLY`, `ACTION_MONOPOLY_THREAT`), defensive error guarding against gameplay stalls, and 3.5s turn-cycle pacing delays in `turnCycle.js` and `PropertyLandingStrategy.js` ensuring human and bot celebrations play out cleanly across Host and Guest peers before turn advancement.
- **Center Board Diorama**:
  - [Boulevard layouts](world-tycoon/src/three/board/boulevard.js) combine wood and marble scenery with [perimeter roads](world-tycoon/src/three/board/boulevardTexture.js). The diorama caches layouts by style and edition. The console centerpiece selector retains the legacy concepts.
  - [Dice layout](world-tycoon/src/three/board/diceLayout.js) supplies spawn, bounce and landing coordinates to dice.js and physicsEngine.js. Front trays use z = 5.43. Sakura retains z = 3.6.
  - [`world-tycoon/src/ui/modals/chanceWheel.js`](world-tycoon/src/ui/modals/chanceWheel.js): The local engine or multiplayer host schedules a uniform Chance draw 500 ms after landing. The visual position and prize are independent. Existing Chance packets carry a draw ID for the synchronized sweep, reveal and payout. The revealed face sizes to its wrapped content.
  - [`world-tycoon/src/ui/hud/statusPill.js`](world-tycoon/src/ui/hud/statusPill.js): Dynamic turn status banner; strictly nests Island detention bail prompts inside `gameState.phase === 'ROLL'` so newly arrived players cleanly see `Turn ending...` rather than premature bail demands.
  - [`world-tycoon/src/ui/modals/chanceCanvas.js`](world-tycoon/src/ui/modals/chanceCanvas.js): 2D Canvas wheel rendering with right-side-up tangential badge orientation and vector icons.
  - [`world-tycoon/src/ui/modals/festivalBoost.js`](world-tycoon/src/ui/modals/festivalBoost.js): World festival rent boost and 3D breathing highlights (driven by Svelte `FestivalBoostModal.svelte`).
- **Setup & Player Customization**:
  - [`world-tycoon/src/ui/setup/setupRoom.js`](world-tycoon/src/ui/setup/setupRoom.js): Lobby staging, room actions, and P2P connection flow; sends connection text to `lobbyStore`.
  - [`world-tycoon/src/ui/setup/matchSettingsUI.js`](world-tycoon/src/ui/setup/matchSettingsUI.js): Match customization panel and human-only color collision locking.
  - [`world-tycoon/src/ui/setup/playerCustomization.js`](world-tycoon/src/ui/setup/playerCustomization.js): Player color/archetype configuration, Team Mode strict Red (#ef4444) / Blue (#3b82f6) locking, `setLocalPlayerColor` & `setPlayerColor` automatic hex-to-int numeric synchronization (`charColor`), and `ensureBotsHaveUniqueColors()` dynamic bot re-rolling.
  - [`world-tycoon/test/playerColorSync.test.js`](world-tycoon/test/playerColorSync.test.js): Comprehensive test suite verifying player color swatch selection, hex-to-charColor numeric conversion, `resetGameStateForNewMatch` propagation, and 3D avatar pawn suit material color parity.
- **Animation Engine (`src/ui/anim/` & `src/svelte/utils/motion.js`)**:
  - [`world-tycoon/src/ui/anim/tokens.js`](world-tycoon/src/ui/anim/tokens.js): Shared JS/Anime.js/Svelte motion tokens (`MOTION_DURATION`, `MOTION_EASING`, `isReducedMotion`).
  - [`world-tycoon/src/svelte/utils/motion.js`](world-tycoon/src/svelte/utils/motion.js): Reduced-motion-safe Svelte transition wrappers (`safeFade`, `safeFly`, `safeScale`).
  - [`world-tycoon/src/ui/anim/events.js`](world-tycoon/src/ui/anim/events.js): Animation facade routing events to specialized submodules.
  - [`world-tycoon/src/ui/anim/banners.js`](world-tycoon/src/ui/anim/banners.js): Doubles comic banners, boarding pass zooms, hostile takeover stamps, player elimination banners, Monopoly Threat alert banners (`animateMonopolyThreatBannerEntrance`), and World Festival 2× Rent Grand Hero banners (`#festival-hero-banner`) paired with 3D property cinematic glide (`playFestivalCinematicFocus`) in `theatre.js`, dispatched cleanly to reactive Svelte `bannerStore` (`GameBanners.svelte`) with safe `isSvelteMounted()` guard preventing leaked raw body elements.
  - [`world-tycoon/src/ui/anim/lobby.js`](world-tycoon/src/ui/anim/lobby.js): Staggered arcade entrance choreography (`animateLobbyEntrance`), team pill toggle spring animation (`animateTeamPillToggle`), and player slot radar insertion ping (`animatePlayerJoinRadarPing`).
  - [`world-tycoon/src/ui/anim/celebrations.js`](world-tycoon/src/ui/anim/celebrations.js): Victory tally breakdown, festival pot golden rain fountain, and GO salary bill streams.
  - [`world-tycoon/src/ui/anim/jail.js`](world-tycoon/src/ui/anim/jail.js): Island detention iron bars slam and jailbreak scatter animations.
  - [`world-tycoon/src/ui/anim/interactions.js`](world-tycoon/src/ui/anim/interactions.js): Active turn switch spring punch, chance deck FLIP draw, HUD card spring absorb, bankruptcy quake, building upgrade bounce, and dice slingshot pullback.
- **Debug Suite**:
  - [`world-tycoon/src/game/debug.js`](world-tycoon/src/game/debug.js): Debug drawer controller and shortcuts (rendered by [`DebugDrawer.svelte`](world-tycoon/src/svelte/debug/DebugDrawer.svelte)).

---

### 2.7 Audio Subsystem

- [Auction bids](world-tycoon/src/game/engine/auction.js) use one chip tap per accepted bid on both host and guest. Jump bids raise the pitch. The countdown and sale keep their separate gavel cues.

- [`context.js`](world-tycoon/src/game/audio/context.js) manages the shared Web Audio context, retryable gesture unlock, and camera-relative spatial audio. Master, Music, and Effects have independent controls in the match HUD, with saved channel levels.
- [`sfx.js`](world-tycoon/src/game/audio/sfx.js) routes shared host and guest cues through [`tabletop.js`](world-tycoon/src/game/audio/sfx/tabletop.js). It preloads 25 cues from [tabletop.wav](world-tycoon/src/game/audio/sfx/tabletop.wav), a mono 32 kHz recording with 24 Sound effects and the original Kenney CC0 build cue. Bids, raises, wheel ticks, wheel stops and dice impacts have dedicated samples. Takeover, bankruptcy, detention, release and festival retain their procedural sounds. Procedural effects also cover loading failures.
- [`music.js`](world-tycoon/src/game/audio/music.js) loops Roll & Go, Going Twice and Building Boom on the Web Audio clock. Tension switches at 0.55 and returns below 0.40. Synced Economy Boost takes priority. Auction wins duck the music. [Audio tests](world-tycoon/test/audioConsistency.test.js) check playback and transitions.

---

### 2.8 Build Tooling, Deployment & Analytics
- [`world-tycoon/tools/assemble-html.js`](world-tycoon/tools/assemble-html.js): Assembles modal templates into `index.html`.
- [`world-tycoon/tools/build-css.js`](world-tycoon/tools/build-css.js): Fast PostCSS and Tailwind compiler.
- [`vercel.json`](vercel.json) & [`world-tycoon/vercel.json`](world-tycoon/vercel.json): Vercel CI deployment configuration with automated Vite production builds.
- **Vercel Web Analytics (`@vercel/analytics`)**: Integrated into [`world-tycoon/src/main.js`](world-tycoon/src/main.js) via `inject()` and `track()`, capturing real-time page views and semantic game telemetry (`match_started`, `match_victory`) over `eventBus`.
- [`world-tycoon/package.json`](world-tycoon/package.json): NPM run scripts (`test`, `dev`, `build`, `typecheck`).
- [`GAME_SHOWCASE.md`](GAME_SHOWCASE.md): Compact game overview, engineering highlights, and LinkedIn showcase cheat sheet.

---

### 2.9 Visual Polish, Performance Standards & Svelte 5 Architecture (v2.0.0)
- **Rendering performance**:
  - **Display-aware frame pacing**. [`framePacer.js`](world-tycoon/src/three/core/framePacer.js) samples animation-frame intervals and uses a consistent render stride on high-refresh displays. [`loop.js`](world-tycoon/src/three/core/loop.js) passes elapsed time through the camera, tile, building, and physics updates.
  - **Motion-Driven Shadow Map Throttling**: Throttled shadow map passes to 30Hz during token movement, cutting shadow render passes by 50% without perceptual quality loss.
  - **GPU Texture Readback Elimination**: Throttled offscreen WebGL 3D avatar portrait passes from 14 FPS to ~5.5 FPS (180ms idle / 90ms hurt), eliminating synchronous GPU-to-CPU `ctx2d.drawImage` pipeline flushes.
  - **Forward Lighting Optimization**: Reduced dynamic `PointLight` instances from 14 down to 4 (relying on additive bloom sprites, volumetric beams, and ground light pools for ambient streetlamps), slashing WebGL fragment shader lighting calculations by >70%.
  - **Decorative Shadow Caster Culling**: Removed `castShadow = true` from ~50 sub-meshes on ambient road vehicles, relying on crisp planar contact shadows (`underShadow`).
  - **Zero-Allocation Physics & Tile Checks**: Added early-exit sets for tile spring depressions (`activePressTileIds`), skipping 32-tile iteration loops when board tiles are at rest.
- **Atmospheric Sky & Horizon (`src/three/effects.js`, `src/three/environment/clouds.js`)**: Softened radial horizon gradient (`#ffffff` through `#dbeafe` to `#cbd5e1`) and 75% cloud opacity, allowing the 3D diorama board to pop with high contrast.
- **Semantic Single-Hue UI Gradients (`better-colors`)**: Normalized all modal headers, banners, and HUD pills into single-hue ramps: Emerald (`from-emerald-600 to-teal-700`) for empire/cash/festivals, Warm Amber (`from-amber-500 to-amber-700`) for auctions/stars, Deep Sky (`from-sky-600 to-indigo-700`) for rules/world tour, and Rose (`from-rose-600 to-rose-800`) for hostile buyouts/disconnections.
- **Performance-First Solid Glass Surfaces (`fixing-motion-performance`)**: Completely eliminated heavy `backdrop-filter: blur(...)` across all persistent HUD chips, player cards, status pills, and tooltips in [`src/style.css`](world-tycoon/src/style.css) in favor of high-performance solid surfaces (`rgba(255, 255, 255, 0.96-0.98)` and `rgba(15, 23, 42, 0.96)`) with optical borders, preventing GPU fill-rate throttling over the WebGL canvas.
- **Golden Tarot Archway Board Tile (`src/three/board/tiles/specialTileRenderer.js`, `src/game/data.js`)**: Replaced 6-wedge pie wheel on 3D board tile with Option 2 Golden Tarot Archway featuring radiant gold aura, deep cosmic slate body, gilded arch frame, starry constellation points, and prominent 3D metallic `?` crest with '6 FORTUNE CARDS' subtitle.
- **3D Mystery Chance Card Fan Deck Overhaul (`src/svelte/modals/ChanceWheelModal.svelte`, `src/ui/modals/chanceWheel.js`, `src/game/data.js`, `src/game/engine/chance.js`)**: Replaced cramped circular wheel with an authentic tabletop 3D perspective Monopoly Chance card deck matching Option 2 Golden Tarot Archway from the 3D board tile. Features dynamic active edition cards (`activePrizes` / `getActiveChancePrizes`), Deep Midnight Slate (`#090d16`) bodies, double gilded gold archways (`#f59e0b` / `#fde047`), 4 constellation star dots, glowing 3D metallic `?` crests, `FORTUNE` & `• DECK •` typography, warm golden ambient aura, interactive click-to-pick selection (`onPickCard(idx)`), symmetrical circular arc geometry, zero-bleed face mounting, and pure single-hero card reveals (`scale(1.22)`) with zero duplicate banners. Full P2P multiplayer spectator synchronization (`ACTION_CHANCE_SPIN`, `ACTION_CHANCE_PRIZE`), defensive modal closure in `onSyncState` when phase leaves `MODAL`, and procedural audio feedback.
- **High-Readability Horizontal Chance Wheel (`src/ui/modals/chanceCanvas.js`, `src/game/data.js`)**: De-cluttered chance wheel wedges to an alternating luxury palette (`#1e293b` and `#312e81`) with gold rim, placing 100% horizontal, upright white prize cards on every slice so players never have to tilt their heads or read inverted text.
- **Decisive Upgrade City Architecture (`src/ui/modals/upgradeCity.js`, `src/svelte/modals/UpgradeCityModal.svelte`)**: Replaced confusing multi-step alert re-prompts with a prominent high-contrast Treasury card (`YOUR TREASURY`, `UPGRADE COST`, `REMAINING BALANCE`), clear rent leap cards, and decisive one-click upgrade actions that conclude the turn without secondary alert boxes.

---

### 2.10 In-Flow Action Chips, Chance Wheel Retina Physics & Hotkey Hardening (v2.0.1)
- **Reusable Action Chip Shell (`src/svelte/components/ActionChipShell.svelte`, `src/style.css`)**: Built lightweight bottom-center floating chip shell (`fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-[1000]`) with enforced dark slate background (`bg-slate-950/95` and explicit `#modal-*-card` CSS rules) to prevent intrusive white modal overlays and board-blocking dimmers during routine decisions (Buy City, Upgrade City, and Buyout City); includes property group color dots and high-contrast title typography.
- **Space to Roll Hotkey Architecture (`src/svelte/hud/StatusPill.svelte`, `src/main.js`, `src/svelte/stores/modalStore.js`)**: Added global modal state introspection (`isAnyModalOpen()`) and direct window keydown listener in `StatusPill.svelte` to ensure the Space key reliably rolls the dice when the green action button is active, without hotkey dropouts.
- **Chance Wheel 640x640 Retina Resolution & Reactive Multi-Stage Redraw (`src/svelte/modals/ChanceWheelModal.svelte`, `src/ui/modals/chanceCanvas.js`, `src/ui/modals/chanceWheel.js`)**: Aligned canvas element IDs and ticker pins, upgraded internal resolution to native 640x640 Retina canvas with `$effect` multi-stage redraw hook (`bind:this={canvasEl}`, RAF, 40ms, 120ms, 250ms), and unified needle deflection animation to prevent blank unrendered canvases.
- **Option A Punchy Arcade Reward Toast (`src/svelte/modals/ChanceWheelModal.svelte`)**: Streamlined chance card outcomes into a compact top-center arcade pill with high-contrast icon badges, prominent reward values, and clean subtitle descriptions.
- **Compact Bento Victory Screen (`src/svelte/modals/VictoryModal.svelte`)**: Refactored winner celebration into an Option A bento grid with ranked match standings, star reward pill, and SVG net worth timeline.

---

### 2.11 Svelte 5 Store Migration & Multiplayer Resilience
- **Store-Only Network & Setup UI (`src/network/p2pUI.js`, `p2pGuest.js`, `p2pActions.js`, `p2pReconnect.js`, `src/ui/setup/*`, `src/ui/hud/*`, `src/ui/modals/*`)**: Eliminated imperative DOM queries and legacy `innerHTML` fallbacks across network, lobby, HUD, and modal controllers in favor of `lobbyStore.visible`, `hudStore.hudVisible`, `modalStore.victory`, `modalStore.reconnectGrace`, and `modalStore.festivalBoost`.
- **Team Mode Host-Refresh Persistence (`src/game/persistence.js`, `src/network/p2pHost.js`, `src/game/engine.js`, `src/three/core/lighting/*`)**: Persisted `teamMode`, `teamCount`, `monopolySetsToWin`, `lineMonopolyEnabled`, `matchDurationMinutes`, and `lobbyPlayerCount`; preserved `setupPlayers === matchSettings.customPlayers` in-place via `splice`; synced Team Red/Blue colors across `PLAYER_THEMES`, `GUEST_JOIN`, `FULL_STATE_SYNC`, and 3D `resolveOwnerTheme()`.
- **Pushkar Fair / World Festival Chance Sync (`src/game/engine/strategies/FestivalLandingStrategy.js`, `src/game/engine.js`, `src/game/engine/tileClick.js`, `src/three/core/input.js`)**: Set `gameState.phase = 'FESTIVAL_SELECT'` on Host/observers for remote human players, guarded `FESTIVAL_SELECT` against `FULL_STATE_SYNC` clobbering in `onSyncState()`, and added `#festival-select-banner` click/hover failsafes.

### Island detention and Storm Capture
- `world-tycoon/src/game/engine/detention.js` handles Chance, third doubles and direct landings for both editions. Existing Chance and roll packets drive all peers. Pending detention finishes before turn advancement. Rolls capture the doubles streak at dice launch. Multiplayer reroll packets wait for that roll to finish, and same-turn state sync preserves the in-flight streak.
- `world-tycoon/src/three/pawns/stormCapture.js` follows the forward perimeter to tile 8 using World Tour step timing. Passing START during detention grants no salary. Direct landings skip travel.

### Chance flight to World Tour Airport
- The Chance card uses the original step-by-step pawn flight to World Tour Airport. The onward flight after destination selection uses the banking jet and contrail in src/three/pawns/airportJet.js. Both follow the forward route. Only the onward flight awards salary for passing START.
- The Chance arrival in src/game/engine/chanceAirport.js protects the airport approach from premature state sync and defers an early destination packet until arrival.

### Chance reveal preview
- [chance-reveal-preview.html](world-tycoon/chance-reveal-preview.html) uses the live Chance component and animation for Free Upgrade, Royal Haveli, and a long warp result. Local preview controls replay the draw and leave the result visible for inspection.

- [Mobile design preview](world-tycoon/mobile-royal-preview.html) is a standalone offline snapshot of world-tycoon/src/svelte/previews/royal/ (App.svelte, Icon.svelte, stage.js). Sample turns and rooms illustrate the mobile UI. The simplified board is for layout review only.
- [Mobile UI gallery](world-tycoon/mobile-ui-gallery.html) uses Gallery.svelte and galleryScene.js in world-tycoon/src/svelte/previews/royal/ with the existing Three.js board, tile and landmark builders. Only screen navigation is interactive.
- [3D Board Studio](world-tycoon/board-studio.html) compares Azure Marina, Sakura Court and Alpine Lodge with World Tour tiles and pawns. Preview source lives in src/svelte/previews/royal/BoardStudies.svelte and boardStudies.js.
