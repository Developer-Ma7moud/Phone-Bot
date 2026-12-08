# Phone-Bot — Cloudflare Worker

لوحة إدارة عربية لبوت Telegram تعمل على Cloudflare Workers وKV. تشمل إدارة إعدادات القناة، مسارًا قابلًا للتغيير للوحة، تسجيل دخول، موافقة صريحة قبل إرسال الدعوات، وتحويل قائمة User IDs مفصولة بفاصلة أو أسطر إلى دعوات فردية. يوجد رد AI اختياري عبر OpenAI Chat Completions.

## حدود Telegram المهمة

- لا يقوم هذا المشروع بإضافة أشخاص إلى قناة أو مجموعة تلقائيًا، ولا يرسل دعوات جماعية لأشخاص لم يوافقوا. المستخدم يبدأ البوت ويضغط زر الموافقة؛ بعد ذلك فقط يمكن للأدمن إرسال دعوة خاصة به.
- Telegram Bot API لا يتيح تحويل رقم الهاتف أو `@username` إلى User ID ولا يسمح للبوت بمراسلة مستخدم لم يبدأ محادثة معه. أدخل User IDs الرقمية فقط؛ الأرقام الهاتفية والـ usernames تُعرض ضمن `ignored`.
- يجب أن يكون البوت مشرفًا في القناة مع صلاحية إنشاء روابط الدعوة.

## الإعداد والنشر

1. أنشئ KV namespace ثم ضع معرّفه بدل `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` في `wrangler.toml`.
2. اضبط الأسرار (لا تضعها في الملفات أو KV):

```sh
npx wrangler secret put BOT_TOKEN
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler secret put WEBHOOK_SECRET
# اختياري للذكاء الاصطناعي
npx wrangler secret put AI_API_KEY
```

استخدم قيمة عشوائية طويلة لـ `SESSION_SECRET` و`WEBHOOK_SECRET`، وكلمة مرور قوية لـ `ADMIN_PASSWORD`.

3. ثبّت Wrangler وانشر:

```sh
npm install --save-dev wrangler
npx wrangler deploy
```

4. اربط Telegram webhook بعنوان Worker مع secret token:

```sh
curl -X POST "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook" \
  -d "url=https://YOUR-WORKER.workers.dev/telegram/webhook" \
  -d "secret_token=${WEBHOOK_SECRET}"
```

افتح `https://YOUR-WORKER.workers.dev/admin` وسجّل الدخول. غيّر مسار اللوحة إلى قيمة يصعب تخمينها من الإعدادات. بعد التغيير افتح المسار الجديد مباشرة.

## إدخال القوائم

من لوحة الأدمن أدخل Telegram User IDs مفصولة بفواصل أو أسطر، مثل:

```text
123456789, 987654321
```

يمكن أيضًا إدخال TXT/CSV يدويًا بنسخ محتواه في مربع الإدخال. تتم إزالة التكرار، والحد الأقصى 100 ID في الطلب الواحد. يجب أن يكون كل مستلم قد وافق مسبقًا من البوت؛ رابط الدعوة فردي لمستخدم واحد وينتهي بعد 24 ساعة. `/stop` يلغي الموافقة.

## AI

اضبط `AI_API_KEY` كـ Worker Secret، ثم فعّل الخيار وحدد الموديل من لوحة التحكم. يستخدم التكامل نقطة OpenAI الثابتة، ولا يقبل رابط API يقدمه زائر اللوحة، لتجنب توجيه طلبات العامل إلى وجهات عشوائية. الردود محدودة بـ 500 token.

## ملاحظات تشغيل وأمان

- KV مناسبة للإعدادات ومؤشر الموافقة لهذا الاستخدام الأساسي. عند التوسع استخدم D1 لسجل عمليات واستعلامات أكثر تعقيدًا.
- حماية تسجيل الدخول تحد المحاولات لكل عنوان IP لمدة 15 دقيقة، والجلسة موقعة وتستمر 8 ساعات.
- ضع Cloudflare Turnstile أو Access أمام لوحة الإدارة عند النشر العام، واستخدم نطاقًا مخصصًا وHTTPS.
- لا ترفع قوائم أرقام أشخاص أو تستخدم النظام للإزعاج؛ احصل على موافقة المستخدمين والتزم بقواعد Telegram والقوانين المحلية.
