/**
 * The admin panel page: one self-contained HTML document (no app bundle), styled like
 * ShareAnything's dark theme. All user content is inserted with textContent — never HTML —
 * so nothing people write can run in the admin's browser. The script runs under a CSP nonce.
 */
export function adminPageHtml({ nonce, basePath, enabled }: { nonce: string; basePath: string; enabled: boolean }) {
  const config = JSON.stringify({ api: `${basePath}/api`, enabled }).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0b1016">
<title>Admin · ShareAnything</title>
<link rel="icon" href="/icon.svg">
<style>
:root{
  --bg:#0b1016;--rail:#0f151d;--panel:#131a23;--raise:#19222d;--hover:#1e2834;--line:#222c39;--line-2:#2e3a4a;
  --ink:#e8edf3;--soft:#c3ccd7;--muted:#93a1b1;--faint:#6b7a8c;
  --accent:#ff6a45;--accent-ink:#fff;--accent-soft:rgba(255,106,69,.14);
  --live:#3dd6c1;--live-soft:rgba(61,214,193,.13);
  --danger:#ff7b7b;--danger-line:#5b2c31;--danger-soft:rgba(255,123,123,.1);
  --warn:#f5c451;--warn-soft:rgba(245,196,81,.12);
  --radius:12px;--ease:cubic-bezier(.2,.8,.2,1);
  color-scheme:dark;
}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
::selection{background:var(--accent-soft);color:var(--ink)}
*{scrollbar-width:thin;scrollbar-color:var(--line-2) transparent}
input,textarea{caret-color:var(--accent)}
button,input,textarea{font:inherit;color:inherit}
svg.i{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.hidden{display:none!important}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em}
.muted{color:var(--muted)}
a{color:var(--live);text-underline-offset:3px}

/* buttons */
.btn{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--line-2);background:var(--raise);font-size:13.5px;font-weight:600;cursor:pointer;text-decoration:none;color:var(--ink);white-space:nowrap;touch-action:manipulation;transition:background-color .16s var(--ease),border-color .16s var(--ease),color .16s var(--ease)}
.btn:hover{background:var(--hover);border-color:#3a4859}
.btn:active{transform:translateY(1px)}
.btn svg.i{width:16px;height:16px}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.btn.primary:hover{background:#ff7d5c;border-color:#ff7d5c}
.btn.danger{background:transparent;border-color:var(--danger-line);color:var(--danger)}
.btn.danger:hover{background:var(--danger-soft);border-color:#7a3a40}
.btn.solid-danger{background:#e5484d;border-color:#e5484d;color:#fff}
.btn.solid-danger:hover{background:#f05a5f}
.btn.quiet{background:transparent;border-color:transparent;color:var(--muted)}
.btn.quiet:hover{background:var(--hover);color:var(--ink)}
.btn:disabled{opacity:.45;cursor:default;transform:none}
.icon-btn{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--muted);cursor:pointer;transition:background-color .16s var(--ease),color .16s var(--ease)}
.icon-btn:hover{background:var(--hover);color:var(--ink)}
.icon-btn.danger:hover{background:var(--danger-soft);color:var(--danger)}
:focus-visible{outline:2px solid var(--live);outline-offset:2px}

input[type=text],input[type=password],input[type=search],input:not([type]){width:100%;height:42px;background:var(--bg);border:1px solid var(--line-2);border-radius:10px;padding:0 12px;font-size:15px;outline:none;transition:border-color .16s var(--ease),box-shadow .16s var(--ease)}
input:focus{border-color:var(--live);box-shadow:0 0 0 3px var(--live-soft)}
input::placeholder{color:var(--faint)}
input[type=search]::-webkit-search-cancel-button{filter:invert(.6)}

/* sign in */
.login{min-height:100%;display:grid;place-items:center;padding:24px;background:radial-gradient(900px 500px at 50% -10%,#16202c 0%,transparent 70%)}
.login-card{width:min(390px,100%);background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:30px 28px 24px;box-shadow:0 24px 60px -20px rgba(0,0,0,.6)}
.brand{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:-.01em}
.brand img{width:28px;height:28px;border-radius:7px}
.brand small{font-weight:600;color:var(--muted);font-size:12px;border:1px solid var(--line-2);border-radius:6px;padding:1px 6px;margin-left:2px}
.login h1{font-size:24px;line-height:1.2;margin:22px 0 6px;letter-spacing:-.02em}
.login p{margin:0;color:var(--muted);font-size:14px}
.login form{display:grid;gap:12px;margin-top:22px}
.login .btn{height:44px;justify-content:center;font-size:15px}
.error{color:var(--danger);font-size:13.5px;min-height:1.3em}
.pw{position:relative}
.pw input{padding-right:48px}
.pw input::-ms-reveal,.pw input::-ms-clear{display:none}
.eye{position:absolute;right:5px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--muted);padding:7px;border-radius:8px;display:grid;place-items:center;cursor:pointer}
.eye:hover{color:var(--ink);background:var(--hover)}
.eye[aria-pressed=true]{color:var(--live)}

/* shell */
.app{display:grid;grid-template-columns:232px 1fr;height:100%}
.rail{background:var(--rail);border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0;padding:18px 12px 12px}
.rail .brand{padding:0 8px 18px}
.nav{display:grid;gap:2px}
.nav button{display:flex;align-items:center;gap:10px;width:100%;height:38px;padding:0 10px;border-radius:9px;border:0;background:transparent;color:var(--soft);font-size:14px;font-weight:550;cursor:pointer;text-align:left;transition:background-color .16s var(--ease),color .16s var(--ease)}
.nav button:hover{background:var(--hover);color:var(--ink)}
.nav button[aria-selected=true]{background:var(--raise);color:var(--ink)}
.nav button[aria-selected=true] svg.i{color:var(--accent)}
.nav .count{margin-left:auto;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}
.status{margin:22px 0 0;padding:14px 10px 0;border-top:1px solid var(--line)}
.status h2{font-size:12.5px;font-weight:600;color:var(--muted);margin:0 0 8px}
.status dl{margin:0;display:grid;gap:7px}
.figure{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13.5px}
.figure dt{color:var(--muted)}
.figure dd{margin:0;font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
.figure dd small{display:block;font-weight:400;color:var(--faint);font-size:11.5px}
.figure.live dd{color:var(--live)}
.figure.live dt::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--live);margin-right:7px;vertical-align:2px;box-shadow:0 0 0 3px var(--live-soft)}
.rail-foot{margin-top:auto;display:grid;gap:2px;padding-top:12px}
.rail-foot .btn{justify-content:flex-start;width:100%}
main{min-width:0;min-height:0;display:grid}

/* notes */
.notes{display:grid;grid-template-columns:minmax(300px,380px) 1fr;min-height:0}
.list{border-right:1px solid var(--line);display:grid;grid-template-rows:auto 1fr;min-height:0;background:var(--bg)}
.list-head{padding:18px 14px 10px;display:grid;gap:10px}
.list-head h1{font-size:19px;margin:0 4px;letter-spacing:-.015em;display:flex;align-items:baseline;gap:8px}
.list-head h1 span{font-size:13px;font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}
.search{position:relative}
.search svg.i{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--faint);width:17px;height:17px;pointer-events:none}
.search input{padding-left:36px;height:38px;font-size:14px}
.filters{display:flex;gap:6px}
.filters button{height:28px;padding:0 11px;border-radius:999px;border:1px solid var(--line-2);background:transparent;color:var(--muted);font-size:12.5px;font-weight:550;cursor:pointer}
.filters button:hover{color:var(--ink)}
.filters button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.rows{overflow:auto;padding:2px 8px 14px;min-height:0}
.row{display:grid;grid-template-columns:1fr auto;gap:3px 10px;width:100%;text-align:left;border:1px solid transparent;background:transparent;border-radius:10px;padding:10px 12px;margin-bottom:2px;cursor:pointer;color:inherit;transition:background-color .14s var(--ease)}
.row:hover{background:var(--panel)}
.row[aria-current=true]{background:var(--raise);border-color:var(--line-2)}
.row .title{font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .title.untitled{color:var(--muted);font-weight:500}
.row .time{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums;white-space:nowrap}
.row .meta{grid-column:1/-1;display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;color:var(--muted)}
.row .meta .mono{color:var(--soft)}
.tag{display:inline-flex;align-items:center;gap:4px;font-size:12px}
.tag svg.i{width:14px;height:14px}
.tag.live{color:var(--live)}
.tag.live svg.i{fill:currentColor;stroke:none}
.tag.lock{color:var(--warn)}
.empty-list{padding:28px 14px;color:var(--muted);font-size:14px;text-align:center}
.skeleton{height:62px;border-radius:10px;margin:0 0 6px;background:linear-gradient(90deg,var(--panel) 0%,var(--raise) 50%,var(--panel) 100%);background-size:200% 100%;animation:shimmer 1.3s linear infinite}
@keyframes shimmer{from{background-position:200% 0}to{background-position:-200% 0}}

.detail{min-height:0;overflow:auto;padding:26px 32px 40px}
.placeholder{height:100%;display:grid;place-content:center;justify-items:center;gap:10px;text-align:center;color:var(--muted);padding:24px}
.placeholder svg.i{width:30px;height:30px;color:var(--faint)}
.placeholder p{margin:0;max-width:34ch}
.back{display:none}
.d-id{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:13px}
.detail h2{font-size:26px;line-height:1.2;margin:6px 0 0;letter-spacing:-.02em;word-break:break-word;text-wrap:balance}
.detail h2.untitled{color:var(--muted)}
.facts{display:flex;flex-wrap:wrap;gap:6px 22px;margin:14px 0 0;font-size:13px}
.facts div{display:flex;gap:6px}
.facts dt{color:var(--faint)}
.facts dd{margin:0;color:var(--soft);font-variant-numeric:tabular-nums}
.facts .live dd{color:var(--live)}
.facts .lock dd{color:var(--warn)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0 0;padding-bottom:20px;border-bottom:1px solid var(--line)}
.actions .sep{flex:1}
.subtabs{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;margin:18px 0 16px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:3px;width:max-content;max-width:100%}
.subtabs button{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 13px;border:0;border-radius:8px;background:transparent;color:var(--muted);font-size:13.5px;font-weight:600;cursor:pointer}
.subtabs button:hover{color:var(--ink)}
.subtabs button[aria-selected=true]{background:var(--raise);color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.35)}
.subtabs svg.i{width:16px;height:16px}
.subtabs .n{font-size:12px;color:var(--faint);font-variant-numeric:tabular-nums}
.doc{white-space:pre-wrap;word-break:break-word;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:18px 20px;max-width:75ch;line-height:1.65;color:var(--soft)}
.note-line{color:var(--muted);font-size:13px;margin:0 0 10px}
.msgs{display:grid;max-width:80ch}
.msg{display:grid;grid-template-columns:28px 1fr auto;gap:2px 12px;padding:12px 6px;border-bottom:1px solid var(--line);border-radius:8px}
.msg:hover{background:var(--panel)}
.avatar{grid-row:1/span 3;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;background:var(--faint)}
.msg .who{font-weight:600;font-size:13.5px;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px}
.msg .when{font-size:12px;color:var(--faint);font-weight:400;font-variant-numeric:tabular-nums}
.msg .text{grid-column:2;white-space:pre-wrap;word-break:break-word;color:var(--soft)}
.msg .extra{grid-column:2;font-size:12.5px;color:var(--muted)}
.msg .icon-btn{grid-column:3;grid-row:1/span 3;align-self:start;opacity:.0;transition:opacity .14s var(--ease)}
.msg:hover .icon-btn,.msg .icon-btn:focus-visible{opacity:1}
.deleted{color:var(--faint)!important;font-style:italic}
.files{display:grid;max-width:80ch}
.file{display:grid;grid-template-columns:34px 1fr auto auto;align-items:center;gap:12px;padding:10px 6px;border-bottom:1px solid var(--line);border-radius:8px}
.file:hover{background:var(--panel)}
.file .ficon{width:34px;height:34px;border-radius:8px;background:var(--raise);display:grid;place-items:center;color:var(--muted)}
.file .name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:550}
.file .sub{display:block;font-size:12.5px;color:var(--muted);font-weight:400}
.file a{font-size:13.5px;font-weight:600}

/* people */
.people{display:grid;gap:22px;max-width:80ch}
.people h3{font-size:13.5px;font-weight:600;color:var(--muted);margin:0 0 6px;display:flex;gap:8px;align-items:baseline}
.people h3 span{font-variant-numeric:tabular-nums;color:var(--faint);font-weight:500}
.person{display:grid;grid-template-columns:28px 1fr auto;align-items:center;gap:2px 12px;padding:9px 6px;border-bottom:1px solid var(--line);border-radius:8px}
.person:hover{background:var(--panel)}
.person .avatar{grid-row:1/span 2}
.person .pname{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.person .psub{grid-column:2;font-size:12.5px;color:var(--muted);display:flex;flex-wrap:wrap;gap:4px 12px}
.person .btn{grid-column:3;grid-row:1/span 2;height:32px;padding:0 11px}
.person .pbtns{grid-column:3;grid-row:1/span 2;display:flex;gap:6px}
.person .pbtns .btn{grid-column:auto;grid-row:auto}
.person.gone .pname{color:var(--muted)}
.person.device{grid-template-columns:28px 1fr}
.tag.bad{color:var(--danger)}

/* blocked words */
.words{overflow:auto;padding:30px 36px 48px}
.words-inner{max-width:720px}
.words h1{font-size:24px;letter-spacing:-.02em;margin:0 0 6px}
.words .lead{color:var(--muted);margin:0;max-width:62ch}
.add{display:flex;gap:8px;margin:22px 0 10px}
.add .btn{height:42px}
.word-count{color:var(--muted);font-size:13px;margin:16px 0 10px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{display:inline-flex;align-items:center;gap:2px;background:var(--raise);border:1px solid var(--line-2);border-radius:8px;padding:3px 3px 3px 11px;font-size:14px}
.chip button{display:grid;place-items:center;width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:var(--muted);cursor:pointer}
.chip button:hover{color:var(--danger);background:var(--danger-soft)}
.chip svg.i{width:14px;height:14px}
.test{margin-top:30px;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:18px}
.test h2{font-size:15px;margin:0 0 4px}
.test p{margin:0 0 12px;font-size:13.5px;color:var(--muted)}
.result{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:14px;font-weight:600;min-height:22px}
.result svg.i{width:16px;height:16px}
.ok{color:var(--live)}.bad{color:var(--danger)}

/* dialog + toast */
dialog{border:1px solid var(--line-2);border-radius:16px;background:var(--panel);color:var(--ink);padding:0;width:min(440px,calc(100% - 32px));box-shadow:0 30px 80px -20px rgba(0,0,0,.75)}
dialog::backdrop{background:rgba(5,8,12,.66)}
dialog[open]{animation:pop .18s var(--ease)}
@keyframes pop{from{opacity:0;transform:translateY(6px) scale(.98)}to{opacity:1;transform:none}}
.dlg{padding:22px 22px 18px}
.dlg h2{font-size:18px;margin:0 0 8px;letter-spacing:-.01em}
.dlg p{margin:0;color:var(--soft);font-size:14.5px}
.dlg .buttons{display:flex;justify-content:flex-end;gap:8px;margin-top:22px}
.toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:var(--ink);color:var(--bg);border-radius:10px;padding:10px 16px;font-size:13.5px;font-weight:600;box-shadow:0 12px 30px -10px rgba(0,0,0,.6);animation:pop .18s var(--ease);max-width:calc(100% - 32px)}
.toast.err{background:var(--danger);color:#1a0b0c}

@media (prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}}

/* tablet: narrower list */
@media (max-width:1100px){.app{grid-template-columns:200px 1fr}.notes{grid-template-columns:300px 1fr}.detail{padding:22px 22px 36px}}

/* phone: top bar, list then note */
@media (max-width:820px){
  html,body{height:auto}
  .app{display:block;height:auto;min-height:100%}
  .rail{position:sticky;top:0;z-index:5;flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-right:0;border-bottom:1px solid var(--line)}
  .rail .brand{padding:0;flex:1}
  .rail .brand span.word{display:none}
  .nav{display:flex;order:3;width:100%;gap:4px}
  .nav button{height:34px;justify-content:center;flex:1}
  .nav .count{margin-left:4px}
  .status{display:none}
  .rail-foot{margin:0;padding:0;display:flex;gap:2px}
  .rail-foot .btn{width:auto;padding:0 9px}
  .rail-foot .btn .label{display:none}
  .status-m{display:block!important}
  main{display:block}
  .notes{display:block}
  .list{border-right:0;display:block}
  .rows{overflow:visible}
  .detail{display:none;overflow:visible;padding:14px 16px 40px}
  .notes.show-detail .list{display:none}
  .notes.show-detail .detail{display:block}
  .back{display:inline-flex;margin:0 0 12px -6px}
  .detail h2{font-size:22px}
  .actions .sep{display:none}
  .msg .icon-btn{opacity:1}
  .subtabs{width:100%}
  .subtabs button{flex:1;justify-content:center;padding:0 6px;gap:5px}
  .subtabs svg.i{display:none}
  .words{padding:20px 16px 40px}
}
.status-m{display:none;padding:12px 14px 0}
.status-m dl{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px}
</style>
</head>
<body>
<div id="login" class="login hidden">
  <div class="login-card">
    <div class="brand"><img src="/icon.svg" alt="">ShareAnything<small>Admin</small></div>
    <h1>Sign in to the admin panel</h1>
    <p id="login-note">See every note, chat and file, and manage blocked words.</p>
    <form id="login-form" autocomplete="on">
      <label class="sr" for="password">Admin password</label>
      <div class="pw">
        <input id="password" type="password" name="password" autocomplete="current-password" placeholder="Admin password" required>
        <button type="button" id="toggle-password" class="eye" aria-label="Show password" aria-pressed="false" title="Show password">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path id="eye-slash" d="m3 3 18 18" style="display:none"/>
          </svg>
        </button>
      </div>
      <button class="btn primary" type="submit">Sign in</button>
      <div class="error" id="login-error" role="alert"></div>
    </form>
  </div>
</div>

<div id="app" class="app hidden">
  <aside class="rail">
    <div class="brand"><img src="/icon.svg" alt=""><span class="word">ShareAnything</span><small>Admin</small></div>
    <nav class="nav" role="tablist" aria-label="Sections">
      <button role="tab" aria-selected="true" data-tab="notes"><span data-icon="notes"></span>Notes<span class="count" id="nav-notes"></span></button>
      <button role="tab" aria-selected="false" data-tab="words"><span data-icon="block"></span>Blocked words<span class="count" id="nav-words"></span></button>
    </nav>
    <section class="status" aria-labelledby="status-title">
      <h2 id="status-title">Right now</h2>
      <dl id="figures"></dl>
    </section>
    <div class="rail-foot">
      <button class="btn quiet" id="refresh" title="Refresh"><span data-icon="refresh"></span><span class="label">Refresh</span></button>
      <button class="btn quiet" id="logout" title="Sign out"><span data-icon="logout"></span><span class="label">Sign out</span></button>
    </div>
  </aside>
  <main>
    <section id="tab-notes" class="notes">
      <div class="list">
        <div class="status-m"><dl id="figures-m"></dl></div>
        <div class="list-head">
          <h1>Notes <span id="list-count"></span></h1>
          <div class="search"><span data-icon="search"></span><input id="search" type="search" placeholder="Search by address or title" aria-label="Search notes"></div>
          <div class="filters" role="group" aria-label="Show">
            <button type="button" data-filter="all" aria-pressed="true">All</button>
            <button type="button" data-filter="live" aria-pressed="false">Open now</button>
            <button type="button" data-filter="locked" aria-pressed="false">Password</button>
          </div>
        </div>
        <div class="rows" id="rows"></div>
      </div>
      <div class="detail" id="detail"></div>
    </section>
    <section id="tab-words" class="words hidden">
      <div class="words-inner">
        <h1>Blocked words</h1>
        <p class="lead">People can’t use these anywhere: chat, names, file names, the document, GIF searches or new note addresses. Capital letters don’t matter, and only whole words count, so blocking “ass” doesn’t block “class”.</p>
        <form class="add" id="add-form">
          <input id="new-word" placeholder="Add a word or phrase (commas for several)" aria-label="Word to block" maxlength="2000">
          <button class="btn primary" type="submit">Block</button>
        </form>
        <p class="word-count" id="word-count"></p>
        <div class="chips" id="chips"></div>
        <div class="test">
          <h2><label for="test-text">Try a sentence</label></h2>
          <p>Check what would be refused before you add or remove a word.</p>
          <input id="test-text" placeholder="Type something people might write">
          <div id="test-result" class="result" aria-live="polite"></div>
        </div>
      </div>
    </section>
  </main>
</div>

<dialog id="confirm" aria-labelledby="confirm-title">
  <form method="dialog" class="dlg">
    <h2 id="confirm-title"></h2>
    <p id="confirm-body"></p>
    <div class="buttons">
      <button class="btn" value="cancel" id="confirm-cancel">Cancel</button>
      <button class="btn solid-danger" value="ok" id="confirm-ok"></button>
    </div>
  </form>
</dialog>
<div id="toast" class="toast hidden" role="status"></div>

<script nonce="${nonce}">
(() => {
  const CONFIG = ${config};
  const $ = (id) => document.getElementById(id);
  const SVG = "http://www.w3.org/2000/svg";
  const ICONS = {
    notes: "M6 3h8l4 4v14H6z|M14 3v4h4|M9 12h6|M9 16h6",
    block: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z|M5.7 5.7l12.6 12.6",
    refresh: "M20 11a8 8 0 1 0-2.3 5.7|M20 4v7h-7",
    logout: "M15 4h4v16h-4|M10 8l-4 4 4 4|M6 12h10",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4",
    lock: "M6 11h12v9H6z|M8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    unlock: "M6 11h12v9H6z|M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2",
    chat: "M4 5h16v11H9l-5 4z",
    clear: "M4 5h16v11H9l-5 4z|M10 8.5l4 4|M14 8.5l-4 4",
    file: "M7 3h7l4 4v14H7z|M14 3v4h4",
    image: "M4 5h16v14H4z|M4 16l5-5 4 4 3-3 4 4|M15 9.5a1 1 0 1 0 0-.01",
    open: "M14 4h6v6|M20 4l-9 9|M18 14v6H4V6h6",
    trash: "M4 7h16|M9 7V4h6v3|M6 7l1 13h10l1-13",
    back: "M15 5l-7 7 7 7",
    x: "M6 6l12 12|M18 6L6 18",
    check: "M5 12l5 5 9-10",
    dot: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4z|M10 20a2 2 0 0 0 4 0",
    users: "M16 19a5 5 0 0 0-10 0|M11 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z|M19 19a4 4 0 0 0-3-3.9|M15.5 4.3a3.5 3.5 0 0 1 0 6.4",
    userx: "M15 19a6 6 0 0 0-12 0|M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z|M17 8l4 4|M21 8l-4 4",
    usercheck: "M15 19a6 6 0 0 0-12 0|M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z|M16 10l2 2 4-4",
  };
  function icon(name) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "i");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ICONS[name].split("|")) {
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", d);
      svg.append(path);
    }
    return svg;
  }
  document.querySelectorAll("[data-icon]").forEach((slot) => slot.replaceWith(icon(slot.dataset.icon)));

  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    for (const child of children) if (child != null && child !== false) node.append(child);
    return node;
  };
  const toast = (text, isError) => {
    const t = $("toast");
    t.replaceChildren(icon(isError ? "x" : "check"), text);
    t.className = "toast" + (isError ? " err" : "");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.add("hidden"), 2800);
  };

  /** A confirm dialog for things that can't be undone. Resolves true when confirmed. */
  function confirmAction({ title, body, action }) {
    const dialog = $("confirm");
    $("confirm-title").textContent = title;
    $("confirm-body").textContent = body;
    $("confirm-ok").textContent = action;
    dialog.returnValue = "";
    dialog.showModal();
    $("confirm-cancel").focus();
    return new Promise((resolve) => dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"), { once: true }));
  }

  async function api(path, options = {}) {
    const response = await fetch(CONFIG.api + path, {
      ...options,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Admin-Request": "1", ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== "/login") { showLogin(); throw new Error("Sign in again."); }
    if (!response.ok) throw new Error(data.error || "Something went wrong. Try again.");
    return data;
  }
  const number = (n) => new Intl.NumberFormat().format(n);
  const plural = (n, word) => number(n) + " " + word + (n === 1 ? "" : "s");
  const bytes = (n) => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : n < 1073741824 ? (n / 1048576).toFixed(1) + " MB" : (n / 1073741824).toFixed(2) + " GB";
  const ago = (iso) => {
    if (!iso) return "never";
    const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return minutes + " min ago";
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + " h ago";
    const days = Math.floor(hours / 24);
    return days === 1 ? "yesterday" : days < 30 ? days + " days ago" : new Date(iso).toLocaleDateString();
  };
  const when = (iso) => iso ? new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "";
  const isPhone = () => window.matchMedia("(max-width: 820px)").matches;

  // ---- sign in / out
  function showLogin(message) {
    $("app").classList.add("hidden");
    $("login").classList.remove("hidden");
    if (!CONFIG.enabled) {
      $("login-note").textContent = "The admin panel is off. Set ADMIN_PASSWORD (at least 10 characters) on the server, then reload.";
      $("login-form").classList.add("hidden");
    }
    if (message) $("login-error").textContent = message;
    setTimeout(() => $("password").focus(), 0);
  }
  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    $("login-error").textContent = "";
    try {
      await api("/login", { method: "POST", body: JSON.stringify({ password: $("password").value }) });
      $("password").value = "";
      $("password").type = "password";
      $("toggle-password").setAttribute("aria-pressed", "false");
      $("toggle-password").setAttribute("aria-label", "Show password");
      $("eye-slash").style.display = "none";
      start();
    } catch (error) {
      $("login-error").textContent = error.message;
    }
  });
  $("toggle-password").addEventListener("click", () => {
    const input = $("password");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    const button = $("toggle-password");
    button.setAttribute("aria-pressed", String(show));
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    button.title = show ? "Hide password" : "Show password";
    $("eye-slash").style.display = show ? "" : "none";
    input.focus();
  });
  $("logout").addEventListener("click", async () => {
    await api("/logout", { method: "POST" }).catch(() => {});
    showLogin();
  });

  // ---- sections
  document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === button)));
    $("tab-notes").classList.toggle("hidden", button.dataset.tab !== "notes");
    $("tab-words").classList.toggle("hidden", button.dataset.tab !== "words");
    if (button.dataset.tab === "words") loadWords();
  }));

  // ---- totals
  async function loadStats() {
    const s = await api("/stats");
    const figure = (label, value, sub, live) =>
      el("div", { class: "figure" + (live ? " live" : "") }, el("dt", { text: label }), el("dd", {}, value, sub ? el("small", { text: sub }) : null));
    const list = () => [
      figure("People online", number(s.online), null, true),
      figure("Notes open", number(s.openNotes), null, true),
      figure("Notes", number(s.notes), s.protectedNotes ? number(s.protectedNotes) + " with password" : null),
      figure("Messages", number(s.messages)),
      figure("Files", number(s.files), s.files ? bytes(s.fileBytes) : null),
      figure("Notification devices", number(s.pushDevices)),
      figure("Blocked words", number(s.blockedWords)),
    ];
    $("figures").replaceChildren(...list());
    { const m = list(); $("figures-m").replaceChildren(m[0], m[1], m[3], m[4]); }
    $("nav-notes").textContent = number(s.notes);
    $("nav-words").textContent = s.blockedWords ? number(s.blockedWords) : "";
  }

  // ---- notes list
  let notes = [];
  let loaded = false;
  let selected = null;
  let filter = "all";
  let searchTimer;
  async function loadNotes() {
    const q = $("search").value.trim();
    const data = await api("/notes" + (q ? "?q=" + encodeURIComponent(q) : ""));
    notes = data.notes;
    loaded = true;
    renderRows();
  }
  function visibleNotes() {
    if (filter === "live") return notes.filter((n) => n.online);
    if (filter === "locked") return notes.filter((n) => n.protected);
    return notes;
  }
  function renderRows() {
    if (!loaded) {
      $("rows").replaceChildren(...[0, 1, 2, 3, 4].map(() => el("div", { class: "skeleton" })));
      return;
    }
    const shown = visibleNotes();
    $("list-count").textContent = shown.length === notes.length ? number(notes.length) : number(shown.length) + " of " + number(notes.length);
    if (!shown.length) {
      const why = $("search").value ? "No notes match that search." : filter === "live" ? "Nobody has a note open right now." : filter === "locked" ? "No notes have a password." : "No notes yet. They show up here as soon as someone writes in one.";
      $("rows").replaceChildren(el("p", { class: "empty-list", text: why }));
      return;
    }
    $("rows").replaceChildren(...shown.map((note) => {
      const meta = [el("span", { class: "mono", text: "/" + note.id })];
      if (note.online) meta.push(el("span", { class: "tag live" }, icon("dot"), note.online + " here"));
      if (note.protected) meta.push(el("span", { class: "tag lock" }, icon("lock"), "Password"));
      if (note.messages) meta.push(el("span", { class: "tag" }, icon("chat"), number(note.messages)));
      if (note.files) meta.push(el("span", { class: "tag" }, icon("file"), number(note.files)));
      return el("button", { class: "row", "aria-current": String(note.id === selected), onclick: () => openNote(note.id) },
        el("span", { class: "title" + (note.title ? "" : " untitled"), text: note.title || "Untitled" }),
        el("span", { class: "time", text: ago(note.lastActivity) }),
        el("span", { class: "meta" }, ...meta),
      );
    }));
  }
  $("search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadNotes, 250); });
  document.querySelectorAll("[data-filter]").forEach((button) => button.addEventListener("click", () => {
    filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    renderRows();
  }));

  // ---- one note
  let subtab = "document";
  function showPlaceholder(text) {
    $("detail").replaceChildren(el("div", { class: "placeholder" }, icon("notes"), el("p", { text })));
  }
  function closeDetail() {
    selected = null;
    $("tab-notes").classList.remove("show-detail");
    renderRows();
    showPlaceholder("Pick a note to read its document, chat and files.");
  }
  async function openNote(id, keepScroll) {
    const changed = selected !== id;
    selected = id;
    if (changed) subtab = "document";
    renderRows();
    $("tab-notes").classList.add("show-detail");
    if (!keepScroll) {
      $("detail").replaceChildren(el("div", { class: "skeleton", style: "height:30px;width:40%" }), el("div", { class: "skeleton", style: "height:120px;margin-top:20px" }));
      if (isPhone()) window.scrollTo(0, 0);
    }
    try {
      const base = "/notes/" + encodeURIComponent(id);
      const [note, people] = await Promise.all([api(base), api(base + "/people").catch(() => ({ here: [], away: [], removed: [] }))]);
      note.people = people;
      renderDetail(note);
    } catch (error) {
      $("detail").replaceChildren(el("p", { class: "bad", text: error.message }));
    }
  }
  async function run(task, done) {
    try { const result = await task(); done(result); }
    catch (error) { toast(error.message, true); }
  }
  function renderDetail(note) {
    const path = "/notes/" + encodeURIComponent(note.id);
    const refresh = () => { openNote(note.id, true); loadNotes(); loadStats(); };

    const fact = (label, value, cls) => el("div", { class: cls }, el("dt", { text: label }), el("dd", { text: value }));
    const facts = el("dl", { class: "facts" },
      fact("Here now", note.online ? plural(note.online, "person") .replace("persons", "people") : "Nobody", note.online ? "live" : null),
      fact("Created", ago(note.createdAt)),
      fact("Edited", ago(note.updatedAt)),
      note.notifiedPeople ? fact("Notifications", plural(note.notifiedPeople, "person").replace("persons", "people")) : null,
      note.protected ? fact("Password", note.relockMinutes ? "locks again after " + note.relockMinutes + " min" : "on", "lock") : null,
    );

    const actions = el("div", { class: "actions" },
      el("a", { class: "btn", href: "/" + encodeURIComponent(note.id), target: "_blank", rel: "noopener" }, icon("open"), "Open note"),
      note.protected ? el("button", { class: "btn", onclick: async () => {
        const ok = await confirmAction({ title: "Remove the password?", body: "Anyone with the link to /" + note.id + " will be able to open it.", action: "Remove password" });
        if (ok) run(() => api(path + "/password", { method: "DELETE" }), () => { toast("Password removed"); refresh(); });
      } }, icon("unlock"), "Remove password") : null,
      el("button", { class: "btn danger", id: "clear-chat", disabled: note.totalMessages ? null : "", onclick: async () => {
        const ok = await confirmAction({
          title: "Clear the chat?",
          body: "All " + plural(note.totalMessages, "message") + " in /" + note.id + " are removed for everyone, right away. Files shared in the chat stay in Files. This can’t be undone.",
          action: "Clear chat",
        });
        if (ok) run(() => api(path + "/messages", { method: "DELETE" }), (r) => { toast("Chat cleared, " + plural(r.removed || 0, "message") + " removed"); refresh(); });
      } }, icon("clear"), "Clear chat"),
      el("span", { class: "sep" }),
      el("button", { class: "btn danger", onclick: async () => {
        const ok = await confirmAction({ title: "Delete this note?", body: "/" + note.id + " is deleted for good: its document, chat and all files. Anyone who has it open is sent away. This can’t be undone.", action: "Delete note" });
        if (ok) run(() => api(path, { method: "DELETE" }), () => { toast("Note deleted"); closeDetail(); loadNotes(); loadStats(); });
      } }, icon("trash"), "Delete note"),
    );

    const people = note.people || { here: [], away: [], removed: [] };
    const tabs = [["document", "Document", "notes", null], ["chat", "Chat", "chat", note.totalMessages], ["files", "Files", "file", note.files.length], ["people", "People", "users", people.here.length + people.away.length]];
    const subtabs = el("div", { class: "subtabs", role: "tablist" }, ...tabs.map(([key, label, ic, n]) =>
      el("button", { role: "tab", "aria-selected": String(subtab === key), onclick: () => { subtab = key; renderDetail(note); } },
        icon(ic), label, n != null ? el("span", { class: "n", text: number(n) }) : null)));

    const body = el("div", { role: "tabpanel" });
    if (subtab === "document") {
      body.append(note.text ? el("div", { class: "doc", text: note.text }) : el("p", { class: "note-line", text: "Nothing written in this note yet." }));
    } else if (subtab === "chat") {
      if (!note.messages.length) body.append(el("p", { class: "note-line", text: "No messages in this chat." }));
      if (note.totalMessages > note.messages.length) body.append(el("p", { class: "note-line", text: "Showing the latest " + number(note.messages.length) + " of " + number(note.totalMessages) + "." }));
      const list = el("div", { class: "msgs" });
      for (const message of [...note.messages].reverse()) {
        const extras = [];
        if (message.gif) extras.push("GIF: " + (message.gif.title || message.gif.id));
        if (message.attachments && message.attachments.length) extras.push("Attached: " + message.attachments.map((a) => a.name).join(", "));
        if (message.replyTo) extras.push("Reply to " + message.replyTo.author.name);
        if (message.editedAt) extras.push("Edited");
        if (message.groupId) {
          const group = (note.groups || []).find((g) => g.id === message.groupId);
          extras.unshift("Private group: " + (group ? group.name : "deleted group"));
        }
        if (message.reactions && message.reactions.length) extras.push(message.reactions.map((r) => r.emoji + " " + r.users.length).join("  "));
        const avatar = el("span", { class: "avatar", text: (message.author.name || "?").trim().charAt(0).toUpperCase(), "aria-hidden": "true" });
        if (/^#[0-9a-f]{6}$/i.test(message.author.color || "")) avatar.style.background = message.author.color;
        list.append(el("div", { class: "msg" },
          avatar,
          el("div", { class: "who" }, message.author.name, el("span", { class: "when", text: when(message.createdAt) })),
          message.deleted ? el("div", { class: "text deleted", text: "Message deleted" }) : (message.text ? el("div", { class: "text", text: message.text }) : null),
          extras.length ? el("div", { class: "extra", text: extras.join(", ") }) : null,
          message.deleted ? el("span") : el("button", { class: "icon-btn danger", title: "Delete message", "aria-label": "Delete message from " + message.author.name, onclick: async () => {
            const ok = await confirmAction({ title: "Delete this message?", body: "It’s removed for everyone in the chat.", action: "Delete message" });
            if (ok) run(() => api(path + "/messages/" + message.id, { method: "DELETE" }), () => { toast("Message deleted"); refresh(); });
          } }, icon("trash")),
        ));
      }
      body.append(list);
    } else if (subtab === "people") {
      const avatarFor = (user) => {
        const a = el("span", { class: "avatar", text: (user.name || "?").trim().charAt(0).toUpperCase(), "aria-hidden": "true" });
        if (/^#[0-9a-f]{6}$/i.test(user.color || "")) a.style.background = user.color;
        return a;
      };
      const removeButton = (user) => el("button", { class: "btn danger", "aria-label": "Remove " + user.name, onclick: async () => {
        const ok = await confirmAction({
          title: "Remove " + user.name + " from this note?",
          body: "They’re sent out right away and can’t open /" + note.id + " again from that browser. Their notifications for this note stop. Their messages stay. You can allow them back later.",
          action: "Remove",
        });
        if (ok) run(() => api(path + "/people/remove", { method: "POST", body: JSON.stringify({ user }) }), () => { toast(user.name + " removed"); refresh(); });
      } }, icon("userx"), "Remove");
      const isOwner = (user) => note.protected && note.ownerId === user.id;
      const ownerTag = (user) => isOwner(user) ? el("span", { class: "tag" }, icon("usercheck"), "Owner") : null;
      const ownerButton = (user) => !note.protected || isOwner(user) ? null : el("button", { class: "btn", "aria-label": "Make " + user.name + " the owner", onclick: async () => {
        const ok = await confirmAction({
          title: "Make " + user.name + " the owner?",
          body: "They can change the password and manage the chat of /" + note.id + ". The current owner loses that, and the old recovery code stops working.",
          action: "Make owner",
        });
        if (ok) run(() => api(path + "/owner", { method: "POST", body: JSON.stringify({ user }) }), () => { toast(user.name + " is the owner now"); refresh(); });
      } }, icon("usercheck"), "Make owner");
      const buttons = (user) => el("span", { class: "pbtns" }, ownerButton(user), removeButton(user));
      const group = (title, rows) => el("section", {}, el("h3", {}, title, el("span", { text: number(rows.length) })), ...rows);
      const sections = el("div", { class: "people" });
      if (people.here.length) {
        sections.append(group("Here now", people.here.map(({ user, notified }) => el("div", { class: "person" },
          avatarFor(user), el("span", { class: "pname", text: user.name }),
          el("span", { class: "psub" }, el("span", { class: "tag live" }, icon("dot"), "In the note"), ownerTag(user), notified ? el("span", { class: "tag" }, icon("bell"), "Notifications on") : null),
          buttons(user)))));
      }
      if (people.away.length) {
        sections.append(group("Recently here", people.away.map(({ user, lastSeen, notified }) => el("div", { class: "person" },
          avatarFor(user), el("span", { class: "pname", text: user.name }),
          el("span", { class: "psub" }, el("span", { text: "Last seen " + ago(lastSeen) }), ownerTag(user), notified ? el("span", { class: "tag" }, icon("bell"), "Notifications on") : null),
          buttons(user)))));
      }
      if (people.removed.length) {
        sections.append(group("Removed", people.removed.map(({ user, removedAt }) => el("div", { class: "person gone" },
          avatarFor(user), el("span", { class: "pname", text: user.name }),
          el("span", { class: "psub", text: "Removed " + ago(removedAt) }),
          el("button", { class: "btn", "aria-label": "Allow " + user.name + " back", onclick: () =>
            run(() => api(path + "/people/" + encodeURIComponent(user.id) + "/removed", { method: "DELETE" }), () => { toast(user.name + " can open the note again"); refresh(); }),
          }, icon("usercheck"), "Allow again")))));
      }
      const devices = people.devices || [];
      if (devices.length) {
        const names = new Map();
        for (const p of people.here) names.set(p.user.id, p.user);
        for (const p of people.away) names.set(p.user.id, p.user);
        for (const p of people.removed) names.set(p.user.id, p.user);
        const deliveryText = (last) => {
          if (!last) return el("span", { text: "Nothing sent yet" });
          if (last.ok) return el("span", { class: "tag live" }, icon("check"), "Delivered " + ago(last.at));
          const reason = (/"reason"\\s*:\\s*"([^"]+)"/.exec(last.error || "") || [])[1] || last.error || "";
          return el("span", { class: "tag bad", title: last.error || "" }, icon("x"), "Failed " + ago(last.at) + (last.status ? " (" + last.status + (reason ? " " + reason : "") + ")" : reason ? " (" + reason + ")" : ""));
        };
        sections.append(group("Notification devices", devices
          .slice()
          .sort((a, b) => ((b.last && b.last.at) || b.createdAt).localeCompare((a.last && a.last.at) || a.createdAt))
          .map((device) => {
            const user = names.get(device.userId) || { name: "Someone", color: "" };
            return el("div", { class: "person device" },
              avatarFor(user), el("span", { class: "pname", text: user.name + " on " + (device.service === "Apple" ? "iPhone, iPad or Mac" : device.service === "Google" ? "Chrome or Android" : device.service === "Mozilla" ? "Firefox" : device.service === "Microsoft" ? "Edge" : device.service) }),
              el("span", { class: "psub" }, el("span", { text: device.service + " push, added " + ago(device.createdAt) }), deliveryText(device.last)),
            );
          })));
      }
      if (!sections.children.length) body.append(el("p", { class: "note-line", text: "Nobody has opened this note in the last 30 days." }));
      else body.append(sections);
    } else {
      if (!note.files.length) body.append(el("p", { class: "note-line", text: "No files shared in this note." }));
      const list = el("div", { class: "files" });
      for (const file of note.files) {
        const isImage = /^image\\//.test(file.mime || "");
        list.append(el("div", { class: "file" },
          el("span", { class: "ficon" }, icon(isImage ? "image" : "file")),
          el("span", { class: "name", title: file.name }, file.name, el("span", { class: "sub", text: bytes(file.size) + (file.uploadedBy ? ", shared by " + file.uploadedBy : "") })),
          el("a", { href: "/f/" + file.id, target: "_blank", rel: "noopener noreferrer" }, "View"),
          el("button", { class: "icon-btn danger", title: "Delete file", "aria-label": "Delete " + file.name, onclick: async () => {
            const ok = await confirmAction({ title: "Delete this file?", body: "“" + file.name + "” is deleted and its share link stops working.", action: "Delete file" });
            if (ok) run(() => api(path + "/files/" + file.id, { method: "DELETE" }), () => { toast("File deleted"); refresh(); });
          } }, icon("trash")),
        ));
      }
      body.append(list);
    }

    $("detail").replaceChildren(
      el("button", { class: "btn quiet back", onclick: closeDetail }, icon("back"), "All notes"),
      el("div", { class: "d-id" }, el("span", { class: "mono", text: "/" + note.id })),
      el("h2", { class: note.title ? null : "untitled", text: note.title || "Untitled" }),
      facts, actions, subtabs, body,
    );
  }

  // ---- blocked words
  let words = [];
  async function loadWords() {
    const data = await api("/blocked-words");
    words = data.words;
    renderWords();
  }
  async function saveWords(next, message) {
    run(() => api("/blocked-words", { method: "PUT", body: JSON.stringify({ words: next }) }), (data) => {
      words = data.words;
      renderWords();
      toast(message);
      loadStats();
    });
  }
  function renderWords() {
    $("word-count").textContent = words.length ? plural(words.length, "word") + " blocked" : "Nothing is blocked yet. Add the words people shouldn’t use.";
    $("chips").replaceChildren(...[...words].sort((a, b) => a.localeCompare(b)).map((word) =>
      el("span", { class: "chip" }, word, el("button", { title: "Unblock “" + word + "”", "aria-label": "Unblock " + word, onclick: () => saveWords(words.filter((w) => w !== word), "Unblocked “" + word + "”") }, icon("x")))));
    testSentence();
  }
  $("add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const added = $("new-word").value.split(/[,\\n]/).map((w) => w.trim()).filter(Boolean);
    if (!added.length) return;
    $("new-word").value = "";
    saveWords([...words, ...added], added.length === 1 ? "Blocked “" + added[0] + "”" : "Blocked " + added.length + " words");
  });
  let testTimer;
  async function testSentence() {
    const text = $("test-text").value;
    const out = $("test-result");
    if (!text.trim()) { out.replaceChildren(); out.className = "result"; return; }
    try {
      const { match } = await api("/blocked-words/test", { method: "POST", body: JSON.stringify({ text }) });
      out.replaceChildren(icon(match ? "block" : "check"), match ? "Refused, it has “" + match + "”" : "Allowed");
      out.className = "result " + (match ? "bad" : "ok");
    } catch (error) { out.textContent = error.message; }
  }
  $("test-text").addEventListener("input", () => { clearTimeout(testTimer); testTimer = setTimeout(testSentence, 200); });

  $("refresh").addEventListener("click", () => {
    run(() => Promise.all([loadStats(), loadNotes(), selected ? openNote(selected, true) : null]), () => toast("Up to date"));
  });

  async function start() {
    $("login").classList.add("hidden");
    $("app").classList.remove("hidden");
    renderRows();
    if (!selected) showPlaceholder("Pick a note to read its document, chat and files.");
    await Promise.all([loadStats(), loadNotes()]);
  }

  api("/session").then((s) => (s.signedIn ? start() : showLogin())).catch(() => showLogin());
})();
</script>
</body>
</html>`;
}
