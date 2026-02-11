const axios = require('axios');
const crypto = require('crypto');
require('dotenv').config();

const port = process.env.PORT || 3000;
const url = `http://localhost:${port}/webhook`;
const appSecret = process.env.WHATSAPP_APP_SECRET || 'your_app_secret_here';

const payload = {
    object: 'whatsapp_business_account',
    entry: [
        {
            id: '123456789',
            changes: [
                {
                    value: {
                        messaging_product: 'whatsapp',
                        metadata: {
                            display_phone_number: '1234567890',
                            phone_number_id: '123456789'
                        },
                        contacts: [
                            {
                                profile: {
                                    name: 'Test User'
                                },
                                wa_id: '1234567890'
                            }
                        ],
                        messages: [
                            {
                                from: '1234567890',
                                id: 'wamid.HBgLM...',
                                timestamp: '1690000000',
                                text: {
                                    body: 'Hello from test script!'
                                },
                                type: 'text'
                            }
                        ]
                    },
                    field: 'messages'
                }
            ]
        }
    ]
};

const payloadString = JSON.stringify(payload);

// Generate Signature
const signature = crypto
    .createHmac('sha256', appSecret)
    .update(payloadString)
    .digest('hex');

console.log('Sending webhook simulation...');
console.log('URL:', url);
console.log('Signature:', `sha256=${signature}`);

axios
    .post(url, payload, {
        headers: {
            'x-hub-signature-256': `sha256=${signature}`,
            'Content-Type': 'application/json'
        }
    })
    .then((response) => {
        console.log('Response:', response.status, response.data);
    })
    .catch((error) => {
        console.error('Error:', error.response ? error.response.data : error.message);
    });
