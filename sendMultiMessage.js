const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

class WhatsAppMultiSender {
    constructor() {
        this.client = new Client({
            authStrategy: new LocalAuth(),
            puppeteer: {
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            }
        });

        this.isReady = false;
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Event ketika QR Code muncul
        this.client.on('qr', (qr) => {
            console.log('Scan QR Code dengan WhatsApp:');
            qrcode.generate(qr, { small: true });
        });

        // Event ketika client siap
        this.client.on('ready', () => {
            console.log('✅ WhatsApp Client siap!');
            this.isReady = true;
        });

        // Event ketika terjadi error
        this.client.on('auth_failure', (msg) => {
            console.error('❌ Autentikasi gagal:', msg);
        });

        this.client.on('disconnected', (reason) => {
            console.log('❌ Client terputus:', reason);
            this.isReady = false;
        });
    }

    // Fungsi untuk mengirim pesan tunggal
    async sendSingleMessage(phoneNumber, message) {
        try {
            // Format nomor: tambahkan @c.us untuk ID WhatsApp
            const chatId = phoneNumber.includes('@c.us') ? phoneNumber : `${phoneNumber}@c.us`;
            
            const result = await this.client.sendMessage(chatId, message);
            console.log(`✅ Pesan terkirim ke ${phoneNumber}`);
            return {
                success: true,
                phoneNumber,
                messageId: result.id.id,
                timestamp: result.timestamp
            };
        } catch (error) {
            console.error(`❌ Gagal kirim ke ${phoneNumber}:`, error.message);
            return {
                success: false,
                phoneNumber,
                error: error.message
            };
        }
    }

    // Fungsi untuk mengirim multi pesan
    async sendMultiMessages(recipients) {
        if (!this.isReady) {
            throw new Error('Client belum siap. Tunggu sampai QR Code di-scan.');
        }

        console.log(`📨 Memulai pengiriman ke ${recipients.length} penerima...`);
        
        const results = [];
        const promises = [];

        // Kirim semua pesan secara parallel
        for (const recipient of recipients) {
            const { phoneNumber, message } = recipient;
            
            // Validasi nomor
            if (!phoneNumber || !message) {
                results.push({
                    success: false,
                    phoneNumber: phoneNumber || 'unknown',
                    error: 'Nomor atau pesan tidak valid'
                });
                continue;
            }

            // Bersihkan nomor (hapus spasi, tanda +, dll)
            const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
            if (cleanNumber.length < 10) {
                results.push({
                    success: false,
                    phoneNumber: cleanNumber,
                    error: 'Nomor tidak valid (minimal 10 digit)'
                });
                continue;
            }

            // Tambahkan ke promise queue
            promises.push(this.sendSingleMessage(cleanNumber, message));
        }

        // Tunggu semua pengiriman selesai
        const sentResults = await Promise.allSettled(promises);
        
        // Proses hasil
        sentResults.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                results.push(result.value);
            } else {
                results.push({
                    success: false,
                    phoneNumber: recipients[index]?.phoneNumber || 'unknown',
                    error: result.reason?.message || 'Unknown error'
                });
            }
        });

        // Statistik pengiriman
        const stats = {
            total: results.length,
            success: results.filter(r => r.success).length,
            failed: results.filter(r => !r.success).length,
            results
        };

        console.log(`📊 Selesai! Berhasil: ${stats.success}, Gagal: ${stats.failed}`);
        return stats;
    }

    // Fungsi untuk mengirim pesan dengan delay (rate limiting)
    async sendMultiMessagesWithDelay(recipients, delayMs = 1000) {
        if (!this.isReady) {
            throw new Error('Client belum siap. Tunggu sampai QR Code di-scan.');
        }

        console.log(`📨 Memulai pengiriman dengan delay ${delayMs}ms...`);
        
        const results = [];

        for (const recipient of recipients) {
            const { phoneNumber, message } = recipient;
            
            try {
                const cleanNumber = phoneNumber.replace(/[^0-9]/g, '');
                if (cleanNumber.length < 10) {
                    throw new Error('Nomor tidak valid');
                }

                const result = await this.sendSingleMessage(cleanNumber, message);
                results.push(result);
                
                // Delay sebelum kirim berikutnya
                if (recipients.indexOf(recipient) < recipients.length - 1) {
                    await this.delay(delayMs);
                }
            } catch (error) {
                results.push({
                    success: false,
                    phoneNumber: phoneNumber || 'unknown',
                    error: error.message
                });
            }
        }

        const stats = {
            total: results.length,
            success: results.filter(r => r.success).length,
            failed: results.filter(r => !r.success).length,
            results
        };

        console.log(`📊 Selesai! Berhasil: ${stats.success}, Gagal: ${stats.failed}`);
        return stats;
    }

    // Fungsi untuk mengirim pesan dengan media
    async sendMediaMessage(phoneNumber, mediaPath, caption = '') {
        try {
            const chatId = phoneNumber.includes('@c.us') ? phoneNumber : `${phoneNumber}@c.us`;
            
            const media = require('fs').createReadStream(mediaPath);
            const result = await this.client.sendMessage(chatId, media, {
                caption: caption,
                sendMediaAsDocument: false
            });
            
            console.log(`✅ Media terkirim ke ${phoneNumber}`);
            return {
                success: true,
                phoneNumber,
                messageId: result.id.id,
                timestamp: result.timestamp
            };
        } catch (error) {
            console.error(`❌ Gagal kirim media ke ${phoneNumber}:`, error.message);
            return {
                success: false,
                phoneNumber,
                error: error.message
            };
        }
    }

    // Utility: delay function
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Inisialisasi client
    async initialize() {
        await this.client.initialize();
        // Tunggu sampai client siap
        return new Promise((resolve) => {
            if (this.isReady) {
                resolve();
            } else {
                this.client.on('ready', () => {
                    resolve();
                });
            }
        });
    }

    // Close client
    async destroy() {
        await this.client.destroy();
        console.log('👋 Client ditutup');
    }
}

module.exports = WhatsAppMultiSender;