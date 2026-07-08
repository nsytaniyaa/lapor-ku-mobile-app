import stompit from 'stompit';

// Konfigurasi koneksi ke ActiveMQ
const connectOptions = {
  host: process.env.ACTIVEMQ_HOST || 'localhost',
  port: parseInt(process.env.ACTIVEMQ_PORT || '61616'),
  connectHeaders: {
    host: '/',
    login: process.env.ACTIVEMQ_USER || 'admin',
    passcode: process.env.ACTIVEMQ_PASS || 'admin123',
    'heart-beat': '5000,5000',
  },
};

// Fungsi untuk mengirim pesan ke ActiveMQ
export const sendMessage = (queueName: string, message: object): void => {
  stompit.connect(connectOptions, (connectError, client) => {
    if (connectError) {
      console.error('❌ Gagal konek ke ActiveMQ:', connectError.message);
      return;
    }

    const sendHeaders = {
      destination: `/queue/${queueName}`,
      'content-type': 'application/json',
    };

    const frame = client.send(sendHeaders);
    frame.write(JSON.stringify(message));
    frame.end();

    console.log(`📤 Pesan terkirim ke queue [${queueName}]:`, message);

    client.disconnect();
  });
};
