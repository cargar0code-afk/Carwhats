import { Client, LocalAuth, Message } from 'whatsapp-web.js';
import QRCode from 'qrcode';
import axios from 'axios';
import fs from 'fs-extra';
import path from 'path';

class WhatsAppClient {
    private static instance: WhatsAppClient;
    private client: Client | null = null;
    private isReady: boolean = false;
    private qrCode: string | null = null;
    private isAuthenticated: boolean = false;
    private configPath = path.join(process.cwd(), 'webhook-config.json');

    private constructor() { }

    public static getInstance(): WhatsAppClient {
        if (!WhatsAppClient.instance) {
            WhatsAppClient.instance = new WhatsAppClient();
        }
        return WhatsAppClient.instance;
    }

    public async getWebhookConfig(): Promise<string | null> {
        try {
            if (await fs.pathExists(this.configPath)) {
                const config = await fs.readJson(this.configPath);
                return config.webhookUrl || process.env.FORWARD_WEBHOOK_URL || null;
            }
            return process.env.FORWARD_WEBHOOK_URL || null;
        } catch (error) {
            console.error('Error reading webhook config:', error);
            return process.env.FORWARD_WEBHOOK_URL || null;
        }
    }

    public async setWebhookConfig(url: string): Promise<void> {
        try {
            await fs.writeJson(this.configPath, { webhookUrl: url });
            console.log('✅ Webhook URL updated:', url);
        } catch (error) {
            console.error('Error writing webhook config:', error);
            throw error;
        }
    }

    public async initialize(): Promise<void> {
        if (this.client) {
            console.log('WhatsApp client already initialized');
            return;
        }

        console.log('Initializing WhatsApp client...');

        this.client = new Client({
            authStrategy: new LocalAuth({
                dataPath: './.wwebjs_auth',
            }),
            puppeteer: {
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox'],
            },
        });

        // QR Code event
        this.client.on('qr', async (qr) => {
            console.log('\n========================================');
            console.log('📱 CÓDIGO QR GENERADO');
            console.log('========================================');
            console.log('Abre tu navegador en: http://localhost:3000/qr');
            console.log('========================================\n');

            // Generate QR code as data URL for web display
            try {
                this.qrCode = await QRCode.toDataURL(qr);
            } catch (error) {
                console.error('Error generating QR code:', error);
            }
        });

        // Ready event
        this.client.on('ready', () => {
            console.log('✅ WhatsApp client is ready!');
            this.isReady = true;
            this.isAuthenticated = true;
            this.qrCode = null; // Clear QR code once authenticated
        });

        // Authenticated event
        this.client.on('authenticated', () => {
            console.log('✅ WhatsApp authenticated successfully');
            this.isAuthenticated = true;
            this.qrCode = null; // Clear QR code once authenticated
        });

        // Authentication failure event
        this.client.on('auth_failure', (msg) => {
            console.error('❌ Authentication failure:', msg);
            this.isReady = false;
        });

        // Disconnected event
        this.client.on('disconnected', (reason) => {
            console.log('⚠️ WhatsApp client disconnected:', reason);
            this.isReady = false;
        });

        // Message received event (triggers for ALL messages, including sent ones)
        this.client.on('message_create', async (message: Message) => {
            await this.handleIncomingMessage(message);
        });

        // Initialize the client
        await this.client.initialize();
    }

    private async handleIncomingMessage(message: Message): Promise<void> {
        try {
            const contact = await message.getContact();
            const chat = await message.getChat();

            const messageData = {
                id: message.id.id,
                from: message.from,
                to: message.to,
                body: message.body,
                // N8N Compatibility fields
                message: message.body,
                chatId: message.from,
                name: contact.name || contact.pushname || '+' + contact.number,
                // End N8N Compatibility
                timestamp: message.timestamp,
                hasMedia: message.hasMedia,
                type: message.type,
                isForwarded: message.isForwarded,
                fromMe: message.fromMe,
                contact: {
                    name: contact.name || contact.pushname,
                    number: contact.number,
                    isMyContact: contact.isMyContact,
                },
                chat: {
                    name: chat.name,
                    isGroup: chat.isGroup,
                },
            };

            const direction = message.fromMe ? '📤 Enviado' : '📨 Recibido';
            console.log(`${direction}:`, {
                from: messageData.from,
                to: messageData.to,
                message: messageData.body,
            });

            // Forward to external webhook if configured
            // Only forward if it's not a status update to avoid spam
            if (message.type !== 'e2e_notification' && message.type !== 'protocol') {
                await this.forwardToWebhook(messageData);
            }
        } catch (error) {
            console.error('Error handling incoming message:', error);
        }
    }

    private async forwardToWebhook(messageData: any): Promise<void> {
        const webhookUrl = await this.getWebhookConfig();

        if (!webhookUrl) {
            return;
        }

        try {
            console.log(`Forwarding message to: ${webhookUrl}`);
            console.log('📦 Payload enviado:', JSON.stringify(messageData, null, 2)); // Log payload completo
            await axios.post(webhookUrl, messageData, {
                headers: {
                    'Content-Type': 'application/json',
                },
                timeout: 10000, // Increased timeout
            });
            console.log('✅ Message forwarded to webhook');
        } catch (error: any) {
            console.error('❌ Error forwarding to webhook:', error.message);
            if (error.response) {
                console.error('Response data:', error.response.data);
                console.error('Response status:', error.response.status);
            }
        }
    }

    public async sendMessage(to: string, message: string): Promise<boolean> {
        if (!this.client || !this.isReady) {
            throw new Error('WhatsApp client is not ready');
        }

        try {
            // Format phone number to WhatsApp format
            // Expected format: countrycode + number + @c.us
            // Example: 5491112345678@c.us
            let formattedNumber = to.replace(/[^0-9]/g, '');

            if (!formattedNumber.endsWith('@c.us')) {
                formattedNumber = `${formattedNumber}@c.us`;
            }

            // Add random delay to simulate human behavior (1-3 seconds)
            const delay = Math.floor(Math.random() * 2000) + 1000;
            await new Promise(resolve => setTimeout(resolve, delay));

            await this.client.sendMessage(formattedNumber, message);
            console.log(`✅ Message sent to ${to}`);
            return true;
        } catch (error) {
            console.error('❌ Error sending message:', error);
            throw error;
        }
    }

    public isClientReady(): boolean {
        return this.isReady;
    }

    public getClient(): Client | null {
        return this.client;
    }

    public getQRCode(): string | null {
        return this.qrCode;
    }

    public isAuth(): boolean {
        return this.isAuthenticated;
    }

    public async logout(): Promise<void> {
        if (this.client) {
            try {
                await this.client.logout();
                console.log('✅ WhatsApp client logged out');
            } catch (error) {
                console.error('❌ Error shutting down client:', error);
            }
            this.isReady = false;
            this.isAuthenticated = false;
            this.qrCode = null;
            // Re-initialize to generate new QR for next session
            await this.client.initialize();
        }
    }
}

export default WhatsAppClient;
