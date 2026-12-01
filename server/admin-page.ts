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
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin · ShareAnything</title>
<link rel="icon" href="/icon.svg">
<style>
:root{--bg:#0a0f15;--panel:#121a24;--raise:#18222e;--line:#243142;--ink:#e6ebf1;--muted:#8d9bab;--accent:#ff6b47;--teal:#2dd4bf;--danger:#f87171;--warn:#fbbf24;color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);font:15px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
button,input,textarea{font:inherit;color:inherit}
button{cursor:pointer;border:1px solid var(--line);background:var(--raise);border-radius:999px;padding:7px 14px;font-size:13px;font-weight:600;touch-action:manipulation}
button:hover{border-color:#3a4a5e}
button:focus-visible,input:focus-visible,textarea:focus-visible,a:focus-visible{outline:2px solid var(--teal);outline-offset:2px}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff}
button.danger{color:var(--danger);border-color:#5a2a2e;background:transparent}
button.danger:hover{background:#2a1517}
button.ghost{background:transparent;border-color:transparent;color:var(--muted)}
button.ghost:hover{color:var(--ink)}
button:disabled{opacity:.5;cursor:default}
input,textarea{width:100%;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 12px;font-size:16px;outline:none}
input:focus,textarea:focus{border-color:var(--teal)}
a{color:var(--teal)}
.hidden{display:none!important}
.muted{color:var(--muted)}
.small{font-size:12px}
/* login */
.login{min-height:100%;display:grid;place-items:center;padding:24px}
.login-card{width:min(380px,100%);background:var(--panel);border:1px solid var(--line);border-radius:22px;padding:28px}
.mark{display:flex;align-items:center;gap:10px;font-weight:700;letter-spacing:-.01em}
.mark img{width:28px;height:28px}
.login h1{font-size:22px;margin:18px 0 4px;letter-spacing:-.02em}
.login form{display:grid;gap:10px;margin-top:18px}
.error{color:var(--danger);font-size:13px;min-height:1.2em}
.pw{position:relative}
.pw input{padding-right:48px}
.eye{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--muted);padding:8px;border-radius:10px;display:grid;place-items:center}
.eye:hover{color:var(--ink);background:var(--raise)}
.eye[aria-pressed=true]{color:var(--teal)}
/* app */
.app{display:grid;grid-template-rows:auto auto 1fr;height:100%}
.top{display:flex;align-items:center;gap:16px;padding:14px 22px;border-bottom:1px solid var(--line);background:var(--panel)}
.top .spacer{flex:1}
.figures{display:flex;flex-wrap:wrap;gap:22px;padding:14px 22px;border-bottom:1px solid var(--line)}
.figure b{display:block;font-size:22px;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.figure span{font-size:12px;color:var(--muted)}
.figure.live b{color:var(--teal)}
.tabs{display:flex;gap:4px}
.tabs button{background:transparent;border-color:transparent;color:var(--muted)}
.tabs button[aria-selected=true]{background:var(--raise);border-color:var(--line);color:var(--ink)}
main{min-height:0;display:grid}
.notes{display:grid;grid-template-columns:minmax(260px,360px) 1fr;min-height:0}
.list{border-right:1px solid var(--line);display:grid;grid-template-rows:auto 1fr;min-height:0}
.list .search{padding:12px}
.rows{overflow:auto;padding:0 8px 12px}
.row{display:block;width:100%;text-align:left;border:1px solid transparent;background:transparent;border-radius:14px;padding:10px 12px;margin-bottom:2px;font-weight:400}
.row:hover{background:var(--raise)}
.row[aria-current=true]{background:var(--raise);border-color:var(--line)}
.row .id{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
.row .title{display:block;font-size:14px;margin:1px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .meta{font-size:12px;color:var(--muted)}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--teal);margin-right:6px;vertical-align:1px}
.lock{color:var(--warn);font-size:12px;margin-left:6px}
.detail{min-height:0;overflow:auto;padding:22px 26px}
.empty{height:100%;display:grid;place-items:center;color:var(--muted);text-align:center;padding:24px}
.detail h2{font-size:24px;margin:2px 0;letter-spacing:-.02em;word-break:break-word}
.detail .actions{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 18px}
.subtabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:14px}
.subtabs button{border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted);padding:8px 12px}
.subtabs button[aria-selected=true]{color:var(--ink);border-bottom-color:var(--accent)}
.doc{white-space:pre-wrap;word-break:break-word;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px 18px;max-width:78ch}
.msg{display:grid;grid-template-columns:1fr auto;gap:4px 12px;padding:10px 0;border-bottom:1px solid var(--line)}
.msg .who{font-weight:600;font-size:13px}
.msg .when{font-size:12px;color:var(--muted);font-weight:400;margin-left:6px}
.msg .text{grid-column:1;white-space:pre-wrap;word-break:break-word}
.msg .extra{grid-column:1;font-size:12px;color:var(--muted)}
.msg button{grid-row:1/span 3;grid-column:2;align-self:start}
.deleted{color:var(--muted);font-style:italic}
.file{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.file .name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.words{max-width:720px;padding:24px 26px;overflow:auto}
.words h2{font-size:22px;margin:0 0 4px;letter-spacing:-.02em}
.add{display:flex;gap:8px;margin:16px 0}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{display:inline-flex;align-items:center;gap:6px;background:var(--raise);border:1px solid var(--line);border-radius:999px;padding:4px 6px 4px 12px;font-size:14px}
.chip button{border:0;background:transparent;padding:2px 7px;color:var(--muted);font-size:16px;line-height:1}
.chip button:hover{color:var(--danger)}
.test{margin-top:26px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px}
.test p{margin:8px 0 0;font-size:14px}
.ok{color:var(--teal)}.bad{color:var(--danger)}
.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:var(--raise);border:1px solid var(--line);border-radius:999px;padding:8px 16px;font-size:13px}
@media (max-width:760px){
  html,body{height:auto}
  .app{display:block;height:auto}
  main{display:block}
  .detail{overflow:visible}
  .notes{grid-template-columns:1fr}
  .list{border-right:0;max-height:40vh;border-bottom:1px solid var(--line)}
  .top{padding:12px 14px;flex-wrap:wrap}
  .figures{gap:16px;padding:12px 14px}
  .detail,.words{padding:16px}
}
</style>
</head>
<body>
<div id="login" class="login hidden">
  <div class="login-card">
    <div class="mark"><img src="/icon.svg" alt="">ShareAnything</div>
    <h1>Admin</h1>
    <p class="muted small" id="login-note">Sign in to see every note, chat and file, and manage blocked words.</p>
    <form id="login-form" autocomplete="on">
      <div class="pw">
        <input id="password" type="password" name="password" autocomplete="current-password" placeholder="Admin password" required>
        <button type="button" id="toggle-password" class="eye" aria-label="Show password" aria-pressed="false" title="Show password">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path id="eye-slash" d="m3 3 18 18" style="display:none"/>
          </svg>
        </button>
      </div>
      <button class="primary" type="submit">Sign in</button>
      <div class="error" id="login-error" role="alert"></div>
    </form>
  </div>
</div>

<div id="app" class="app hidden">
  <div class="top">
    <div class="mark"><img src="/icon.svg" alt="">ShareAnything admin</div>
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected="true" data-tab="notes">Notes</button>
      <button role="tab" aria-selected="false" data-tab="words">Blocked words</button>
    </div>
    <div class="spacer"></div>
    <button class="ghost" id="refresh" title="Refresh">Refresh</button>
    <button id="logout">Sign out</button>
  </div>
  <div class="figures" id="figures"></div>
  <main>
    <section id="tab-notes" class="notes">
      <div class="list">
        <div class="search"><input id="search" type="search" placeholder="Search notes by name or title" aria-label="Search notes"></div>
        <div class="rows" id="rows"></div>
      </div>
      <div class="detail" id="detail"><div class="empty">Pick a note to see its document, chat and files.</div></div>
    </section>
    <section id="tab-words" class="words hidden">
      <h2>Blocked words</h2>
      <p class="muted">People can’t use these in chat messages, their name, file names or the document. Capital letters don’t matter, and only whole words count — blocking “ass” doesn’t block “class”.</p>
      <form class="add" id="add-form">
        <input id="new-word" placeholder="Add a word or phrase (separate several with commas)" aria-label="Word to block" maxlength="2000">
        <button class="primary" type="submit">Add</button>
      </form>
      <p class="muted small" id="word-count"></p>
      <div class="chips" id="chips"></div>
      <div class="test">
        <label for="test-text" class="small muted">Try a sentence</label>
        <input id="test-text" placeholder="Type something to check it against the list">
        <p id="test-result" class="muted">&nbsp;</p>
      </div>
    </section>
  </main>
</div>
<div id="toast" class="toast hidden" role="status"></div>

<script nonce="${nonce}">
(() => {
  const CONFIG = ${config};
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    for (const child of children) if (child != null) node.append(child);
    return node;
  };
  const toast = (text) => {
    const t = $("toast");
    t.textContent = text;
    t.classList.remove("hidden");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.add("hidden"), 2600);
  };
  async function api(path, options = {}) {
    const response = await fetch(CONFIG.api + path, {
      ...options,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Admin-Request": "1", ...(options.headers || {}) },
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== "/login") { showLogin(); throw new Error("Sign in again."); }
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  }
  const number = (n) => new Intl.NumberFormat().format(n);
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
  const when = (iso) => iso ? new Date(iso).toLocaleString() : "";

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
      $("eye-slash").style.display = "none";
      start();
    } catch (error) {
      $("login-error").textContent = error.message;
    }
  });
  // Show / hide the password while typing it.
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

  // ---- tabs
  document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === button)));
    $("tab-notes").classList.toggle("hidden", button.dataset.tab !== "notes");
    $("tab-words").classList.toggle("hidden", button.dataset.tab !== "words");
    if (button.dataset.tab === "words") loadWords();
  }));

  // ---- figures
  async function loadStats() {
    const s = await api("/stats");
    const figure = (value, label, live) => el("div", { class: "figure" + (live ? " live" : "") }, el("b", { text: value }), el("span", { text: label }));
    $("figures").replaceChildren(
      figure(number(s.online), "connected now", true),
      figure(number(s.openNotes), "notes open now", true),
      figure(number(s.notes), "notes (" + number(s.protectedNotes) + " with a password)"),
      figure(number(s.messages), "chat messages"),
      figure(number(s.files), "files, " + bytes(s.fileBytes)),
      figure(number(s.pushDevices), "devices with notifications"),
      figure(number(s.blockedWords), "blocked words"),
    );
  }

  // ---- notes list
  let notes = [];
  let selected = null;
  let searchTimer;
  async function loadNotes() {
    const q = $("search").value.trim();
    const data = await api("/notes" + (q ? "?q=" + encodeURIComponent(q) : ""));
    notes = data.notes;
    renderRows();
  }
  function renderRows() {
    if (!notes.length) {
      $("rows").replaceChildren(el("p", { class: "muted small", text: $("search").value ? "No notes match." : "No notes yet." }));
      return;
    }
    $("rows").replaceChildren(...notes.map((note) => {
      const parts = [];
      if (note.messages) parts.push(number(note.messages) + " message" + (note.messages === 1 ? "" : "s"));
      if (note.files) parts.push(number(note.files) + " file" + (note.files === 1 ? "" : "s"));
      parts.push(ago(note.lastActivity));
      return el("button", { class: "row", "aria-current": String(note.id === selected), onclick: () => openNote(note.id) },
        el("span", { class: "id" }, note.online ? el("span", { class: "dot", title: note.online + " open now" }) : null, "/" + note.id, note.protected ? el("span", { class: "lock", text: "password" }) : null),
        el("span", { class: "title", text: note.title || "Untitled" }),
        el("span", { class: "meta", text: parts.join(", ") }),
      );
    }));
  }
  $("search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadNotes, 250); });

  // ---- one note
  let subtab = "document";
  async function openNote(id) {
    selected = id;
    renderRows();
    $("detail").replaceChildren(el("p", { class: "muted", text: "Loading…" }));
    try {
      renderDetail(await api("/notes/" + encodeURIComponent(id)));
    } catch (error) {
      $("detail").replaceChildren(el("p", { class: "bad", text: error.message }));
    }
  }
  function renderDetail(note) {
    const reload = () => openNote(note.id);
    const facts = [
      note.online ? note.online + " open now" : "nobody here now",
      "created " + ago(note.createdAt),
      "edited " + ago(note.updatedAt),
      note.notifiedPeople ? note.notifiedPeople + " with notifications" : null,
      note.protected ? "password protected" + (note.relockMinutes ? ", locks again after " + note.relockMinutes + " min" : "") : null,
    ].filter(Boolean).join(", ");

    const actions = el("div", { class: "actions" },
      el("button", { onclick: () => window.open("/" + encodeURIComponent(note.id), "_blank", "noopener") }, "Open note"),
      note.protected ? el("button", { onclick: async () => {
        if (!confirm("Remove the password from /" + note.id + "? Anyone with the link can open it.")) return;
        try { await api("/notes/" + encodeURIComponent(note.id) + "/password", { method: "DELETE" }); toast("Password removed"); reload(); loadNotes(); }
        catch (error) { toast(error.message); }
      } }, "Remove password") : null,
      el("button", { class: "danger", onclick: async () => {
        if (!confirm("Delete /" + note.id + " for good? Its document, chat and all files are removed and can’t be recovered.")) return;
        try {
          await api("/notes/" + encodeURIComponent(note.id), { method: "DELETE" });
          toast("Note deleted");
          selected = null;
          $("detail").replaceChildren(el("div", { class: "empty", text: "Note deleted." }));
          loadNotes(); loadStats();
        } catch (error) { toast(error.message); }
      } }, "Delete note"),
    );

    const tabs = [["document", "Document"], ["chat", "Chat (" + number(note.totalMessages) + ")"], ["files", "Files (" + number(note.files.length) + ")"]];
    const body = el("div");
    const subtabs = el("div", { class: "subtabs", role: "tablist" }, ...tabs.map(([key, label]) =>
      el("button", { role: "tab", "aria-selected": String(subtab === key), onclick: () => { subtab = key; renderDetail(note); } }, label)));

    if (subtab === "document") {
      body.append(note.text ? el("div", { class: "doc", text: note.text }) : el("p", { class: "muted", text: "The document is empty." }));
    } else if (subtab === "chat") {
      if (!note.messages.length) body.append(el("p", { class: "muted", text: "No messages." }));
      if (note.totalMessages > note.messages.length) body.append(el("p", { class: "muted small", text: "Showing the latest " + note.messages.length + "." }));
      for (const message of [...note.messages].reverse()) {
        const extras = [];
        if (message.gif) extras.push("GIF: " + (message.gif.title || message.gif.id));
        if (message.attachments && message.attachments.length) extras.push(message.attachments.map((a) => a.name).join(", "));
        if (message.replyTo) extras.push("reply to " + message.replyTo.author.name);
        if (message.editedAt) extras.push("edited");
        if (message.reactions && message.reactions.length) extras.push(message.reactions.map((r) => r.emoji + " " + r.users.length).join("  "));
        body.append(el("div", { class: "msg" },
          el("div", { class: "who" }, message.author.name, el("span", { class: "when", text: when(message.createdAt) })),
          message.deleted ? el("div", { class: "text deleted", text: "Deleted" }) : (message.text ? el("div", { class: "text", text: message.text }) : null),
          extras.length ? el("div", { class: "extra", text: extras.join(" · ") }) : null,
          message.deleted ? el("span") : el("button", { class: "danger", onclick: async () => {
            if (!confirm("Delete this message for everyone?")) return;
            try { await api("/notes/" + encodeURIComponent(note.id) + "/messages/" + message.id, { method: "DELETE" }); toast("Message deleted"); reload(); }
            catch (error) { toast(error.message); }
          } }, "Delete"),
        ));
      }
    } else {
      if (!note.files.length) body.append(el("p", { class: "muted", text: "No files." }));
      for (const file of note.files) {
        body.append(el("div", { class: "file" },
          el("span", { class: "name", text: file.name, title: file.name }),
          el("span", { class: "muted small", text: bytes(file.size) + (file.uploadedBy ? ", by " + file.uploadedBy : "") }),
          el("a", { href: "/f/" + file.id, target: "_blank", rel: "noopener noreferrer" }, "View"),
          el("button", { class: "danger", onclick: async () => {
            if (!confirm("Delete “" + file.name + "”? Its share link stops working.")) return;
            try { await api("/notes/" + encodeURIComponent(note.id) + "/files/" + file.id, { method: "DELETE" }); toast("File deleted"); reload(); loadStats(); }
            catch (error) { toast(error.message); }
          } }, "Delete"),
        ));
      }
    }

    $("detail").replaceChildren(
      el("p", { class: "muted small", style: "font-family:ui-monospace,monospace", text: "/" + note.id }),
      el("h2", { text: note.title || "Untitled" }),
      el("p", { class: "muted small", text: facts }),
      actions, subtabs, body,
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
    try {
      const data = await api("/blocked-words", { method: "PUT", body: JSON.stringify({ words: next }) });
      words = data.words;
      renderWords();
      toast(message);
      loadStats();
    } catch (error) { toast(error.message); }
  }
  function renderWords() {
    $("word-count").textContent = words.length ? words.length + " blocked" : "Nothing blocked yet. Add the words people shouldn’t use.";
    $("chips").replaceChildren(...[...words].sort((a, b) => a.localeCompare(b)).map((word) =>
      el("span", { class: "chip" }, word, el("button", { title: "Unblock “" + word + "”", "aria-label": "Unblock " + word, onclick: () => saveWords(words.filter((w) => w !== word), "Unblocked “" + word + "”") }, "×"))));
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
    if (!text.trim()) { $("test-result").textContent = " "; $("test-result").className = "muted"; return; }
    try {
      const { match } = await api("/blocked-words/test", { method: "POST", body: JSON.stringify({ text }) });
      $("test-result").textContent = match ? "Blocked: “" + match + "”" : "Allowed";
      $("test-result").className = match ? "bad" : "ok";
    } catch (error) { $("test-result").textContent = error.message; }
  }
  $("test-text").addEventListener("input", () => { clearTimeout(testTimer); testTimer = setTimeout(testSentence, 200); });

  $("refresh").addEventListener("click", () => { loadStats(); loadNotes(); if (selected) openNote(selected); });

  async function start() {
    $("login").classList.add("hidden");
    $("app").classList.remove("hidden");
    await Promise.all([loadStats(), loadNotes()]);
  }

  api("/session").then((s) => (s.signedIn ? start() : showLogin())).catch(() => showLogin());
})();
</script>
</body>
</html>`;
}
