export const DEFAULT_CONFIG = {
  coverTitle: 'For You',
  coverSubtitle: 'A tiny pop-up story',
  recipientName: '',
  callName: 'WIQIE!!',
  senderName: '',
  confessionEnglish: 'Will you be my Girlfriend?',
  confessionIndonesian: 'Mau gak jadi pacarku?',
  yesLabel: 'Mau banget!',
  noLabel: 'Nanti dulu',
  youtubeId: '75-Com9Bo_s', // H.E.R. - Best Part (Lyrics) Ft. Daniel Caesar
  songUrl: '',
  songStart: 71, // 01:11 -> "If life is a movie, oh you're the best part"
  songEnd: 91, // 01:31 -> loops right after "best part" before Verse 2
  celebrationTitle: 'Yeay! Terima kasih sudah bilang mau.',
  celebrationNote: 'Mulai hari ini, semua halaman berikutnya kita tulis bareng ya.',
  noReplies: [
    'Eits, yakin nih? Coba pikirin lagi sebentar.',
    'Lihat halaman kostum dinosaurus tadi dulu deh.',
    'Tombol yang merah lebih cocok buat dipencet.',
    'Masa sih tega nolak beagle sekecil ini?',
    'Oke deh, tombolnya aku kecilin biar gak kepencet.',
  ],
  spreads: [
    {
      id: 'cover',
      label: 'Cover',
      shortHint: 'Tap buku atau tekan tombol untuk membuka',
      edgeColor: '#F3D4DC',
    },
    {
      id: 'doghouse',
      label: '1 / 7 · Sunny Meadow',
      shortHint: 'Geser jari untuk lihat sudut 3D',
      edgeColor: '#E54D58',
    },
    {
      id: 'calling',
      label: '2 / 7 · Wiqie!!',
      shortHint: 'Ada yang manggil kamu nih',
      edgeColor: '#F5EFE6',
    },
    {
      id: 'winter',
      label: '3 / 7 · Snowy Day',
      shortHint: 'Halaman musim dingin berdua',
      edgeColor: '#69B6C9',
    },
    {
      id: 'starry',
      label: '4 / 7 · Starry Night',
      shortHint: 'Duduk bareng di bawah bulan sabit',
      edgeColor: '#3C5F8C',
    },
    {
      id: 'dinos',
      label: '5 / 7 · Dino Onesies',
      shortHint: 'Pakai kostum dinosaurus kembaran',
      edgeColor: '#58A878',
    },
    {
      id: 'hearts',
      label: '6 / 7 · Hearts & Roses',
      shortHint: 'Sedikit bunga dan banyak hati',
      edgeColor: '#E87E99',
    },
    {
      id: 'scooter',
      label: '7 / 7 · Scooter Ride',
      shortHint: 'Boncengan keliling kota sore-sore',
      edgeColor: '#E6B84C',
    },
    {
      id: 'confession',
      label: 'Halaman Terakhir',
      shortHint: 'Ada satu pertanyaan buat kamu',
      edgeColor: '#FAF5EE',
    },
  ],
};

/**
 * Allows optional link personalization via ?to=Name&from=Name
 * without adding editing clutter to the gift UI.
 */
export function resolveBookConfig(search = '') {
  const params = new URLSearchParams(search);
  const sanitize = (value) => (value ? value.trim().slice(0, 28) : '');
  const to = sanitize(params.get('to'));
  const from = sanitize(params.get('from'));
  const q = sanitize(params.get('q'));

  const rawYt = (params.get('yt') || '').trim();
  const safeYt = /^[A-Za-z0-9_-]{11}$/.test(rawYt) ? rawYt : DEFAULT_CONFIG.youtubeId;
  const rawSong = (params.get('song') || '').trim().slice(0, 200);
  const safeSong =
    rawSong && (/^\.\/audio\/[\w.-]+\.(mp3|m4a|ogg|wav)$/i.test(rawSong) || /^https:\/\/\S+$/i.test(rawSong))
      ? rawSong
      : DEFAULT_CONFIG.songUrl;
  const parseSec = (val, fallback) => {
    if (val === null || val === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 && n <= 600 ? n : fallback;
  };
  const songStart = parseSec(params.get('songStart'), DEFAULT_CONFIG.songStart);
  const rawEnd = parseSec(params.get('songEnd'), DEFAULT_CONFIG.songEnd);
  const songEnd = rawEnd > songStart + 2 ? rawEnd : Math.min(600, songStart + 20);

  const spreads = DEFAULT_CONFIG.spreads.map((s) =>
    s.id === 'calling' && to ? { ...s, label: `2 / 7 · ${to}!!` } : s
  );

  return {
    ...DEFAULT_CONFIG,
    spreads,
    recipientName: to || DEFAULT_CONFIG.recipientName,
    callName: to ? `${to.toUpperCase()}!!` : DEFAULT_CONFIG.callName,
    senderName: from || DEFAULT_CONFIG.senderName,
    coverTitle: to ? `For ${to}` : DEFAULT_CONFIG.coverTitle,
    confessionEnglish: q || DEFAULT_CONFIG.confessionEnglish,
    youtubeId: safeYt,
    songUrl: safeSong,
    songStart,
    songEnd,
  };
}
