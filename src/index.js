const DEFAULT_SETTINGS = {
  adminPath: "/admin",
  channelId: "",
  welcomeText: "أهلًا بك! وافق أدناه إذا كنت تريد استقبال دعوة الانضمام للقناة.",
  aiEnabled: false,
  aiModel: "gpt-4o-mini",
};

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>لوحة إدارة البوت</title>
  <style>
    body{font:16px system-ui;background:#f4f6fb;color:#172033;margin:0;padding:24px}main{max-width:760px;margin:auto}section{background:white;border:1px solid #e4e8f0;border-radius:12px;padding:20px;margin:16px 0}label{display:block;font-weight:600;margin:12px 0 5px}input,textarea{box-sizing:border-box;width:100%;padding:11px;border:1px solid #cbd2df;border-radius:8px;font:inherit}textarea{min-height:110px}button{padding:10px 16px;border:0;border-radius:8px;background:#2459d3;color:white;font:inherit;cursor:pointer;margin-top:12px}button.secondary{background:#46536b}.hint{color:#5d687b;font-size:14px}.status{white-space:pre-wrap;margin-top:12px}.row{display:flex;align-items:center;gap:8px}.row input{width:auto}
  </style>
</head>
<body><main><h1>لوحة إدارة البوت</h1>
<section id="login"><h2>تسجيل الدخول</h2><label>كلمة المرور</label><input id="password" type="password" autocomplete="current-password"><button onclick="login()">دخول</button></section>
<div id="app" hidden>
<section><h2>الإعدادات</h2>
<label>مسار لوحة التحكم</label><input id="adminPath" placeholder="/admin"><p class="hint">غيّر المسار إلى قيمة صعبة التخمين، واحفظه قبل تسجيل الخروج.</p>
<label>معرّف القناة</label><input id="channelId" placeholder="-1001234567890"><p class="hint">اجعل البوت مشرفًا في القناة مع صلاحية إنشاء روابط الدعوة.</p>
<label>رسالة البداية</label><textarea id="welcomeText"></textarea>
<label class="row"><input id="aiEnabled" type="checkbox"> تفعيل ردود الذكاء الاصطناعي</label>
<label>اسم الموديل</label><input id="aiModel" placeholder="gpt-4o-mini"><p class="hint">يحتاج التفعيل إلى ضبط AI_API_KEY كـ Worker Secret. الاتصال يستخدم واجهة OpenAI.</p>
<button onclick="saveSettings()">حفظ الإعدادات</button>
</section>
<section><h2>إرسال دعوات بموافقة المستخدم</h2><label>معرّفات Telegram (مفصولة بفاصلة أو سطر جديد)</label><textarea id="recipients" placeholder="123456789, 987654321"></textarea><p class="hint">لن يضيف البوت أحدًا تلقائيًا. سيرسل رابط دعوة محدود الاستخدام فقط لمن بدأ البوت وضغط زر الموافقة. أرقام الهاتف و@username لا يمكن تحويلها إلى User ID عبر Bot API.</p><button onclick="sendInvites()">إرسال روابط الدعوة</button><div id="result" class="status"></div>
</section><button class="secondary" onclick="logout()">تسجيل الخروج</button><div id="status" class="status"></div></div></main>
<script>
const $=id=>document.getElementById(id);
async function api(path,body){const r=await fetch(location.pathname+path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});let j={};try{j=await r.json()}catch{}if(!r.ok)throw Error(j.error||'تعذر إكمال الطلب');return j}
function showError(e){$('status').textContent=e.message}
async function login(){try{await api('/login',{password:$('password').value});$('login').hidden=true;$('app').hidden=false;await load()}catch(e){showError(e)}}
async function load(){try{const s=await api('/api/settings');for(const k of ['adminPath','channelId','welcomeText','aiModel'])$(k).value=s[k]||'';$('aiEnabled').checked=!!s.aiEnabled}catch(e){if(e.message.includes('تسجيل')){$('login').hidden=false;$('app').hidden=true}else showError(e)}}
async function saveSettings(){try{const s=await api('/api/settings',{adminPath:$('adminPath').value,channelId:$('channelId').value,welcomeText:$('welcomeText').value,aiEnabled:$('aiEnabled').checked,aiModel:$('aiModel').value});$('status').textContent='تم الحفظ. مسار لوحة التحكم الحالي: '+s.adminPath}catch(e){showError(e)}}
async function sendInvites(){try{$('result').textContent='جارٍ المعالجة...';const r=await api('/api/invites',{recipients:$('recipients').value});$('result').textContent=JSON.stringify(r,null,2)}catch(e){$('result').textContent=e.message}}
async function logout(){try{await api('/logout',{});location.reload()}catch(e){showError(e)}}
(async()=>{try{await load();if(!$('app').hidden)$('login').hidden=true}catch{}})();
</script></body></html>`;

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });
}
function validPath(value) { return typeof value === "string" && /^\/[A-Za-z0-9_-]{1,48}$/.test(value); }
async function settings(env) {
  return { ...DEFAULT_SETTINGS, ...(await env.DATA.get("settings", "json") || {}) };
}
async function saveSettings(env, value) { await env.DATA.put("settings", JSON.stringify(value)); }
function b64(bytes) { return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}
async function sessionCookie(env) {
  const until = String(Date.now() + 8 * 60 * 60 * 1000);
  const value = `${until}.${await sign(until, env.SESSION_SECRET)}`;
  return `session=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`;
}
async function authorized(request, env) {
  const raw = request.headers.get("cookie") || "";
  const token = raw.split(";").map(x => x.trim()).find(x => x.startsWith("session="))?.slice(8) || "";
  const [until, signature] = token.split(".");
  if (!until || !signature || Number(until) < Date.now()) return false;
  const expected = await sign(until, env.SESSION_SECRET);
  return signature.length === expected.length && [...signature].reduce((ok, c, i) => ok & (c.charCodeAt(0) ^ expected.charCodeAt(i)) === 0, 1) === 1;
}
async function telegram(env, method, payload) {
  if (!env.BOT_TOKEN) throw new Error("لم يتم ضبط BOT_TOKEN كـ Secret");
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.description || "Telegram API error");
  return data.result;
}
function parseIds(input) {
  const values = String(input || "").split(/[\s,;،]+/).map(x => x.trim()).filter(Boolean);
  const ids = [], ignored = [];
  for (const value of values) {
    if (/^\d{5,15}$/.test(value)) ids.push(value);
    else ignored.push(value);
  }
  return { ids: [...new Set(ids)], ignored };
}
async function onTelegramUpdate(update, env) {
  if (update.callback_query) {
    const q = update.callback_query;
    if (q.data === "optin" && q.from?.id) {
      await env.DATA.put(`optin:${q.from.id}`, "yes");
      await telegram(env, "answerCallbackQuery", { callback_query_id: q.id, text: "تم تسجيل موافقتك." });
      await telegram(env, "sendMessage", { chat_id: q.from.id, text: "تم تسجيل موافقتك. يمكنك إيقاف الرسائل في أي وقت بإرسال /stop." });
    }
    return;
  }
  const message = update.message;
  if (!message?.from?.id || message.chat?.type !== "private") return;
  const text = (message.text || "").trim();
  if (text === "/stop") {
    await env.DATA.delete(`optin:${message.from.id}`);
    await telegram(env, "sendMessage", { chat_id: message.chat.id, text: "تم إيقاف دعوات القناة." });
    return;
  }
  if (text === "/start" || text.startsWith("/start ")) {
    const s = await settings(env);
    await telegram(env, "sendMessage", { chat_id: message.chat.id, text: s.welcomeText, reply_markup: { inline_keyboard: [[{ text: "أوافق على استقبال دعوة القناة", callback_data: "optin" }]] } });
    return;
  }
  const s = await settings(env);
  if (s.aiEnabled && env.AI_API_KEY && text && !text.startsWith("/")) {
    const response = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "authorization": `Bearer ${env.AI_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ model: s.aiModel || DEFAULT_SETTINGS.aiModel, messages: [{ role: "user", content: text }], max_tokens: 500 }) });
    if (response.ok) {
      const result = await response.json();
      const answer = result.choices?.[0]?.message?.content;
      if (answer) await telegram(env, "sendMessage", { chat_id: message.chat.id, text: String(answer).slice(0, 4000) });
    }
  }
}

export default {
  async fetch(request, env) {
    if (!env.DATA || !env.SESSION_SECRET || !env.ADMIN_PASSWORD) return json({ error: "اضبط DATA وSESSION_SECRET وADMIN_PASSWORD." }, 500);
    const url = new URL(request.url);
    const s = await settings(env);

    if (url.pathname === "/telegram/webhook" && request.method === "POST") {
      if (env.WEBHOOK_SECRET && request.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET) return new Response("Forbidden", { status: 403 });
      try { await onTelegramUpdate(await request.json(), env); return new Response("ok"); }
      catch (error) { return json({ error: error.message }, 500); }
    }

    const base = s.adminPath;
    if (url.pathname !== base && !url.pathname.startsWith(`${base}/`)) return new Response("Not found", { status: 404 });
    const route = url.pathname.slice(base.length) || "/";
    if (route === "/" && request.method === "GET") return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

    if (route === "/login" && request.method === "POST") {
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      const key = `login-fail:${ip}`;
      const attempts = Number(await env.DATA.get(key) || 0);
      if (attempts >= 5) return json({ error: "محاولات كثيرة. حاول بعد 15 دقيقة." }, 429);
      let body; try { body = await request.json(); } catch { return json({ error: "طلب غير صالح" }, 400); }
      if (typeof body.password !== "string" || body.password !== env.ADMIN_PASSWORD) {
        await env.DATA.put(key, String(attempts + 1), { expirationTtl: 900 });
        return json({ error: "كلمة المرور غير صحيحة" }, 401);
      }
      await env.DATA.delete(key);
      return json({ ok: true }, 200, { "set-cookie": await sessionCookie(env), "cache-control": "no-store" });
    }
    if (route === "/logout" && request.method === "POST") return json({ ok: true }, 200, { "set-cookie": "session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0" });
    if (!(await authorized(request, env))) return json({ error: "يلزم تسجيل الدخول" }, 401);

    if (route === "/api/settings" && request.method === "GET") return json(s, 200, { "cache-control": "no-store" });
    if (route === "/api/settings" && request.method === "POST") {
      let body; try { body = await request.json(); } catch { return json({ error: "طلب غير صالح" }, 400); }
      if (!validPath(body.adminPath)) return json({ error: "مسار اللوحة يجب أن يبدأ بـ / ويحتوي أحرفًا أو أرقامًا أو - _ فقط." }, 400);
      const updated = { ...s, adminPath: body.adminPath, channelId: String(body.channelId || "").trim(), welcomeText: String(body.welcomeText || "").slice(0, 1000), aiEnabled: Boolean(body.aiEnabled), aiModel: String(body.aiModel || DEFAULT_SETTINGS.aiModel).slice(0, 100) };
      await saveSettings(env, updated);
      return json(updated);
    }
    if (route === "/api/invites" && request.method === "POST") {
      let body; try { body = await request.json(); } catch { return json({ error: "طلب غير صالح" }, 400); }
      if (!s.channelId) return json({ error: "حدد معرّف القناة أولًا." }, 400);
      const { ids, ignored } = parseIds(body.recipients);
      if (ids.length > 100) return json({ error: "الحد الأقصى 100 معرّف في الطلب الواحد." }, 400);
      let sent = 0, notOptedIn = 0, failed = 0;
      for (const id of ids) {
        if (await env.DATA.get(`optin:${id}`) !== "yes") { notOptedIn++; continue; }
        try {
          const invite = await telegram(env, "createChatInviteLink", { chat_id: s.channelId, member_limit: 1, expire_date: Math.floor(Date.now() / 1000) + 86400 });
          await telegram(env, "sendMessage", { chat_id: id, text: `هذه دعوة الانضمام للقناة (صالحة 24 ساعة ولمستخدم واحد): ${invite.invite_link}` });
          sent++;
        } catch { failed++; }
      }
      return json({ sent, notOptedIn, failed, ignored, message: "تم إرسال الدعوات للمستخدمين الذين وافقوا مسبقًا فقط." });
    }
    return new Response("Not found", { status: 404 });
  },
};
