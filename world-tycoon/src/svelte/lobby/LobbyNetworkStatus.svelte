<script>
  import { lobbyStore } from '../stores/lobbyStore.js';

  let { variant = '' } = $props();

  let state = $state({});
  lobbyStore.subscribe(val => { state = val || {}; });

  function copyInviteLink() { window.copyRoomInviteLink?.(); }
  function copyRoomCode() { window.copyRoomCodeOnly?.(); }
  function leaveRoom() { window.leaveP2PRoom?.(); }
</script>

{#if variant === 'room' && state.isRoomActive}
  <div id="mp-room-capsule" class="w-full rounded-2xl bg-white/95 border-2 border-sky-300 p-2.5 shadow-md flex flex-col items-center gap-2">
    <div class="flex items-center justify-between w-full">
      <div class="flex items-center gap-1.5">
        <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 motion-safe:animate-pulse"></span>
        <span class="text-xs font-black uppercase text-sky-900 tracking-wider">ROOM:</span>
        <strong class="font-mono text-base font-black text-slate-900">{state.roomCode || '----'}</strong>
      </div>
      <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase {state.isHost ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-sky-100 text-sky-800 border border-sky-300'}">
        {state.isHost ? 'HOST' : `PLAYER ${(state.localPlayerIdx || 0) + 1}`}
      </span>
    </div>
    <div class="flex items-center gap-2 w-full">
      <button onclick={copyInviteLink} class="flex-1 py-1.5 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-700 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"><i class="fa-solid fa-link text-xs"></i> Copy Link</button>
      <button onclick={copyRoomCode} class="py-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"><i class="fa-solid fa-copy text-xs"></i> Code</button>
      <button onclick={leaveRoom} class="py-1.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-600 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"><i class="fa-solid fa-arrow-right-from-bracket text-xs"></i> Leave</button>
    </div>
  </div>
{:else if variant === 'badge' && state.isRoomActive}
  <span id="setup-p2p-badge" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black border border-emerald-300"><span class="w-2 h-2 rounded-full bg-emerald-500 motion-safe:animate-pulse"></span><strong>{state.roomCode || '----'}</strong></span>
{:else if variant === 'status'}
  <span id="setup-p2p-status-text" role={state.networkStatusKind === 'error' ? 'alert' : 'status'} aria-live="polite" class="text-xs font-bold {state.networkStatusKind === 'error' ? 'text-rose-600' : 'text-sky-600'}">{state.networkStatus}</span>
{:else if variant === 'portal'}
  <p id="portal-p2p-status-text" role={state.portalStatusKind === 'error' ? 'alert' : 'status'} aria-live="polite" class="text-xs font-bold text-center min-h-[18px] {state.portalStatusKind === 'error' ? 'text-rose-500' : (state.portalStatusKind === 'loading' ? 'text-emerald-600' : 'text-slate-500')}">{state.portalStatus}</p>
{/if}
