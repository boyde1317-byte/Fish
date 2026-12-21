const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cfg = require('./config.json');

const delivery = cfg.delivery || {};
const token = delivery.telegramToken;
const zipFile = path.resolve(__dirname, delivery.zipFile || 'm365-kit.zip');
const licensesDir = path.resolve(__dirname, delivery.licensesDir || 'licenses');
const priceStars = Number(delivery.priceStars) || 2000;
let offset = 0;

if (!token) {
  console.error('Set delivery.telegramToken in config.json before running delivery.js.');
  process.exit(1);
}

async function telegram(method, body, timeoutMs = 10000) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.description || `Telegram HTTP ${response.status}`);
  return data.result;
}

function licenseFile(chargeId) {
  const safeId = String(chargeId).replace(/[^0-9A-Za-z_-]/g, '_').slice(0, 100);
  return path.join(licensesDir, `${safeId}.json`);
}

async function issueLicense(message) {
  const payment = message.successful_payment;
  const file = licenseFile(payment.telegram_payment_charge_id);
  let license;

  // Telegram retries updates. Reusing the charge-id file prevents duplicate sales and keys.
  if (fs.existsSync(file)) {
    license = JSON.parse(fs.readFileSync(file, 'utf8'));
  } else {
    license = {
      licenseKey: `M365-${crypto.randomBytes(12).toString('hex').toUpperCase()}`,
      buyerTelegramId: message.from.id,
      telegramPaymentChargeId: payment.telegram_payment_charge_id,
      priceStars: payment.total_amount,
      soldAt: new Date().toISOString()
    };
    fs.mkdirSync(licensesDir, { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(license, null, 2)}\n`, { mode: 0o600 });
  }

  const form = new FormData();
  form.append('chat_id', String(message.chat.id));
  form.append('caption', `Your M365 Kit license: ${license.licenseKey}`);
  form.append('document', new Blob([fs.readFileSync(zipFile)], { type: 'application/zip' }), path.basename(zipFile));

  const response = await fetch(`https://api.telegram.org/bot${token}/sendDocument`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.description || `Telegram HTTP ${response.status}`);
  console.log(`Delivered ${license.licenseKey} to Telegram user ${message.from.id}`);
}

async function handleUpdate(update) {
  if (update.pre_checkout_query) {
    await telegram('answerPreCheckoutQuery', {
      pre_checkout_query_id: update.pre_checkout_query.id,
      ok: true
    });
    return;
  }

  if (update.message && update.message.successful_payment) {
    await issueLicense(update.message);
    return;
  }

  if (update.message && update.message.text && update.message.text.startsWith('/start')) {
    await telegram('sendInvoice', {
      chat_id: update.message.chat.id,
      title: 'M365 Kit v1',
      description: 'The complete zero-dependency kit, delivered immediately as a ZIP.',
      payload: `kit-sale-${update.message.message_id}`,
      currency: 'XTR',
      prices: [{ label: 'M365 Kit', amount: priceStars }]
    });
  }
}

async function poll() {
  while (true) {
    try {
      const updates = await telegram('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message', 'pre_checkout_query']
      }, 35000);
      for (const update of updates) {
        await handleUpdate(update);
        offset = update.update_id + 1;
      }
    } catch (err) {
      console.error(`Delivery bot: ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

console.log(`Delivery bot running. ZIP: ${zipFile}; price: ${priceStars} Stars.`);
poll();
