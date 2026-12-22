<script>
  import { PLAYER_THEMES } from '../../game/data.js';
  import { propertyScene } from './propertyScene.js';

  const levels = ['Flag','Cottage','Villa','Manor','Skyscraper'];
  const views = ['Flag','Resort','Models','On tile'];
  let player = $state(PLAYER_THEMES[0]);
  let view = $state(window.location.hash === '#resort' ? 'Resort' : 'Flag');
  let owned = $state(true);
  const resort = $derived(view==='Resort');
  const focus = $derived(view==='Flag'||resort);
  const names = $derived(focus ? [resort ? 'Beach resort' : 'Player flag','On the board'] : levels);
  let wind = $state(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let angle = $state(16);
  let tilt = $state(19);
  function setView(next) {
    view = next;
    angle = focus ? 16 : next === 'Models' ? 28 : 18;
    tilt = focus ? 19 : next === 'Models' ? 26 : 48;
  }
</script>

<main style:--owner={player.colorHex}>
  <header>
    <div class="brand">
      <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true" fill="currentColor">
        <path d="M1 30V15l8-4v19zm11 0V6l10-5v29zm13 0V10l9 5v15zM1 32h33v3H1z"/>
      </svg>
      World Tycoon
    </div>
    <div class="switch" role="group" aria-label="View">
      {#each views as option}
        <button aria-pressed={view===option} onclick={()=>setView(option)}>{option}</button>
      {/each}
    </div>
  </header>
  <div class="intro">
    <h1>{resort ? 'Bali resort' : view==='Flag' ? 'Ownership flag' : 'Property levels'}</h1>
    <section aria-label="Player color">
      <div class="owner">Player color <b>{player.name}</b></div>
      <div class="colors">
        {#each PLAYER_THEMES as theme}
          <button aria-label={theme.name} title={theme.name} aria-pressed={player.name===theme.name}
            style:--swatch={theme.colorHex} onclick={()=>{player=theme; owned=true}}></button>
        {/each}
      </div>
    </section>
  </div>
  <div class="gallery" class:focus>
    {#each names as name, index (name)}
      {@const level = focus ? 0 : index}
      {@const tile = view==='On tile' || (focus && index===1)}
      <figure>
        <canvas aria-label={name} use:propertyScene={{level,ownerColor:player.colorHex,angle,tilt:tile && focus ? Math.min(78,tilt+26) : tilt,tile,wind,resort,owned:!resort||owned}}></canvas>
        <figcaption>
          <span>{resort ? (owned ? 'Owned' : 'Unowned') : 'Level '+String(level).padStart(2,'0')}</span>
          <h2>{name}</h2>
        </figcaption>
      </figure>
    {/each}
  </div>
  <footer>
    <label>Rotation <input type="range" min="-180" max="180" bind:value={angle}/><output>{angle}°</output></label>
    <label>Elevation <input type="range" min="10" max="78" bind:value={tilt}/><output>{tilt}°</output></label>
    {#if resort}
      <button class="reset" onclick={()=>owned=!owned}>{owned ? 'Show unowned' : 'Show owned'}</button>
    {:else}
      <button class="reset" onclick={()=>wind=!wind}>{wind ? 'Pause wind' : 'Play wind'}</button>
    {/if}
    <button class="reset" onclick={()=>setView(view)}>↺　Reset view</button>
  </footer>
</main>

<style>
  :global(body){margin:0;background:#f5f4ed;color:#163d39;font:16px 'Segoe UI',system-ui,sans-serif}
  main{max-width:1540px;width:92%;margin:auto;padding:clamp(18px,3vh,38px) 0 32px}
  header,.intro,footer,.brand,.colors,.switch,label,.owner{display:flex;align-items:center}
  header,.intro,.owner{justify-content:space-between}
  header{border-bottom:1px solid #cdd2c6;padding-bottom:20px}
  .brand{font-weight:850;font-size:15px;gap:12px;text-transform:uppercase;letter-spacing:.14em}
  .switch{padding:4px;border-radius:28px;background:#e4e8de}
  button,input{cursor:pointer;color:inherit}
  button{border:0;background:none;font:inherit;font-size:14px;font-weight:650}
  .switch button{border-radius:23px;padding:10px 23px}
  .switch [aria-pressed=true]{background:#184640;color:white;box-shadow:0 2px 4px #17383226}
  .intro{margin:clamp(22px,4vh,54px) 0;gap:18px;flex-wrap:wrap}
  h1,h2{margin:0;font:normal clamp(42px,5.2vw,86px)/1 Georgia,serif;letter-spacing:-.05em}
  .owner{margin:0 4px 8px;font-size:13px;font-weight:600}
  .owner b,figcaption span{font-size:11px;text-transform:uppercase;letter-spacing:.16em;font-weight:800}
  .colors{gap:6px}
  .colors button{width:33px;height:33px;border-radius:50%;border:4px solid #f5f4ed;background:var(--swatch);box-shadow:inset 0 -3px 0 #0001}
  .colors button:hover{transform:translateY(-2px)}
  .colors [aria-pressed=true]{outline:2px solid #173e39}
  .gallery{display:grid;grid-template-columns:repeat(5,1fr);border:1px solid #cbd6cc;border-radius:22px;overflow:hidden;background:linear-gradient(#edf3ed,#dce8df)}
  .gallery.focus{grid-template-columns:repeat(2,1fr)}
  .focus canvas{height:clamp(310px,49vh,42vw)}
  figure{margin:0;min-width:0;position:relative;background:radial-gradient(ellipse at 50% 54%,#fffffb99,transparent 73%)}
  figure+figure{border-left:1px solid #143e361c}
  canvas{display:block;width:100%;height:clamp(280px,43vh,34vw);mask-image:linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)}
  figcaption{text-align:center;padding:0 0 30px}
  figcaption span{display:flex;align-items:center;justify-content:center;gap:9px}
  figcaption span:before,figcaption span:after{content:'';background:var(--owner);height:3px;width:15px;border-radius:2px}
  h2{font-size:clamp(26px,2.45vw,42px);margin-top:8px;letter-spacing:-.034em}
  footer{margin:25px auto 0;gap:clamp(16px,4vw,70px);justify-content:center;flex-wrap:wrap}
  label{gap:14px;font-size:14px;font-weight:600}
  output{font-variant-numeric:tabular-nums;width:40px;font-size:13px;color:#45675f}
  input{width:clamp(115px,13vw,215px);accent-color:#194940}
  .reset{padding:10px 16px;border:1px solid #b5c2b9;border-radius:45px}
  .reset:hover{background:#e1e7dc}
  @media(max-width:960px){
    .gallery{grid-template-columns:repeat(2,1fr)}
    .gallery:not(.focus) figure:first-child{grid-column:1/-1}
    .gallery:not(.focus) figure:nth-child(even){border-left:0}
    .gallery:not(.focus) figure:nth-child(2){border-top:1px solid #143e361c}
    figure:nth-child(n+3){border-top:1px solid #143e361c}
    canvas{height:48vw}
    figcaption{padding-bottom:20px}
  }
  @media(max-width:640px){
    header{gap:9px;flex-wrap:wrap;justify-content:center}
    .focus canvas{height:56vw}
    .brand{font-size:11px;gap:6px;letter-spacing:.08em}
    .switch button{padding:8px 12px;font-size:12px}
    h1{font-size:39px}
    h2{font-size:23px}
    .intro{justify-content:center}
    footer{flex-direction:column}
    input{width:40vw}
    figcaption span{font-size:10px}
    label{width:100%;justify-content:space-between}
  }
</style>
