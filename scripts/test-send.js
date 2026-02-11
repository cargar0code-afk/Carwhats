const axios = require('axios');
require('dotenv').config();

const port = process.env.PORT || 3000;
const url = `http://localhost:${port}/api/send`;

const payload = {
    to: '1234567890', // Replace with a valid recipient phone number
    message: 'Hello from Local API Test!'
};

console.log('Sending outbound message test...');
console.log('URL:', url);

axios
    .post(url, payload, {
        headers: {
            'X-API-Key': process.env.INTERNAL_API_KEY || ''
        }
    })
    .then((response) => {
        console.log('Response:', response.status, response.data);
    })
    .catch((error) => {
        console.error('Error:', error.response ? error.response.data : error.message);
    });
