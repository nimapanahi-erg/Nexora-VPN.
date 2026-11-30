# Nexora VPN Telegram Bot

A grammY Telegram sales bot with plan selection, manual receipt review, and admin-delivered VPN configurations.

## FadeHost environment variables

Set these in FadeHost (do not put secrets in GitHub):

- `BOT_TOKEN`: Telegram bot token from BotFather.
- `ADMIN_ID`: your numeric Telegram user ID (send `/id` to the bot).
- `PLAN_30_PRICE`, `PLAN_90_PRICE`, `PLAN_180_PRICE`: prices in toman, digits only.
- `PAYMENT_TEXT`: payment instructions shown to customers.
- `SUPPORT_TEXT`: support contact text.

FadeHost's `TELEGRAM_BOT_TOKEN` can also be used if it maps to `BOT_TOKEN`.

## Order flow

1. Customer selects a plan.
2. Bot displays payment instructions and asks for a receipt.
3. Receipt is forwarded to the admin for review.
4. Admin approves the payment.
5. Admin sends the purchased config with `/deliver ORDER_ID CONFIG`.

Orders are stored in `nexora-data.json` in the app working directory. Ensure the hosting platform preserves this file across restarts/redeploys before using this for live sales.

## Admin commands

- `/admin`: basic admin summary.
- `/deliver ORDER_ID CONFIG`: send the config after payment approval.
