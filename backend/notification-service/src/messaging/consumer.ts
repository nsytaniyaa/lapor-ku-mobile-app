import stompit from 'stompit';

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

// Fungsi reconnect otomatis jika koneksi terputus
const startConsumer = (): void => {
  console.log('🔌 Mencoba konek ke ActiveMQ...');

  stompit.connect(connectOptions, (connectError, client) => {
    if (connectError) {
      console.error('❌ Gagal konek ke ActiveMQ:', connectError.message);
      console.log('⏳ Mencoba reconnect dalam 5 detik...');
      setTimeout(startConsumer, 5000); // coba lagi 5 detik kemudian
      return;
    }

    console.log('✅ Consumer terhubung ke ActiveMQ, standby mendengarkan...');

    // Daftar ke antrian "report.created"
    const subscribeHeaders = {
      destination: '/queue/report.created',
      ack: 'client-individual', // kita konfirmasi manual setiap pesan
    };

    client.subscribe(subscribeHeaders, (subscribeError, message) => {
      if (subscribeError) {
        console.error('❌ Gagal subscribe:', subscribeError.message);
        return;
      }

      // Baca isi pesan
      message.readString('utf-8', (readError, body) => {
        if (readError) {
          console.error('❌ Gagal membaca pesan:', readError.message);
          client.ack(message);
          return;
        }

        try {
          const data = JSON.parse(body || '{}');

          // ── INI SIMULASI NOTIFIKASI ────────────────────
          console.log('');
          console.log('🔔 ================================');
          console.log('🔔  NOTIFIKASI LAPORAN BARU!');
          console.log('🔔 ================================');
          console.log(`📋 ID Laporan  : ${data.reportId}`);
          console.log(`📝 Judul       : ${data.title}`);
          console.log(`👤 User ID     : ${data.userId}`);
          console.log(`🕐 Dibuat pada : ${data.createdAt}`);
          console.log('🔔 ================================');
          console.log('');
          console.log('✉️  [SIMULASI] Email notifikasi telah dikirim ke admin!');
          console.log('📱 [SIMULASI] Push notification dikirim ke petugas!');
          console.log('');

        } catch (parseError) {
          console.error('❌ Gagal parse JSON pesan:', parseError);
        }

        // Konfirmasi pesan sudah diproses (ack = acknowledge)
        // Tanpa ini, ActiveMQ akan kirim ulang pesan yang sama terus menerus
        client.ack(message);
      });
    });

    // Handle jika koneksi tiba-tiba terputus
    client.on('error', (error) => {
      console.error('❌ Koneksi ActiveMQ error:', error.message);
      console.log('⏳ Mencoba reconnect dalam 5 detik...');
      setTimeout(startConsumer, 5000);
    });
  });
};

export default startConsumer;
