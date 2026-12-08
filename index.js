import { Bot, InlineKeyboard } from "grammy";
import fs from "node:fs/promises";
import http from "node:http";

const TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || 0);
const PAYMENT_TEXT = process.env.PAYMENT_TEXT || "اطلاعات پرداخت هنوز توسط مدیریت تنظیم نشده است.";
const SUPPORT_TEXT = process.env.SUPPORT_TEXT || "برای پشتیبانی با مدیر ربات تماس بگیرید.";
const DB_FILE = process.env.DB_FILE || "./nexora-data.json";
const WEBAPP_URL = process.env.WEBAPP_URL || "";

if (!TOKEN) throw new Error("BOT_TOKEN / TELEGRAM_BOT_TOKEN is missing");
if (!ADMIN_ID) console.warn("ADMIN_ID is not set. Admin features are disabled.");

const bot = new Bot(TOKEN);
const plans = [
  { id: "tun10", category: "tunnel", title: "تانل ویژه | ۱۰ گیگ", price: 45000 },
  { id: "tun20", category: "tunnel", title: "تانل ویژه | ۲۰ گیگ", price: 90000 },
  { id: "tun30", category: "tunnel", title: "تانل ویژه | ۳۰ گیگ", price: 125000 },
  { id: "tun40", category: "tunnel", title: "تانل ویژه | ۴۰ گیگ", price: 165000 },
  { id: "tunCustom", category: "tunnel", title: "تانل ویژه | حجم دلخواه", custom: true, unitPrice: 3500 },
  { id: "ideal10", category: "ideal", title: "ایده‌آل | ۱۰ گیگ", price: 25000 },
  { id: "ideal20", category: "ideal", title: "ایده‌آل | ۲۰ گیگ", price: 49000 },
  { id: "ideal40", category: "ideal", title: "ایده‌آل | ۴۰ گیگ", price: 59000 },
  { id: "ideal50", category: "ideal", title: "ایده‌آل | ۵۰ گیگ", price: 69000 },
  { id: "ideal60", category: "ideal", title: "ایده‌آل | ۶۰ گیگ", price: 79000 },
  { id: "idealCustom", category: "ideal", title: "ایده‌آل | حجم دلخواه", custom: true, unitPrice: 1500 },
  { id: "wg10", category: "wireguard", title: "وایرگارد | ۱۰ گیگ", price: 33000 },
  { id: "wg20", category: "wireguard", title: "وایرگارد | ۲۰ گیگ", price: 62000 },
  { id: "wg30", category: "wireguard", title: "وایرگارد | ۳۰ گیگ", price: 87000 },
  { id: "wg40", category: "wireguard", title: "وایرگارد | ۴۰ گیگ", price: 108000 },
  { id: "wgCustom", category: "wireguard", title: "وایرگارد | حجم دلخواه", custom: true, unitPrice: 2400 },
  { id: "special20", category: "discount", title: "🔥 فیلترشکن ویژه | 🇺🇸 آمریکا 🇹🇷 ترکیه 🇩🇪 آلمان", price: 20000 }
];

let db = { orders: {}, users: {} };
const waitingForReceipt = new Set();

async function loadDb() {
  try {
    db = JSON.parse(await fs.readFile(DB_FILE, "utf8"));
    if (!db.orders) db.orders = {};
    if (!db.users) db.users = {};
  } catch {
    await saveDb();
  }
}
async function saveDb() {
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}
const mainMenu = () => {
  const rows = [];
  if (WEBAPP_URL) rows.push([{ text: "💜 فروشگاه Nexora", web_app: { url: WEBAPP_URL } }]);
  rows.push([
    { text: "🛍 خرید اشتراک", callback_data: "buy", style: "danger" },
    { text: "🔄 تمدید اشتراک", callback_data: "buy" }
  ]);
  rows.push([
    { text: "👤 حساب من", callback_data: "account" },
    { text: "📘 راهنما", callback_data: "guide" }
  ]);
  rows.push([{ text: "🎧 پشتیبانی", callback_data: "support" }]);
  return { inline_keyboard: rows };
};
const money = (n) => n.toLocaleString("en-US") + " تومان";
const categoryNames = { tunnel: "🔵 تانل ویژه", ideal: "🟣 ایده‌آل", wireguard: "🟢 وایرگارد", discount: "🔥 تخفیف ویژه" };
const categoryMenu = () => new InlineKeyboard()
  .text("🔵 تانل ویژه | حجمی", "category:tunnel").row()
  .text("🟣 ایده‌آل | حجمی", "category:ideal").row()
  .text("🟢 وایرگارد | حجمی", "category:wireguard").row()
  .text("🔥 تخفیف ویژه", "category:discount").row()
  .text("🏠 منوی اصلی", "home");
const productMenu = (category) => {
  const style = "primary";
  const rows = plans.filter(item => item.category === category).map(p => {
    const shortName = p.custom ? "📦 حجم دلخواه" : p.title.replace("د اکونومی | ", "").replace("تانل ویژه | ", "").replace("وایرگارد | ", "");
    const price = p.custom ? "هر گیگ " + money(p.unitPrice) : money(p.price);
    return [
      { text: shortName, callback_data: "product:" + p.id, style },
      { text: price, callback_data: "product:" + p.id, style }
    ];
  });
  rows.push([
    { text: "⬅️ دسته‌بندی‌ها", callback_data: "buy", style: "primary" },
    { text: "🏠 خانه", callback_data: "home", style: "primary" }
  ]);
  return { inline_keyboard: rows };
};
const catalogText = "╭──────────────╮\\n   💜 فروشگاه NEXORA\\n╰──────────────╯\\n\\nمحصول موردنظرت رو از فهرست زیر انتخاب کن:";
const styledButton = (text, data, style) => ({ text, callback_data: data, style });
const catalogMenu = () => {
  const rows = [[
    styledButton("🛍 محصول", "catalog:noop", "primary"),
    styledButton("💰 مبلغ", "catalog:noop", "primary")
  ]];
  const categoryStyles = { tunnel: "primary", ideal: "primary", wireguard: "primary", discount: "primary" };
  plans.forEach((p) => {
    const name = p.title.replace("د اکونومی | ", "").replace("تانل ویژه | ", "").replace("وایرگارد | ", "");
    const price = p.custom ? "هر گیگ " + money(p.unitPrice) : money(p.price);
    const style = categoryStyles[p.category] || "primary";
    rows.push([
      styledButton(name, "product:" + p.id, style),
      styledButton(price, "product:" + p.id, style)
    ]);
  });
  rows.push([
    styledButton("🏠 منوی اصلی", "home", "primary"),
    styledButton("🎧 پشتیبانی", "support", "success")
  ]);
  return { inline_keyboard: rows };
};
const statusLabel = (status) => ({ awaiting_receipt: "در انتظار رسید", receipt_submitted: "رسید ارسال شده", paid: "پرداخت تأیید شده", rejected: "رسید رد شده", delivered: "تحویل شده" }[status] || status);
const isAdmin = (ctx) => ADMIN_ID && ctx.from?.id === ADMIN_ID;

bot.command("start", async (ctx) => {
  db.users[String(ctx.from.id)] = { id: ctx.from.id, name: ctx.from.first_name || "", username: ctx.from.username || "" };
  await saveDb();
  await ctx.reply(
    `╭──────────────╮
       💜 NEXORA VPN
╰──────────────╯

سلام ${ctx.from.first_name || "دوست عزیز"}! 👋
به فروشگاه نکسا خوش اومدی.

🛡 سرویس موردنظرت رو انتخاب کن:
💳 خرید و تمدید آسان
👤 مشاهده حساب کاربری
🎧 پشتیبانی و راهنمایی

از دکمه‌های پایین استفاده کن.`,
    { reply_markup: mainMenu() }
  );
});
bot.on("message:web_app_data", async (ctx) => {
  let payload;
  try { payload = JSON.parse(ctx.message.web_app_data.data); } catch { return ctx.reply("درخواست نامعتبر بود. دوباره از منوی ربات وارد شو."); }
  const action = payload?.action;
  if (action === "buy") return ctx.reply(catalogText, { reply_markup: catalogMenu() });
  if (action === "account") {
    const orders = Object.values(db.orders).filter(o => o.userId === ctx.from.id);
    const latest = orders.sort((a,b) => b.createdAt.localeCompare(a.createdAt))[0];
    return ctx.reply(`╭──────────────╮\n       👤 حساب من\n╰──────────────╯\n\n🆔 شناسه: ${ctx.from.id}\n📦 تعداد سفارش‌ها: ${orders.length}\n🧾 آخرین سفارش: ${latest ? latest.id : "هنوز سفارشی نداری"}\n📍 وضعیت: ${latest ? statusLabel(latest.status) : "—"}`);
  }
  if (action === "guide") return ctx.reply("╭──────────────╮\n        📘 راهنمای خرید\n╰──────────────╯\n\n۱) سرویس و حجم دلخواهت رو انتخاب کن.\n۲) مبلغ نمایش‌داده‌شده رو پرداخت کن.\n۳) عکس رسید رو همین‌جا بفرست.\n۴) بعد از بررسی، کانفیگ برات ارسال می‌شه.\n\nبرای لغو فرایند از /cancel استفاده کن.");
  if (action === "support") return ctx.reply(SUPPORT_TEXT);
  return ctx.reply("برای استفاده از فروشگاه، دوباره /start را بزن.");
});
bot.command("id", (ctx) => ctx.reply(`شناسه تلگرام شما: ${ctx.from.id}`));
bot.command("help", (ctx) => ctx.reply("برای شروع /start را بزنید."));

bot.callbackQuery("catalog:noop", async (ctx) => { await ctx.answerCallbackQuery(); });

bot.callbackQuery("buy", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("╭──────────────╮\n       💜 انتخاب نوع محصول\n╰──────────────╯\n\nیکی از سرویس‌های زیر رو انتخاب کن:", { reply_markup: categoryMenu() });
});
bot.callbackQuery(/^category:(tunnel|ideal|wireguard|discount)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const category = ctx.match[1];
  const heading = categoryNames[category];
  const items = plans.filter(p => p.category === category).map((p, i) => {
    const label = p.custom ? "حجم دلخواه" : p.title.replace("د اکونومی | ", "").replace("تانل ویژه | ", "").replace("وایرگارد | ", "");
    const price = p.custom ? "هر گیگ " + money(p.unitPrice) : money(p.price);
    const marker = ["🟣", "💜", "🔮", "✨", "💎", "🌟"][i % 6];
    return "╭──────────────\n" + marker + "  " + label + "\n💰 " + price + "\n╰──────────────";
  }).join("\n\n");
  const headingText = "╭━━━━━━━━━━━━━━━━╮\n     💜 " + heading + " 💜\n╰━━━━━━━━━━━━━━━━╯";
  await ctx.reply(headingText + "\n\n" + items + "\n\n👇 یکی از دکمه‌های زیر رو برای ثبت سفارش بزن:", { reply_markup: productMenu(category) });
});
bot.callbackQuery(/^product:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const plan = plans.find(p => p.id === ctx.match[1]);
  if (!plan) return ctx.reply("این محصول پیدا نشد.");
  if (plan.custom) return ctx.reply("╭──────────────╮\n      📦 حجم دلخواه\n╰──────────────╯\n\n💰 قیمت هر گیگ: " + money(plan.unitPrice) + "\n\nبرای ثبت حجم دلخواه با پشتیبانی هماهنگ کن:\n" + SUPPORT_TEXT);
  const orderId = "NX" + Date.now().toString(36).toUpperCase();
  db.orders[orderId] = {
    id: orderId, userId: ctx.from.id, name: ctx.from.first_name || "",
    planId: plan.id, plan: plan.title, price: plan.price,
    status: "awaiting_receipt", createdAt: new Date().toISOString()
  };
  await saveDb();
  waitingForReceipt.add(ctx.from.id);
  await ctx.reply(
    `╭──────────────╮\n       💜 سفارش شما\n╰──────────────╯\n\n✅ سفارش با موفقیت ثبت شد.\n\n📦 محصول: ${plan.title}\n💰 مبلغ قابل پرداخت: ${money(plan.price)}\n🧾 کد سفارش: ${orderId}\n\n╭━━━━━━ 💳 پرداخت کارت‌به‌کارت ━━━━━━╮\n\n${PAYMENT_TEXT}\n\n╰━━━━━━━━━━━━━━━━━━━━╯\n\n⚠️ فقط مبلغ دقیق سفارش رو واریز کن.\n📸 بعد از پرداخت، عکس رسید رو همین‌جا بفرست.\n🧾 کد سفارش رو نگه دار.\n\nبرای لغو: /cancel`
  );
});
bot.command("cancel", async (ctx) => {
  waitingForReceipt.delete(ctx.from.id);
  await ctx.reply("ارسال رسید لغو شد. برای شروع دوباره /start را بزن.");
});
bot.on(["message:photo", "message:document", "message:text"], async (ctx, next) => {
  if (!waitingForReceipt.has(ctx.from.id) || ctx.from.id === ADMIN_ID) return next();
  if (ctx.message.text?.startsWith("/")) return next();
  const order = Object.values(db.orders).find(o => o.userId === ctx.from.id && o.status === "awaiting_receipt");
  if (!order) { waitingForReceipt.delete(ctx.from.id); return next(); }
  order.status = "receipt_submitted";
  order.receiptMessageId = ctx.message.message_id;
  await saveDb();
  waitingForReceipt.delete(ctx.from.id);
  await ctx.reply("╭──────────────╮\n       📨 رسید دریافت شد\n╰──────────────╯\n\nرسید پرداختت برای بررسی ارسال شد.\nبعد از تأیید، کانفیگت برات فرستاده می‌شه. 💜");
  if (ADMIN_ID) {
    const kb = new InlineKeyboard().text("✅ تأیید پرداخت", `approve:${order.id}`).text("❌ رد رسید", `reject:${order.id}`);
    await bot.api.sendMessage(ADMIN_ID,
      `🧾 رسید جدید\nسفارش: ${order.id}\nکاربر: ${order.name}\nشناسه: ${order.userId}\nپلن: ${order.plan}\nمبلغ: ${money(order.price)}\n\nبرای ارسال کانفیگ: /deliver ${order.id} CONFIG`,
      { reply_markup: kb }
    );
    await bot.api.copyMessage(ADMIN_ID, ctx.chat.id, ctx.message.message_id).catch(() => {});
  }
});
bot.callbackQuery(/^approve:(.+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return ctx.answerCallbackQuery({ text: "دسترسی ندارید", show_alert: true });
  const order = db.orders[ctx.match[1]];
  if (!order) return ctx.answerCallbackQuery({ text: "سفارش پیدا نشد", show_alert: true });
  order.status = "paid";
  await saveDb();
  await ctx.answerCallbackQuery("پرداخت تأیید شد");
  await ctx.reply(`پرداخت سفارش ${order.id} تأیید شد. حالا کانفیگ را با دستور زیر ارسال کن:\n/deliver ${order.id} CONFIG`);
  await bot.api.sendMessage(order.userId, "✅ پرداختت تأیید شد. کانفیگت در حال آماده‌سازی است.");
});
bot.callbackQuery(/^reject:(.+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return ctx.answerCallbackQuery({ text: "دسترسی ندارید", show_alert: true });
  const order = db.orders[ctx.match[1]];
  if (!order) return ctx.answerCallbackQuery({ text: "سفارش پیدا نشد", show_alert: true });
  order.status = "rejected";
  await saveDb();
  await ctx.answerCallbackQuery("رسید رد شد");
  await bot.api.sendMessage(order.userId, "❌ رسید پرداخت تأیید نشد. لطفاً با پشتیبانی تماس بگیر.");
});
bot.command("deliver", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("این دستور فقط برای مدیریت فعال است.");
  const parts = (ctx.message.text || "").split(" ");
  const orderId = parts[1];
  const config = parts.slice(2).join(" ").trim();
  const order = db.orders[orderId];
  if (!order || !config) return ctx.reply("فرمت صحیح:\n/deliver ORDER_ID CONFIG");
  if (order.status !== "paid") return ctx.reply("ابتدا باید پرداخت سفارش را تأیید کنی.");
  await bot.api.sendMessage(order.userId, `🎉 اشتراک Nexora VPN آماده است!\n\nپلن: ${order.plan}\nکانفیگ:\n${config}\n\nاز اتصال لذت ببر 💎`);
  order.status = "delivered";
  order.deliveredAt = new Date().toISOString();
  await saveDb();
  await ctx.reply(`✅ کانفیگ سفارش ${orderId} ارسال شد.`);
});
bot.callbackQuery("account", async (ctx) => {
  await ctx.answerCallbackQuery();
  const orders = Object.values(db.orders).filter(o => o.userId === ctx.from.id);
  const latest = orders.sort((a,b) => b.createdAt.localeCompare(a.createdAt))[0];
  await ctx.reply(`👤 حساب کاربری\nشناسه: ${ctx.from.id}\nتعداد سفارش‌ها: ${orders.length}\nآخرین سفارش: ${latest ? latest.id + " — " + latest.status : "نداری"}`);
});
bot.callbackQuery("guide", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("📖 راهنما\n۱) پلن موردنظر را انتخاب کن.\n۲) مبلغ را طبق اطلاعات پرداخت واریز کن.\n۳) تصویر رسید را ارسال کن.\n۴) پس از تأیید، کانفیگ برایت ارسال می‌شود.");
});
bot.callbackQuery("support", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(SUPPORT_TEXT);
});
bot.callbackQuery("home", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("╭──────────────╮\n       💜 NEXORA VPN\n╰──────────────╯\n\nاز منوی زیر یکی از گزینه‌ها رو انتخاب کن:", { reply_markup: mainMenu() });
});
bot.command("admin", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("دسترسی ندارید.");
  const pending = Object.values(db.orders).filter(o => ["receipt_submitted", "paid"].includes(o.status));
  await ctx.reply(`پنل مدیریت Nexora VPN\nتعداد کاربران ثبت‌شده: ${Object.keys(db.users).length}\nسفارش‌های در انتظار/تأییدشده: ${pending.length}\n\nارسال کانفیگ:\n/deliver ORDER_ID CONFIG`);
});
bot.catch((err) => console.error("Nexora bot error:", err));
await loadDb();
bot.start();
console.log("Nexora VPN is running.");

// Serve the purple Telegram Mini App storefront over the hosting platform's HTTPS domain.
const webServer = http.createServer(async (req, res) => {
  if (req.url === "/" || req.url === "/index.html") {
    try {
      const page = await fs.readFile(new URL("./public/index.html", import.meta.url));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(page);
    } catch { res.writeHead(500); res.end("Storefront is not available."); }
  } else if (req.url === "/health") { res.writeHead(200); res.end("ok"); }
  else { res.writeHead(404); res.end("Not found"); }
});
webServer.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => console.log("Nexora storefront server is running."));
