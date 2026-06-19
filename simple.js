const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

// Daftar penerima
const recipients = [
    { phone: '', message: 'ini test mas' },
     { phone: '6289621284627', message: 'ini test mas' },
     { phone: '6289621284627', message: 'ini test mas' },
      { phone: '6289621284627', message: 'ini test mas' },
       { phone: '6289621284627', message: 'ini test mas' },
];

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: true }
});

// Event QR Code
client.on('qr', (qr) => {
    qrcode.generate(qr, { small: true });
});

// Event siap
client.on('ready', async () => {
    console.log('✅ WhatsApp siap!');
    
    // Kirim pesan ke semua penerima
    for (const recipient of recipients) {
        try {
            const chatId = `${recipient.phone}@c.us`;
            await client.sendMessage(chatId, recipient.message);
            console.log(`✅ Pesan terkirim ke ${recipient.phone}`);
            
            // Delay 1 detik
            await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
            console.error(`❌ Gagal kirim ke ${recipient.phone}:`, error.message);
        }
    }
    
    console.log('📊 Semua pesan terkirim!');
    await client.destroy();
});

// Jalankan
client.initialize();