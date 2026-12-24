<script>
  import logo from '../lobby/world-tycoon-lobby-logo.svg';
  import cue from '../../game/audio/sfx/Set-the-table.mp3';
  import '../lobby/matchOpening.css';

  const players = ['Naman','Baron','Atlas','Nova','Phoenix'];
  const colors = ['#3283ff','#8bc914','#ff495a','#0cbad5','#25c67b'];
  const cities = ['GO','Paris','Lyon','Nice','✦','Tokyo','Kyoto','Osaka','✈','Delhi','Agra','Jaipur','?','Cairo','Giza','Luxor','⚑','Rome','Pisa','Milan','✦','Perth','Sydney','Darwin','✈','Seoul','Busan','Jeju','?','Lima','Cusco','Tacna'];
  const spaces = cities.map((name,i) => ({
    name, x: i<8?i:i<16?8:i<24?24-i:0, y: i<8?0:i<16?i-8:i<24?8:32-i,
    color:['#ff647f','#ffb442','#8967ec','#279eea','#e95353','#19c7b4','#85bd39','#ec74b9'][i>>2]
  }));
  let saved = $state(false);
  let playing = $state(false);
  let sound;
  let covered = $state(true);
  function openMatch(){
    playing = true;
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }
  function replay(){
    sound.pause();
    covered = true;
    saved = playing = false;
  }
</script>

<audio bind:this={sound} src={cue} preload="auto"></audio>
{#snippet roster()}
  {#each players as name,i}
    <div class="player"><i style:background={colors[i]}></i>{name}{#if i}<small>BOT</small>{/if}<strong>$2M</strong></div>
  {/each}
{/snippet}
<main>
  {#if playing}
    <section aria-label="Board opening">
      <div class="board">
        <div class="felt"></div>
        {#each spaces as s,i}
          <div class="tile" style:left="{s.x*100/9}%" style:top="{s.y*100/9}%" style:--color={s.color}
            style:animation-delay="{160+Math.min(i,32-i)*41}ms">
            <span style:transform="rotate({Math.floor(i/8)*90}deg)">{s.name}</span>
          </div>
        {/each}
        <img src={logo} alt="World Tycoon" />
        {#each ['⚄','⚂'] as face,i}
          <b style:left="{51+i*9}%" style:animation-delay="{1220+i*100}ms">{face}</b>
        {/each}
        {#each players as name,i}
          {@const s = spaces[saved?[2,10,15,22,27][i]:0]}
          <div class="pawn" style:--color={colors[i]} style:left="{(s.x+.5)*100/9+(saved?0:(i%3-1)*3)}%" style:top="{(s.y+.5)*100/9+(saved?0:Math.floor(i/3)*4)}%" style:animation-delay="{1330+i*105}ms"></div>
        {/each}
      </div>
      <aside>{@render roster()}</aside>
      <footer>{saved?'00:16':'00:00'}　·　 NAMAN’S TURN</footer>
      <button class="back" onclick={replay}>↻　Replay</button>
    </section>
  {/if}
  {#if covered}
  <article onanimationend={(e)=>{if(e.target===e.currentTarget) covered=false}} class:match-cover={playing} class:match-leaving={playing} inert={playing}>
    <div class="sky" aria-hidden="true">
      {#each Array(45) as _,i}
        <div style:height="{15+(i*29%43)+18*Math.cos(i)}%"></div>
      {/each}
    </div>
    <img src={logo} alt="World Tycoon" />
    <div class="card">
      <label for="start">{saved?'SAVED SESSION　 /　 00:16':'LOCAL PLAY　 /　 WORLD CITIES'}</label>
      <h1>{saved?'Resume Match?':'Match lobby'}</h1>
      {@render roster()}
      <button id="start" onclick={openMatch}>{saved?'Resume Match':'Start Match'}　▶</button>
      <button class="secondary" onclick={()=> saved=!saved}>{saved?'Back to lobby':'View saved match'}</button>
    </div>
  </article>
  {/if}
</main>
<style>
  :global(body){margin:0;background:#0b1934;font:700 15px system-ui;color:#142443}
  main,article,section{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;overflow:hidden}
  article{background:radial-gradient(ellipse at 50% 120%,#ffbb80,#7963a1 38%,#203968 65%,#09162e)}
  article:before{content:'';position:absolute;inset:0;background:radial-gradient(#fff7 1px,transparent 1.6px) 0 0/87px 99px,radial-gradient(#fff6 1px,transparent 1.5px) 21px 14px/107px 121px}
  .sky{position:absolute;bottom:0;width:100%;height:54%;display:flex;align-items:end;gap:3px}
  .sky div{flex:1;background:repeating-linear-gradient(90deg,#102143 0 6px,transparent 6px 10px),repeating-linear-gradient(#102143 0 7px,#ffda9b77 7px 10px);border-top:4px solid #23385f}
  article img{position:relative;width:min(64vw,32vh,310px);margin-bottom:3vh}
  .card,aside{position:relative;border-radius:24px;background:white;padding:clamp(16px,3vh,28px);box-shadow:0 16px 40px #05153355;width:min(340px,76vw)}
  label,small{color:#008464;font-size:11px;letter-spacing:1px}
  h1{margin:4px 0 2vh;font-size:24px;font-weight:900}
  .player{display:flex;align-items:center;gap:8px;background:#f2f5fa;border-radius:10px;margin:4px 0;padding:clamp(5px,1.25vh,11px);text-transform:uppercase;font-weight:850;font-size:13px}
  i{width:11px;height:11px;border-radius:50%}
  small{color:#79859b;font-size:9px}
  strong{margin-left:auto;color:#008966}
  button,footer{cursor:pointer;border:0;border-radius:28px;font:inherit;color:white;padding:13px 20px;background:linear-gradient(#00ae80,#008766);box-shadow:0 4px #005546,0 8px 14px #13345730}
  button:hover{filter:brightness(1.1)}
  .card button{width:100%;margin-top:2vh}
  .card .secondary{background:none;box-shadow:none;color:#45587b;padding:5px;font-size:13px}
  section{background:radial-gradient(#386786,#132d51 67%,#071733)}
  .board{width:min(64vw,82vh);aspect-ratio:1;position:relative;transform-style:preserve-3d;transform:rotateX(51deg) rotateZ(45deg);animation:fly 1820ms ease-in-out backwards}
  .felt,.tile{position:absolute;inset:-1%;border-radius:5%;background:radial-gradient(#218e91,#096268);box-shadow:0 0 0 5px #fac575,0 0 0 12px #8c5038,10px 10px 0 12px #5e352c,24px 24px 25px 15px #03122d88}
  .felt:after{content:'';position:absolute;inset:15%;border:2px dashed #baffe544;border-radius:6%}
  .tile{inset:auto;width:10.6%;height:10.6%;background:#fff6dc;display:grid;place-items:center;box-shadow:2px 3px #bcae94;font-size:min(1.2vw,1.45vh);animation:drop 760ms ease-in-out backwards}
  .tile span{display:grid;place-items:center;width:100%;height:100%;background:linear-gradient(var(--color) 24%,transparent 24%)}
  .board img{position:absolute;top:29%;left:29%;width:42%;transform:rotateZ(-45deg)}
  b{position:absolute;top:55%;width:9%;aspect-ratio:1;background:white;border-radius:18%;font:normal min(6vw,7.6vh)/1 'Segoe UI Symbol',sans-serif;text-align:center;box-shadow:3px 4px #bcd2df;animation:drop 660ms ease-out backwards}
  .pawn{position:absolute;transform-origin:bottom;transform:translate(-50%,-100%) rotateZ(-45deg) rotateX(-51deg);width:4%;height:8%;background:linear-gradient(90deg,#fff,var(--color) 33%,#152238);border-radius:60% 60% 24% 24%;animation:drop 510ms ease-out backwards}
  .pawn:after{content:'';position:absolute;width:105%;aspect-ratio:1;top:-12%;left:0;border-radius:100%;background:radial-gradient(at 33% 26%,white,var(--color) 33%,#152238)}
  aside,.back,footer{position:absolute;top:3%;left:2%;padding:10px;width:175px;animation:arrive 520ms ease-out 1380ms backwards}
  .back{left:auto;right:2%;width:auto;padding:10px 22px;animation:none}
  footer{top:auto;left:auto;bottom:4%;width:auto;background:#122140;box-shadow:none;padding:14px 25px;cursor:default;animation-delay:2060ms}
  @keyframes fly{from{transform:translateY(12%) rotateX(51deg) rotateZ(27deg) scale(.8)}}
  @keyframes drop{from{transform:translateZ(80px) scale(.001)}}
  @keyframes arrive{from{opacity:0;transform:scale(.95)}}
  @media(max-width:850px){aside{width:135px;padding:4px;border-radius:12px}.player{font-size:11px}aside .player{padding:3px}aside small{display:none}}
  @media(max-height:550px){article img,aside{display:none}.card{padding:12px}.player{padding:3px}h1{font-size:19px}footer{bottom:1%;padding:6px}}
  @media(prefers-reduced-motion:reduce){main *{animation:none!important}.match-cover{visibility:hidden}}
</style>
