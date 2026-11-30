import { Bot, InlineKeyboard } from "grammy";

const token = process.env.BOT_TOKEN;

if (!token) {
  throw new Error("BOT_TOKEN is missing!");
}

const bot = new Bot(token);

const keyboard = new InlineKeyboard()
  .text("🛒 خرید اشتراک", "buy")
  .row()
  .text("🔄 تمدید اشتراک", "renew")
  .row()
  .text("👤 حساب کاربری", "account")
  .row()
  .text("💰 کیف پول", "wallet")
  .row()
  .text("📖 راهنما", "guide")
  .row()
  .text("🎧 پشتیبانی", "support");

bot.command("start", async (ctx) => {
  await ctx.reply(
    `سلام ${ctx.from.first_name} عزیز! 👋

به Nexora VPN خوش اومدی 💎

برای استفاده از خدمات، از منوی زیر انتخاب کن:`,
    { reply_markup: keyboard }
  );
});

bot.command("help", async (ctx) => {
  await ctx.reply("برای شروع دستور /start را ارسال کن.");
});

bot.callbackQuery("buy", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("🛒 بخش خرید اشتراک به‌زودی فعال می‌شود.");
});

bot.callbackQuery("renew", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("🔄 بخش تمدید اشتراک به‌زودی فعال می‌شود.");
});

bot.callbackQuery("account", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(`👤 شناسه تلگرام شما: ${ctx.from.id}`);
});

bot.callbackQuery("wallet", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("💰 موجودی کیف پول شما: ۰ تومان");
});

bot.callbackQuery("guide", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("📖 برای خرید اشتراک از بخش خرید استفاده کنید.");
});

bot.callbackQuery("support", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("🎧 برای پشتیبانی با مدیر ربات تماس بگیرید.");
});

bot.catch((err) => {
  console.error("Bot error:", err);
});

bot.start();
console.log("Nexora VPN is running!");
