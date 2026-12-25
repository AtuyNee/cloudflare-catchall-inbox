const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  token: localStorage.getItem('inbox-token') || sessionStorage.getItem('inbox-token') || '',
  me: null,
  emails: [],          // hasil terakhir dari server (maks 100)
  chip: { type: 'all', value: '' },
  currentId: null,
  current: null,
  knownIds: null,      // null = muatan pertama
  pushed: false,       // detail mobile masuk history?
  loading: false,
  sendConfigured: false,
  canSend: false,
  mailDomain: '',
  folder: 'inbox',     // 'inbox' | 'sent'
  sent: [],
  composeReplyId: null,
  composeReturnId: null,
  draftKept: false,
  lang: (() => {
    const saved = localStorage.getItem('inbox-lang');
    if (saved === 'en' || saved === 'id') return saved;
    return (navigator.language || '').toLowerCase().startsWith('id') ? 'id' : 'en';
  })(),
  currentSent: null,
  composeMode: 'new',   // 'new' | 'reply' | 'draft'
  composeReplyAddr: '',
  composeReplyAlias: '',
  statusKey: null,
  statusVars: {},
  newPillCount: 0,
  pageOpenedAt: new Date(),
};
const AUTO_MS = 20000;

/* ---------- bahasa / language ----------
   English is the default for new visitors, unless the browser language
   starts with "id". The choice is kept in localStorage ('inbox-lang')
   and can be changed on the login screen or in Settings, applied
   immediately without a reload. Static HTML carries data-i18n keys;
   dynamic strings go through t(). Email contents and server data are
   never translated. */
const STRINGS = {
  en: {
    siteSub: 'catch-all mailbox, guarded by Mikan the post cat',
    mascotAlt: 'Mikan, the post cat guarding the inbox',
    inboxActions: 'Inbox actions',
    composeBtn: 'write',
    refresh: 'refresh',
    refreshing: 'loading…',
    settings: 'settings',
    settingsTitle: 'Settings',
    menu: 'menu',
    loginTitle: 'Sign in to inbox',
    leadPre: 'All mail to any alias at ',
    leadPost: ' collects here. Enter the shared access code or your personal token.',
    tokenLabel: 'Access code or token',
    tokenPlaceholder: 'Paste it here',
    show: 'Show',
    hide: 'Hide',
    remember: 'Keep me signed in on this device',
    rememberSmall: 'If off, the code is forgotten when the tab closes.',
    keeperTitle: 'Post keeper',
    keeperSay: 'Hi! Paste your access code and Mikan will open the mailbox.',
    nameplateSub: 'post cat',
    howto: '☆ how it works ☆',
    how1a: 'Sign up anywhere with any alias, e.g. ',
    how1b: ', then open this inbox.',
    how2: 'OTP codes are marked in the list. Tap a code to copy it without opening the email.',
    how3: 'The inbox reloads itself every 20 seconds while the tab is open.',
    langLabel: 'Language',
    sideWidgets: 'Side widgets',
    searchTitle: 'Search mail',
    searchLabel: 'Search email',
    searchPlaceholder: 'Search subject, sender, body…',
    sentSearchPlaceholder: 'Search sent mail…',
    aliasBtn: 'Alias',
    receiverLabel: 'Exact alias address',
    eg: 'e.g.',
    mascotChecking: 'One moment, Mikan is checking the mailbox…',
    statsTitle: 'Statistics',
    statTotal: 'Emails loaded',
    statOtp: 'With a code',
    statUnread: 'Unread',
    statAlias: 'Distinct aliases',
    clockTitle: 'Clock & shortcuts',
    tz: 'local',
    keySearch: 'search',
    keyCompose: 'write mail (when sending is on)',
    keyNav: 'next / previous mail',
    keyClose: 'close mail',
    inbox: 'Inbox',
    sent: 'Sent',
    folderAria: 'Folder',
    chipsAria: 'Quick filters',
    listHeadMain: 'Sender / subject',
    listHeadSentMain: 'Recipient / subject',
    listHeadSide: 'Time, code',
    listHeadSentSide: 'Time',
    listAria: 'Email list',
    detailAria: 'Email contents',
    detailTitle: 'Letter',
    detailEmptyTitle: 'No letter open yet',
    detailEmpty1: 'Pick a letter from the list on the left. If it has an OTP code, the code shows big here and copies in one click.',
    detailEmpty2: 'In a hurry? The code button in the list copies it without opening the letter.',
    composeBack: '« Cancel',
    composeTitle: 'Write mail',
    composeHint: 'Mail is sent via Resend from an alias on this domain. Replies land back in the inbox.',
    fromLabel: 'From',
    aliasPlaceholder: 'alias',
    toLabel: 'To',
    toSmall: '(max. 5 addresses, comma-separated)',
    toPlaceholder: 'name@example.com',
    subjectLabel: 'Subject',
    subjectPlaceholder: 'Mail subject',
    bodyLabel: 'Message',
    bodyPlaceholder: 'Write your message here…',
    cancel: 'Cancel',
    sendBtn: 'Send mail',
    footOpened: 'Opened on this device',
    footTimes: 'times.',
    badgesAria: 'Site badges',
    badgeJs1: 'vanilla',
    badgeJs2: 'no libraries',
    badgeTrack1: 'trackers',
    badgeTrack2: '& ads',
    close: 'close',
    sessionCaption: 'This session',
    meNameLabel: 'Signed in as',
    scopesLabel: 'Permissions',
    sendLabel: 'Sending email',
    reloadLegend: 'Reload',
    autoLabel: 'Auto-reload every 20 seconds',
    autoSmall: 'Pauses by itself while the tab is hidden.',
    bannerLegend: 'Personal banner',
    bannerHelp: 'Image 1600×400 (4:1), WebP/PNG/JPG up to 512 KB. Stored in the database, shown right away without redeploying.',
    bannerFileLabel: 'Banner file',
    bannerUpload: 'Set banner',
    bannerRemove: 'Remove banner',
    tokenLegend: 'Separate tokens',
    tokenHelp: 'Optional, for a friend or a specific AI. The shared access code stays the main way in.',
    tokenName: 'Name',
    tokenNamePlaceholder: 'e.g. Muse, Friend A',
    tokenScopes: 'Permissions',
    scopeRead: 'Read only',
    scopeReadDelete: 'Read and delete',
    scopeReadSend: 'Read and send',
    scopeSend: 'Send only',
    scopeAdmin: 'Admin',
    tokenAliases: 'Aliases it may read',
    tokenAliasesPlaceholder: 'github.* (leave empty for all)',
    tokenDays: 'Expires in (days)',
    tokenDaysPlaceholder: 'No expiry',
    tokenCreate: 'Create token',
    newTokenText: 'New token. Shown only this once, copy it now:',
    copyToken: 'Copy token',
    logout: 'Sign out on this device',
    confirmTitle: 'Are you sure?',
    confirmOk: 'Yes, continue',
    copied: 'Copied',
    yesterday: 'Yesterday',
    expiry: 'Valid for about {n} {unit} from when the email arrived',
    unitHour: 'hours',
    unitMinute: 'minutes',
    sendOff: 'Not enabled yet (Resend secret not installed)',
    sendOn: 'On, this session may send',
    sendNoScope: 'On, but this token has no send permission',
    bannerPick: 'Pick an image file first.',
    bannerTooBig: 'That file is over 512 KB. Compress it to a 1600×400 WebP first.',
    bannerUploading: 'Uploading…',
    bannerDone: 'Banner set. Reload the page to see it.',
    bannerRemoved: 'Banner removed. Reload the page.',
    failed: 'Failed: {msg}',
    chipAll: 'All',
    chipOtp: 'OTP codes',
    mascotNoMatch: 'Nothing matches. Try another keyword, Mikan will look again.',
    mascotEmpty: 'The box is still empty. Mikan is waiting for its first letter~',
    mascotNewOtp: '{n} new letters, {k} with a code. Tap a code in the list to copy it right away ♡',
    mascotNewOtpOne: '1 new letter with a code. Tap the code in the list to copy it right away ♡',
    mascotUnread: '{n} unread letters, nyaa.',
    mascotUnreadOne: '1 unread letter, nyaa.',
    mascotAutoOff: 'All read. Auto-reload is off, so hit [refresh] while waiting for mail.',
    mascotAllRead: 'All read. Mikan peeks into the box again every 20 seconds.',
    mascotLoadFail: 'The mailbox could not be opened yet. Try again in a moment.',
    emptySearchTitle: 'No matching email',
    emptyTitle: 'Inbox is still empty',
    emptySearchText: 'Try loosening the keyword, or clear the alias filter.',
    emptyText: 'Mail to any alias on this domain will appear here.',
    clearFilters: 'Clear filters',
    newMark: 'new',
    noSubject: '(No subject)',
    codeCopied: 'Code {code} copied',
    copy: 'copy',
    copyCodeTitle: 'Copy the code without opening the email',
    copyCodeAria: 'Copy code {code}',
    loading: 'Loading…',
    statusUpdated: '{count} emails, updated {time}',
    statusSentUpdated: '{count} sent letters, updated {time}',
    newPill: '↑ {n} new emails',
    newEmailToast: 'New email: {subject}',
    newEmailsToast: '{n} new emails arrived',
    sessionExpired: 'That access code was not accepted. It may have been changed; enter the latest one.',
    loadFailTitle: 'Could not load the inbox',
    retry: 'Try again',
    loadingEmail: 'Loading email…',
    openEmailFail: 'Could not open email: {msg}',
    backToList: '« Back to list',
    reply: 'reply',
    replyAria: 'Reply to this email',
    deleteBtn: 'delete',
    deleteAria: 'Delete this email',
    deleteTitle: 'Delete this email?',
    deleteText: '"{subject}" will be permanently deleted from the shared inbox.',
    deleteConfirm: 'Delete',
    emailDeleted: 'Email deleted',
    codeBoxLegend: 'Verification code ♡',
    copyCode: 'Copy code',
    from: 'From',
    address: 'Address',
    to: 'To',
    received: 'Received',
    attachmentsLabel: 'Attachments',
    attachmentsCount: '{n} files',
    attachmentsRule: '☆ attachments ({n}) ☆',
    unnamed: '(unnamed)',
    attNotStored: 'contents not stored (R2 off)',
    download: 'Download',
    downloadFail: 'Download failed',
    bodyRule: '☆ letter ☆',
    viewAria: 'How to show the body',
    viewOriginal: 'Original view',
    viewText: 'Text only',
    hideImages: 'hide images',
    showImages: 'show images',
    copyBody: 'copy text body',
    bodyCopied: 'Email body copied',
    noBody: '(No message body)',
    iframeTitle: 'HTML email body',
    receivedFoot: 'This email was received {date}',
    rawSize: ', raw size {size}',
    sentEmptyTitle: 'No sent mail yet',
    sentEmptyText: 'Mail you send from here is kept in this folder.',
    writeLetter: 'Write mail',
    loadingSent: 'Loading sent mail…',
    openSentFail: 'Could not open letter: {msg}',
    sentCrumbs: 'Sent » {alias}',
    sentAt: 'Sent',
    statusLabel: 'Status',
    statusAccepted: 'Accepted by Resend for delivery',
    sentFoot: 'Accepted by the sending service is not proof the recipient read it.',
    replyTitle: 'Reply',
    replyHint: 'Replying to {addr} from alias {alias}. The quoted original is below; delete it if you do not need it.',
    draftHint: 'Your earlier draft is still in this form.',
    quoteOn: 'On {date}, {addr} wrote:',
    errFromAlias: 'Sender alias is empty.',
    errTo: 'Recipient is empty.',
    errToMax: 'At most 5 recipients.',
    errSubject: 'Subject is empty.',
    errBody: 'Message is still empty.',
    sendConfirmTitle: 'Send this mail?',
    sendConfirmText: 'From {from} to {to}. Subject: "{subject}". Sent mail cannot be taken back.',
    sendNow: 'Send now',
    sending: 'Sending…',
    sentToast: 'Mail sent, Mikan kept a copy in Sent ♡',
    sentMascot: 'Your letter is on its way. Replies will land in the inbox; Mikan will let you know.',
    sendNotConfigured: 'Sending is not enabled on the server yet (Resend secret not installed). Your draft stays here.',
    sendFail: 'Could not send: {msg}. Your draft stays here; fix it and try again.',
    tokensEmpty: 'No separate tokens yet.',
    tokenRevoked: ' [revoked]',
    tokenMeta: '{scopes}; aliases {aliases}',
    tokenUntil: '; until {date}',
    revoke: 'Revoke',
    revokeTitle: 'Revoke this token?',
    revokeText: 'Token "{name}" stops working immediately.',
    loginChecking: 'Checking…',
    loginBadCode: 'That access code was not accepted. Check it again; a stray space may have come along.',
    loginFail: 'Could not sign in: {msg}',
    liveAuto: 'auto every 20s',
    liveOff: 'auto off',
    tokenCopied: 'Token copied',
    pageOpened: 'Page opened at {time}.',
    sessionRestoreFail: 'Could not connect: {msg}',
  },
  id: {
    siteSub: 'kotak surat catch-all, dijaga Mikan si kucing pos',
    mascotAlt: 'Mikan, kucing pos penjaga inbox',
    inboxActions: 'Aksi inbox',
    composeBtn: 'tulis',
    refresh: 'muat ulang',
    refreshing: 'memuat…',
    settings: 'pengaturan',
    settingsTitle: 'Pengaturan',
    menu: 'menu',
    loginTitle: 'Masuk ke inbox',
    leadPre: 'Semua email ke alias apa pun di ',
    leadPost: ' terkumpul di sini. Masukkan kode akses bersama atau token pribadimu.',
    tokenLabel: 'Kode akses atau token',
    tokenPlaceholder: 'Tempel di sini',
    show: 'Lihat',
    hide: 'Sembunyikan',
    remember: 'Simpan di perangkat ini, biar nggak perlu masuk lagi',
    rememberSmall: 'Kalau dimatikan, kode hilang saat tab ditutup.',
    keeperTitle: 'Penjaga pos',
    keeperSay: 'Halo! Tempel kode aksesnya, nanti Mikan bukakan kotak suratnya.',
    nameplateSub: 'kucing pos',
    howto: '☆ cara pakainya ☆',
    how1a: 'Daftar akun pakai alias bebas, misalnya ',
    how1b: ', lalu buka inbox ini.',
    how2: 'Kode OTP ditandai di daftar. Ketuk kodenya untuk menyalin tanpa membuka email.',
    how3: 'Inbox memuat ulang sendiri tiap 20 detik selama tab terbuka.',
    langLabel: 'Bahasa',
    sideWidgets: 'Widget samping',
    searchTitle: 'Cari surat',
    searchLabel: 'Cari email',
    searchPlaceholder: 'Cari subjek, pengirim, isi…',
    sentSearchPlaceholder: 'Cari surat terkirim…',
    aliasBtn: 'Alias',
    receiverLabel: 'Alamat alias persis',
    eg: 'mis.',
    mascotChecking: 'Sebentar, Mikan cek kotak suratnya dulu…',
    statsTitle: 'Statistik',
    statTotal: 'Email dimuat',
    statOtp: 'Berisi kode',
    statUnread: 'Belum dibaca',
    statAlias: 'Alias berbeda',
    clockTitle: 'Jam & pintasan',
    tz: 'WIB',
    keySearch: 'cari',
    keyCompose: 'tulis surat (bila kirim aktif)',
    keyNav: 'surat berikut / sebelumnya',
    keyClose: 'tutup surat',
    inbox: 'Kotak masuk',
    sent: 'Terkirim',
    folderAria: 'Folder',
    chipsAria: 'Filter cepat',
    listHeadMain: 'Pengirim / subjek',
    listHeadSentMain: 'Penerima / subjek',
    listHeadSide: 'Waktu, kode',
    listHeadSentSide: 'Waktu',
    listAria: 'Daftar email',
    detailAria: 'Isi email',
    detailTitle: 'Isi surat',
    detailEmptyTitle: 'Belum ada surat yang dibuka',
    detailEmpty1: 'Pilih surat di daftar kiri. Kalau ada kode OTP, kodenya tampil besar di sini dan bisa disalin sekali klik.',
    detailEmpty2: 'Mau cepat? Tombol kode di daftar langsung menyalin tanpa membuka surat.',
    composeBack: '« Batal',
    composeTitle: 'Tulis surat',
    composeHint: 'Surat dikirim lewat Resend dari alias domain ini. Balasan penerima masuk lagi ke kotak masuk.',
    fromLabel: 'Dari',
    aliasPlaceholder: 'alias',
    toLabel: 'Kepada',
    toSmall: '(maks. 5 alamat, pisahkan koma)',
    toPlaceholder: 'nama@contoh.com',
    subjectLabel: 'Subjek',
    subjectPlaceholder: 'Subjek surat',
    bodyLabel: 'Isi surat',
    bodyPlaceholder: 'Tulis isi surat di sini…',
    cancel: 'Batal',
    sendBtn: 'Kirim surat',
    footOpened: 'Dibuka di perangkat ini',
    footTimes: 'kali.',
    badgesAria: 'Lencana situs',
    badgeJs1: 'vanilla',
    badgeJs2: 'tanpa lib',
    badgeTrack1: 'pelacak',
    badgeTrack2: '& iklan',
    close: 'tutup',
    sessionCaption: 'Sesi ini',
    meNameLabel: 'Masuk sebagai',
    scopesLabel: 'Izin',
    sendLabel: 'Kirim email',
    reloadLegend: 'Muat ulang',
    autoLabel: 'Muat ulang otomatis tiap 20 detik',
    autoSmall: 'Berhenti sendiri saat tab tidak terlihat.',
    bannerLegend: 'Banner personal',
    bannerHelp: 'Gambar 1600×400 (rasio 4:1), WebP/PNG/JPG maks 512 KB. Tersimpan di database, langsung tampil tanpa deploy ulang.',
    bannerFileLabel: 'Berkas banner',
    bannerUpload: 'Pasang banner',
    bannerRemove: 'Hapus banner',
    tokenLegend: 'Token terpisah',
    tokenHelp: 'Opsional, untuk teman atau AI tertentu. Kode akses bersama tetap jalur utama.',
    tokenName: 'Nama',
    tokenNamePlaceholder: 'mis. Muse, Teman A',
    tokenScopes: 'Izin',
    scopeRead: 'Baca saja',
    scopeReadDelete: 'Baca dan hapus',
    scopeReadSend: 'Baca dan kirim',
    scopeSend: 'Kirim saja',
    scopeAdmin: 'Admin',
    tokenAliases: 'Alias yang boleh dibaca',
    tokenAliasesPlaceholder: 'github.* (kosongkan untuk semua)',
    tokenDays: 'Kedaluwarsa (hari)',
    tokenDaysPlaceholder: 'Tanpa batas',
    tokenCreate: 'Buat token',
    newTokenText: 'Token baru. Cuma tampil sekali ini, salin sekarang:',
    copyToken: 'Salin token',
    logout: 'Keluar dari perangkat ini',
    confirmTitle: 'Yakin?',
    confirmOk: 'Ya, lanjutkan',
    copied: 'Disalin',
    yesterday: 'Kemarin',
    expiry: 'Berlaku sekitar {n} {unit} sejak email masuk',
    unitHour: 'jam',
    unitMinute: 'menit',
    sendOff: 'Belum diaktifkan (secret Resend belum dipasang)',
    sendOn: 'Aktif, sesi ini boleh mengirim',
    sendNoScope: 'Aktif, tapi token ini tanpa izin kirim',
    bannerPick: 'Pilih berkas gambarnya dulu.',
    bannerTooBig: 'Berkasnya lebih dari 512 KB. Kompres dulu ke WebP 1600×400.',
    bannerUploading: 'Mengunggah…',
    bannerDone: 'Banner terpasang. Muat ulang halaman untuk melihatnya.',
    bannerRemoved: 'Banner dihapus. Muat ulang halaman.',
    failed: 'Gagal: {msg}',
    chipAll: 'Semua',
    chipOtp: 'Kode OTP',
    mascotNoMatch: 'Nggak ketemu yang cocok. Coba kata kunci lain, Mikan bantu cari lagi.',
    mascotEmpty: 'Kotak masih kosong. Mikan tunggu surat pertamanya~',
    mascotNewOtp: 'Ada {n} surat baru, {k} berisi kode. Ketuk kodenya di daftar untuk langsung menyalin ♡',
    mascotNewOtpOne: 'Ada 1 surat baru berisi kode. Ketuk kodenya di daftar untuk langsung menyalin ♡',
    mascotUnread: 'Ada {n} surat belum dibaca, nyaa.',
    mascotUnreadOne: 'Ada 1 surat belum dibaca, nyaa.',
    mascotAutoOff: 'Semua sudah dibaca. Muat ulang otomatis lagi mati, jadi klik [muat ulang] kalau menunggu surat.',
    mascotAllRead: 'Semua sudah dibaca. Mikan intip kotaknya lagi tiap 20 detik.',
    mascotLoadFail: 'Kotak suratnya belum bisa dibuka. Coba lagi sebentar ya.',
    emptySearchTitle: 'Nggak ada email yang cocok',
    emptyTitle: 'Inbox masih kosong',
    emptySearchText: 'Coba longgarkan kata kunci, atau hapus filter aliasnya.',
    emptyText: 'Email ke alias apa pun di domain ini akan muncul di sini.',
    clearFilters: 'Bersihkan filter',
    newMark: 'baru',
    noSubject: '(Tanpa subjek)',
    codeCopied: 'Kode {code} disalin',
    copy: 'salin',
    copyCodeTitle: 'Salin kode tanpa membuka email',
    copyCodeAria: 'Salin kode {code}',
    loading: 'Memuat…',
    statusUpdated: '{count} email, diperbarui {time}',
    statusSentUpdated: '{count} surat terkirim, diperbarui {time}',
    newPill: '↑ {n} email baru',
    newEmailToast: 'Email baru: {subject}',
    newEmailsToast: '{n} email baru masuk',
    sessionExpired: 'Kode akses tidak diterima. Mungkin sudah diganti, masukkan yang terbaru.',
    loadFailTitle: 'Gagal memuat inbox',
    retry: 'Coba lagi',
    loadingEmail: 'Memuat isi email…',
    openEmailFail: 'Gagal membuka email: {msg}',
    backToList: '« Kembali ke daftar',
    reply: 'balas',
    replyAria: 'Balas email ini',
    deleteBtn: 'hapus',
    deleteAria: 'Hapus email ini',
    deleteTitle: 'Hapus email ini?',
    deleteText: '"{subject}" akan dihapus permanen dari inbox bersama.',
    deleteConfirm: 'Hapus',
    emailDeleted: 'Email dihapus',
    codeBoxLegend: 'Kode verifikasi ♡',
    copyCode: 'Salin kode',
    from: 'Dari',
    address: 'Alamat',
    to: 'Untuk',
    received: 'Diterima',
    attachmentsLabel: 'Lampiran',
    attachmentsCount: '{n} berkas',
    attachmentsRule: '☆ lampiran ({n}) ☆',
    unnamed: '(tanpa nama)',
    attNotStored: 'isi tidak disimpan (R2 nonaktif)',
    download: 'Unduh',
    downloadFail: 'Unduhan gagal',
    bodyRule: '☆ isi surat ☆',
    viewAria: 'Cara menampilkan isi',
    viewOriginal: 'Tampilan asli',
    viewText: 'Teks saja',
    hideImages: 'sembunyikan gambar',
    showImages: 'tampilkan gambar',
    copyBody: 'salin isi teks',
    bodyCopied: 'Isi email disalin',
    noBody: '(Tidak ada isi pesan)',
    iframeTitle: 'Isi email HTML',
    receivedFoot: 'Email ini diterima {date}',
    rawSize: ', ukuran mentah {size}',
    sentEmptyTitle: 'Belum ada surat terkirim',
    sentEmptyText: 'Surat yang kamu kirim dari sini akan tersimpan di folder ini.',
    writeLetter: 'Tulis surat',
    loadingSent: 'Memuat surat terkirim…',
    openSentFail: 'Gagal membuka surat: {msg}',
    sentCrumbs: 'Terkirim » {alias}',
    sentAt: 'Dikirim',
    statusLabel: 'Status',
    statusAccepted: 'Diterima Resend untuk dikirim',
    sentFoot: 'Diterima layanan pengiriman bukan bukti surat sudah dibaca penerima.',
    replyTitle: 'Balas surat',
    replyHint: 'Membalas {addr} dari alias {alias}. Kutipan surat asal ada di bawah, hapus saja kalau tidak perlu.',
    draftHint: 'Draf sebelumnya masih tersimpan di formulir ini.',
    quoteOn: 'Pada {date}, {addr} menulis:',
    errFromAlias: 'Alias pengirim belum diisi.',
    errTo: 'Penerima belum diisi.',
    errToMax: 'Maksimal 5 penerima.',
    errSubject: 'Subjek belum diisi.',
    errBody: 'Isi surat masih kosong.',
    sendConfirmTitle: 'Kirim surat ini?',
    sendConfirmText: 'Dari {from} kepada {to}. Subjek: "{subject}". Surat terkirim tidak bisa ditarik kembali.',
    sendNow: 'Kirim sekarang',
    sending: 'Mengirim…',
    sentToast: 'Surat terkirim, Mikan simpan salinannya di Terkirim ♡',
    sentMascot: 'Suratnya sudah berangkat. Balasannya nanti masuk ke kotak masuk, Mikan kabari.',
    sendNotConfigured: 'Pengiriman belum diaktifkan di server (secret Resend belum dipasang). Drafmu tetap di sini.',
    sendFail: 'Gagal mengirim: {msg}. Drafmu tetap di sini, coba lagi setelah diperbaiki.',
    tokensEmpty: 'Belum ada token terpisah.',
    tokenRevoked: ' [dicabut]',
    tokenMeta: '{scopes}; alias {aliases}',
    tokenUntil: '; s.d. {date}',
    revoke: 'Cabut',
    revokeTitle: 'Cabut token ini?',
    revokeText: 'Token "{name}" langsung tidak bisa dipakai lagi.',
    loginChecking: 'Memeriksa…',
    loginBadCode: 'Kode akses tidak diterima. Periksa lagi, mungkin ada spasi ikut tersalin.',
    loginFail: 'Gagal masuk: {msg}',
    liveAuto: 'otomatis tiap 20 dtk',
    liveOff: 'otomatis mati',
    tokenCopied: 'Token disalin',
    pageOpened: 'Halaman dibuka pukul {time}.',
    sessionRestoreFail: 'Gagal menyambung: {msg}',
  },
};
const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
};
const DAYS = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  id: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
};
function t(key, vars = {}) {
  let s = STRINGS[state.lang]?.[key] ?? STRINGS.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

function applyI18n() {
  document.documentElement.lang = state.lang;
  for (const node of $$('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of $$('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of $$('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
  for (const node of $$('[data-i18n-title]')) node.title = t(node.dataset.i18nTitle);
  for (const btn of $$('.lang-btn')) btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.lang));
  const sel = $('#lang-select'); if (sel) sel.value = state.lang;
  if (!$('#confirm-dialog').open) { $('#confirm-title').textContent = t('confirmTitle'); $('#confirm-ok').textContent = t('confirmOk'); }
  // Bagian dinamis yang tidak tertangkap data-i18n:
  $('#toggle-token').textContent = $('#token').type === 'password' ? t('show') : t('hide');
  if (!$('#login-submit').disabled) $('#login-submit').textContent = t('loginTitle');
  if (!$('#compose-send').disabled) $('#compose-send').textContent = t('sendBtn');
  setBusy(state.loading);
  applyFolderLabels();
  renderMeSend();
  renderComposeHead();
  $('#page-foot').textContent = t('pageOpened', { time: clock(state.pageOpenedAt) });
  tickClock();
  if (state.statusKey) $('#status').textContent = t(state.statusKey, state.statusVars);
  if (state.newPillCount) $('#new-pill').textContent = t('newPill', { n: state.newPillCount });
  if (state.mailDomain) applyBranding(state.mailDomain);
  else for (const node of $$('[data-domain-placeholder]'))
    node.placeholder = `${t('eg')} ${node.dataset.domainPlaceholder}@example.com`;
  if (state.me) {
    if (state.folder === 'sent') renderSentList();
    else if (state.knownIds) { renderChips(); renderList(); }
    if (state.current && !$('#detail').classList.contains('hidden') && $('#compose').classList.contains('hidden')) {
      if (state.folder === 'sent' && state.currentSent) renderSentDetail(state.currentSent);
      else if (state.folder === 'inbox') renderDetail(state.current);
    }
    if (state.me.scopes.includes('admin') && $('#token-list').children.length)
      loadTokens().catch(() => {});
  }
}
function setLang(lang) {
  if (lang !== 'en' && lang !== 'id') return;
  state.lang = lang;
  localStorage.setItem('inbox-lang', lang);
  applyI18n();
}


/* ---------- util ---------- */
const el = (tag, text, className) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (className) n.className = className;
  return n;
};
const button = (text, className, onClick) => {
  const b = el('button', text, className);
  b.type = 'button';
  if (onClick) b.onclick = onClick;
  return b;
};
let toastTimer;
function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3200);
}
async function copyText(text, done = t('copied')) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = el('textarea'); ta.value = text; document.body.append(ta);
    ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(done);
}
const pad = n => String(n).padStart(2, '0');
function fmtTime(value) {
  if (!value) return '—';
  const d = new Date(value), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay) return `${pad(d.getHours())}.${pad(d.getMinutes())}`;
  if (d.toDateString() === yesterday.toDateString()) return t('yesterday');
  const base = `${d.getDate()} ${MONTHS[state.lang][d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${String(d.getFullYear()).slice(2)}`;
}
function fmtFull(value) {
  if (!value) return '—';
  const d = new Date(value);
  return `${d.getDate()} ${MONTHS[state.lang][d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())} ${t('tz')}`.trimEnd();
}
function fmtSize(bytes) {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
const clock = d => `${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;

/* Counter digit gaya moe-counter: tiap angka di kotaknya sendiri, nol depan diredam. */
function setDigits(node, n, width = 4) {
  const real = String(Math.max(0, n));
  const shown = real.padStart(width, '0');
  const lead = shown.length - real.length;
  node.replaceChildren(...[...shown].map((ch, i) => el('i', ch, i < lead ? 'z' : null)));
  node.setAttribute('aria-label', real);
}

/* Sapaan maskot: selalu dari data asli, bukan hiasan acak. */
function mascotSay(text) {
  const node = $('#mascot-say');
  if (node) node.textContent = text;
}

/* Nama pengirim yang manusiawi, bukan alamat bounce mentah. */
const KNOWN_SENDERS = { aws: 'AWS', github: 'GitHub', google: 'Google', cloudflare: 'Cloudflare', exabytes: 'Exabytes', gitlab: 'GitLab', microsoft: 'Microsoft', apple: 'Apple', amazon: 'Amazon', discord: 'Discord', telegram: 'Telegram', whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', rumahweb: 'Rumahweb', localhost: 'localhost.cc' };
function senderDisplay(email) {
  const name = (email.sender_name || '').replace(/^["']|["']$/g, '').trim();
  if (name && !name.includes('@')) return name;
  const addr = (email.sender || '').toLowerCase();
  const [local, host = ''] = addr.split('@');
  if (['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com'].includes(host)) return local || addr;
  let labels = host.split('.').filter(Boolean);
  if (labels.length >= 3 && labels.at(-1).length === 2 && ['co', 'com', 'net', 'org', 'ac', 'go', 'sch', 'or'].includes(labels.at(-2))) labels = labels.slice(0, -2);
  else labels = labels.slice(0, -1);
  const brand = labels.at(-1) || local || addr;
  return KNOWN_SENDERS[brand] || brand.charAt(0).toUpperCase() + brand.slice(1);
}
const aliasOf = receiver => (receiver || '').split('@')[0];

/* ---------- deteksi kode OTP ----------
   Hanya percaya angka yang dekat kata kunci kode/OTP/verifikasi,
   supaya nomor invoice & tahun tidak ikut tertonjolkan. */
function findCode(...texts) {
  for (const raw of texts) {
    if (!raw) continue;
    const text = String(raw).replace(/\s+/g, ' ');
    const patterns = [
      /(?:otp|kode(?:\s+(?:verifikasi|akses|masuk|login|keamanan))?|verification code|security code|one[- ]time (?:code|password|pin)|pin)\b[^\d]{0,42}?(\d{4,8})\b/i,
      /\b(\d{4,8})\b[^\d]{0,32}?(?:adalah kode|is your (?:otp|code|verification)|otp|kode verifikasi)/i,
      /(?:code|kode)\s*(?:is|:|=)\s*(\d{4,8})\b/i,
    ];
    for (const re of patterns) {
      const m = text.match(re);
      if (!m) continue;
      const code = m[1];
      if (code.length === 4 && /^(19|20)\d\d$/.test(code)) continue; // tahun
      return code;
    }
  }
  return null;
}
function findExpiry(text) {
  if (!text) return null;
  const m = String(text).match(/(?:expire[sd]?|valid|berlaku|kedaluwarsa)[^\d]{0,24}?(\d{1,3})\s*(minutes?|menit|hours?|jam)/i);
  if (!m) return null;
  const unit = /hour|jam/i.test(m[2]) ? t('unitHour') : t('unitMinute');
  return t('expiry', { n: m[1], unit });
}

/* ---------- status baca (lokal perangkat) ---------- */
const readIds = new Set(JSON.parse(localStorage.getItem('inbox-read') || '[]'));
function saveRead() {
  localStorage.setItem('inbox-read', JSON.stringify([...readIds].slice(-600)));
}

/* ---------- API ---------- */
async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { authorization: `Bearer ${state.token}`, 'content-type': 'application/json', ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data.error?.code || null;
    throw err;
  }
  return data;
}


/* ---------- branding otomatis dari MAIL_DOMAIN ---------- */
// Judul situs, teks pembuka, dan placeholder mengikuti domain yang
// dikonfigurasi di server, jadi deployer tidak perlu mengedit HTML.
function applyBranding(domain) {
  if (!domain) return;
  state.mailDomain = domain;
  const dot = domain.indexOf('.');
  const title = $('#site-title');
  if (title) {
    title.textContent = dot > 0 ? domain.slice(0, dot) : domain;
    if (dot > 0) title.append(el('span', domain.slice(dot), 'tld'));
  }
  document.title = `Inbox - ${domain}`;
  const lead = $('#lead-domain'); if (lead) lead.textContent = `@${domain}`;
  document.querySelectorAll('[data-domain-placeholder]').forEach(el => {
    el.placeholder = `${t('eg')} ${el.dataset.domainPlaceholder}@${domain}`;
  });
  const cd = $('#compose-domain'); if (cd) cd.textContent = `@${domain}`;
}
async function loadBranding() {
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    applyBranding(data.mail_domain);
  } catch { /* biarkan teks bawaan */ }
}

/* ---------- masuk / keluar ---------- */
function showLogin(message = '') {
  $('#app-view').classList.add('hidden');
  $('#topbar-actions').classList.add('hidden');
  $('#login-view').classList.remove('hidden');
  $('#login-error').textContent = message;
  document.body.classList.remove('detail-open', 'in-app');
}
async function login(token, remember) {
  state.token = token;
  const data = await api('/api/me');
  state.me = data.token;
  state.sendConfigured = Boolean(data.send_configured);
  state.canSend = Boolean(data.can_send);
  if (data.mail_domain) applyBranding(data.mail_domain);
  if (remember) { localStorage.setItem('inbox-token', token); sessionStorage.removeItem('inbox-token'); }
  else { sessionStorage.setItem('inbox-token', token); localStorage.removeItem('inbox-token'); }
  $('#login-view').classList.add('hidden');
  $('#app-view').classList.remove('hidden');
  $('#topbar-actions').classList.remove('hidden');
  document.body.classList.add('in-app');
  tickClock();
  $('#admin-view').classList.toggle('hidden', !state.me.scopes.includes('admin'));
  $('#banner-view').classList.toggle('hidden', !state.me.scopes.includes('admin'));
  $('#me-name').textContent = state.me.name;
  $('#me-scopes').textContent = state.me.scopes.join(', ');
  renderMeSend();
  // Semua UI kirim hanya tampil bila server terkonfigurasi dan token berhak.
  $('#compose-btn').classList.toggle('hidden', !state.canSend);
  $('#folder-tabs').classList.toggle('hidden', !state.canSend);
  if (state.mailDomain) $('#compose-domain').textContent = `@${state.mailDomain}`;
  await loadEmails();
  if (state.me.scopes.includes('admin')) loadTokens().catch(() => {});
}
function renderMeSend() {
  const node = $('#me-send');
  if (!node || !state.me) return;
  node.textContent = !state.sendConfigured ? t('sendOff')
    : state.canSend ? t('sendOn') : t('sendNoScope');
}
function logout(message = '') {
  localStorage.removeItem('inbox-token');
  sessionStorage.removeItem('inbox-token');
  state.token = ''; state.me = null; state.emails = []; state.knownIds = null;
  state.canSend = false; state.sendConfigured = false; state.folder = 'inbox'; state.sent = [];
  $('#compose').classList.add('hidden');
  applyFolderLabels();
  showLogin(message);
}


/* ---------- banner personal (admin) ---------- */
function bannerStatus(msg) { const el = $('#banner-status'); if (el) el.textContent = msg; }
async function uploadBanner() {
  const file = $('#banner-file')?.files?.[0];
  if (!file) { bannerStatus(t('bannerPick')); return; }
  if (file.size > 512 * 1024) { bannerStatus(t('bannerTooBig')); return; }
  bannerStatus(t('bannerUploading'));
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  try {
    await api('/api/banner', { method: 'POST', body: JSON.stringify({ mime_type: file.type, data_base64: btoa(bin) }) });
    bannerStatus(t('bannerDone'));
  } catch (e) { bannerStatus(t('failed', { msg: e.message })); }
}
async function removeBanner() {
  try {
    await api('/api/banner', { method: 'DELETE' });
    bannerStatus(t('bannerRemoved'));
  } catch (e) { bannerStatus(t('failed', { msg: e.message })); }
}

/* ---------- daftar email ---------- */
function visibleEmails() {
  if (state.chip.type === 'otp') return state.emails.filter(e => findCode(e.subject, e.preview));
  if (state.chip.type === 'alias') return state.emails.filter(e => aliasOf(e.receiver) === state.chip.value);
  return state.emails;
}
function renderChips() {
  const nav = $('#chips');
  nav.replaceChildren();
  const otpCount = state.emails.filter(e => findCode(e.subject, e.preview)).length;
  const aliasCounts = new Map();
  for (const e of state.emails) aliasCounts.set(aliasOf(e.receiver), (aliasCounts.get(aliasOf(e.receiver)) || 0) + 1);
  const topAliases = [...aliasCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const make = (label, count, chip, extra = '') => {
    const b = button(null, `tab ${extra}`);
    b.append(document.createTextNode(label));
    if (count != null) b.append(el('span', `(${count})`, 'count'));
    const active = state.chip.type === chip.type && state.chip.value === chip.value;
    b.setAttribute('aria-pressed', String(active));
    b.onclick = () => {
      state.chip = chip; renderChips(); renderList();
      nav.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    nav.append(b);
  };
  make(t('chipAll'), state.emails.length, { type: 'all', value: '' });
  if (otpCount) make(t('chipOtp'), otpCount, { type: 'otp', value: '' }, 'tab-otp');
  for (const [alias, count] of topAliases) make(alias, count, { type: 'alias', value: alias }, 'tab-alias');
  if (state.chip.type === 'alias' && !topAliases.some(([a]) => a === state.chip.value)) {
    make(state.chip.value, aliasCounts.get(state.chip.value) || 0, state.chip, 'tab-alias');
  }
}
function renderStats() {
  const emails = state.emails;
  const unread = emails.filter(e => !readIds.has(e.id));
  const otpCount = emails.filter(e => findCode(e.subject, e.preview)).length;
  const unreadOtp = unread.filter(e => findCode(e.subject, e.preview)).length;
  setDigits($('#st-total'), emails.length);
  setDigits($('#st-otp'), otpCount);
  setDigits($('#st-unread'), unread.length);
  setDigits($('#st-alias'), new Set(emails.map(e => aliasOf(e.receiver))).size);

  const filtered = $('#search').value.trim() || $('#receiver').value.trim();
  if (!emails.length) mascotSay(filtered ? t('mascotNoMatch') : t('mascotEmpty'));
  else if (unreadOtp) mascotSay(unread.length === 1 ? t('mascotNewOtpOne') : t('mascotNewOtp', { n: unread.length, k: unreadOtp }));
  else if (unread.length) mascotSay(unread.length === 1 ? t('mascotUnreadOne') : t('mascotUnread', { n: unread.length }));
  else if (!$('#auto').checked) mascotSay(t('mascotAutoOff'));
  else mascotSay(t('mascotAllRead'));
}
function clearFilters() {
  $('#search').value = ''; $('#receiver').value = '';
  syncFilterBtn();
  state.chip = { type: 'all', value: '' };
  loadEmails().catch(err => toast(err.message));
}
function renderList() {
  const list = $('#email-list');
  const scroll = list.scrollTop;
  // Pertahankan fokus papan ketik saat daftar digambar ulang.
  const active = document.activeElement;
  const focusRow = list.contains(active) ? active.closest('.row')?.dataset.id : null;
  const focusCode = focusRow && active.classList.contains('code-btn');
  list.replaceChildren();
  list.removeAttribute('aria-busy');
  renderStats();
  const emails = visibleEmails();

  if (!emails.length) {
    const box = el('div', null, 'notice');
    const searching = $('#search').value.trim() || $('#receiver').value.trim() || state.chip.type !== 'all';
    box.append(el('strong', searching ? t('emptySearchTitle') : t('emptyTitle')));
    box.append(el('p', searching ? t('emptySearchText') : t('emptyText')));
    if (searching) box.append(button(t('clearFilters'), 'btn', clearFilters));
    list.append(box);
    return;
  }

  const ol = el('ol', null, 'rows');
  for (const email of emails) {
    const read = readIds.has(email.id);
    const selected = email.id === state.currentId;
    const li = el('li', null, `row${read ? ' row-read' : ''}${selected ? ' active' : ''}`);
    li.dataset.id = email.id;

    const open = button(null, 'row-open', () => openEmail(email.id));
    if (selected) open.setAttribute('aria-current', 'true');
    const sender = senderDisplay(email);
    const main = el('span', null, 'row-main');
    const line1 = el('span', null, 'row-line1');
    if (!read) line1.append(el('span', t('newMark'), 'new-mark'));
    line1.append(el('span', sender, 'row-sender'));
    line1.append(el('span', aliasOf(email.receiver), 'tag'));
    main.append(line1, el('span', email.subject || t('noSubject'), 'row-subject'));
    const preview = (email.preview || '').replace(/\s+/g, ' ').trim();
    if (preview) main.append(el('span', preview, 'row-preview'));
    const side = el('span', null, 'row-side');
    const time = el('time', fmtTime(email.received_at), 'row-time');
    if (email.received_at) time.dateTime = email.received_at;
    time.title = fmtFull(email.received_at);
    side.append(time);
    open.append(main, side);
    li.append(open);

    const code = findCode(email.subject, email.preview);
    if (code) {
      li.classList.add('has-code');
      const copy = button(null, 'code-btn', ev => { ev.stopPropagation(); copyText(code, t('codeCopied', { code })); });
      copy.append(el('b', code), el('small', t('copy')));
      copy.title = t('copyCodeTitle');
      copy.setAttribute('aria-label', t('copyCodeAria', { code }));
      li.append(copy);
    }
    ol.append(li);
  }
  list.append(ol);
  list.scrollTop = scroll;
  if (focusRow) {
    const row = list.querySelector(`.row[data-id="${CSS.escape(focusRow)}"]`);
    row?.querySelector(focusCode ? '.code-btn' : '.row-open')?.focus({ preventScroll: true });
  }
}
function renderSkeleton() {
  const list = $('#email-list');
  list.replaceChildren();
  list.setAttribute('aria-busy', 'true');
  for (let i = 0; i < 9; i++) {
    const row = el('div', null, 'skeleton-row');
    row.setAttribute('aria-hidden', 'true');
    const main = el('span'); main.append(el('i'), el('i'), el('i'));
    const side = el('span'); side.append(el('i'));
    row.append(main, side);
    list.append(row);
  }
}
function setBusy(busy) {
  const btn = $('#refresh');
  btn.setAttribute('aria-busy', String(busy));
  $('#refresh-label').textContent = busy ? t('refreshing') : t('refresh');
}
async function loadEmails() {
  if (state.loading) return;
  state.loading = true;
  setBusy(true);
  const first = state.knownIds === null;
  if (first) { renderSkeleton(); $('#status').textContent = t('loading'); mascotSay(t('mascotChecking')); }
  try {
    const params = new URLSearchParams({ limit: '100' });
    if ($('#search').value.trim()) params.set('q', $('#search').value.trim());
    if ($('#receiver').value.trim()) params.set('receiver', $('#receiver').value.trim());
    const data = await api(`/api/emails?${params}`);

    const newOnes = first ? [] : data.emails.filter(e => !state.knownIds.has(e.id));
    state.emails = data.emails;
    state.knownIds = new Set(data.emails.map(e => e.id));

    if (first && !localStorage.getItem('inbox-read-init')) {
      // Kunjungan pertama: yang sudah ada dianggap sudah dibaca,
      // supaya penanda "baru" hanya untuk email yang datang setelah ini.
      for (const e of data.emails) readIds.add(e.id);
      saveRead();
      localStorage.setItem('inbox-read-init', '1');
    }
    renderChips();
    renderList();
    state.statusKey = 'statusUpdated'; state.statusVars = { count: data.count, time: clock(new Date()) };
    $('#status').textContent = t(state.statusKey, state.statusVars);

    if (newOnes.length) {
      const list = $('#email-list');
      if (list.scrollTop > 320) {
        const pill = $('#new-pill');
        state.newPillCount = newOnes.length;
        pill.textContent = t('newPill', { n: newOnes.length });
        pill.classList.remove('hidden');
      } else {
        toast(newOnes.length === 1 ? t('newEmailToast', { subject: newOnes[0].subject || senderDisplay(newOnes[0]) }) : t('newEmailsToast', { n: newOnes.length }));
      }
    }
  } catch (err) {
    if (err.status === 401) { logout(t('sessionExpired')); throw err; }
    if (first) {
      const list = $('#email-list');
      list.replaceChildren();
      list.removeAttribute('aria-busy');
      const box = el('div', null, 'notice error');
      box.append(el('strong', t('loadFailTitle')));
      box.append(el('p', err.message));
      box.append(button(t('retry'), 'btn', () => loadEmails().catch(() => {})));
      list.append(box);
      $('#status').textContent = '';
      mascotSay(t('mascotLoadFail'));
    }
    throw err;
  } finally {
    state.loading = false;
    setBusy(false);
  }
}

/* ---------- detail email ---------- */
function safeHtmlDocument(html, allowImages) {
  const imgSrc = allowImages ? 'https: http: data:' : 'data:';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline'; font-src data:; media-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'">
    <meta name="referrer" content="no-referrer">
    <style>body{font:14px/1.6 Verdana,Tahoma,sans-serif;color:#202122;margin:14px;overflow-wrap:break-word}img,table{max-width:100%}img{height:auto}a{color:#0645ad}</style>
    </head><body>${html}</body></html>`;
}
function linkifiedText(text) {
  const box = el('div', null, 'body-text');
  const parts = String(text || '').split(/(https?:\/\/[^\s<>"']+)/g);
  for (const part of parts) {
    if (/^https?:\/\//.test(part)) {
      const a = el('a', part);
      a.href = part; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow';
      box.append(a);
    } else box.append(document.createTextNode(part));
  }
  return box;
}
async function openEmail(id) {
  $('#compose').classList.add('hidden');
  state.currentId = id;
  readIds.add(id); saveRead();
  renderList();
  const detail = $('#detail');
  $('#detail-empty').classList.add('hidden');
  detail.classList.remove('hidden');
  detail.replaceChildren(detailBar(null), el('p', t('loadingEmail'), 'detail-loading'));
  if (!document.body.classList.contains('detail-open')) {
    document.body.classList.add('detail-open');
    if (matchMedia('(max-width: 860px)').matches) {
      history.pushState({ email: id }, '');
      state.pushed = true;
    }
  }
  $('#pane-detail').scrollTop = 0;

  let email;
  try {
    ({ email } = await api(`/api/emails/${encodeURIComponent(id)}`));
  } catch (err) {
    if (state.currentId !== id) return;
    detail.replaceChildren(detailBar(null), el('p', t('openEmailFail', { msg: err.message }), 'detail-loading'));
    return;
  }
  if (state.currentId !== id) return; // sudah pindah email lain
  state.current = email;
  renderDetail(email);
}
function closeDetail(fromPop = false) {
  document.body.classList.remove('detail-open');
  if (state.pushed && !fromPop) { state.pushed = false; history.back(); }
  state.pushed = false;
}
function detailBar(email) {
  const bar = el('div', null, 'detail-bar');
  bar.append(button(t('backToList'), 'link-btn back-link', () => closeDetail()));
  const crumbs = el('span', null, 'crumbs');
  crumbs.append(document.createTextNode(t('detailTitle')));
  if (email) {
    crumbs.append(document.createTextNode(' » '));
    crumbs.append(el('span', aliasOf(email.receiver), 'mono'));
  }
  bar.append(crumbs, el('span', null, 'spacer'));
  return bar;
}
function renderDetail(email) {
  const detail = $('#detail');
  detail.replaceChildren();
  const canDelete = state.me.scopes.includes('admin') || state.me.scopes.includes('delete');
  const code = findCode(email.subject, email.body_text);
  const subject = email.subject || t('noSubject');

  const bar = detailBar(email);
  if (state.canSend) {
    const reply = button(t('reply'), 'link-btn bracket', () => openCompose(email));
    reply.setAttribute('aria-label', t('replyAria'));
    bar.append(reply);
  }
  if (canDelete) {
    const del = button(t('deleteBtn'), 'link-btn bracket danger', async () => {
      const ok = await confirmDialog(t('deleteTitle'), t('deleteText', { subject }), t('deleteConfirm'));
      if (!ok) return;
      try {
        await api(`/api/emails/${encodeURIComponent(email.id)}`, { method: 'DELETE' });
        toast(t('emailDeleted'));
        state.currentId = null; state.current = null;
        closeDetail();
        $('#detail').classList.add('hidden');
        $('#detail-empty').classList.remove('hidden');
        await loadEmails();
      } catch (err) { toast(err.message); }
    });
    del.setAttribute('aria-label', t('deleteAria'));
    bar.append(del);
  }
  const page = el('div', null, 'detail-body');
  detail.append(bar, page);
  page.append(el('h1', subject, 'entry-title'));

  // Kepala entri: kotak kode (fieldset bergaris) + infobox metadata bergrid
  const head = el('div', null, 'entry-head');
  if (code) {
    const box = el('fieldset', null, 'code-box');
    box.append(el('legend', t('codeBoxLegend')));
    const line = el('div', null, 'code-line');
    line.append(el('span', code, 'code'));
    line.append(button(t('copyCode'), 'btn btn-strong', () => copyText(code, t('codeCopied', { code }))));
    box.append(line);
    const expiry = findExpiry(email.body_text);
    if (expiry) box.append(el('p', expiry, 'expiry'));
    head.append(box);
  }
  const infoWrap = el('div', null, 'infobox-wrap');
  const table = el('table', null, 'grid-table infobox');
  const tbody = el('tbody');
  const row = (label, value, mono) => {
    const tr = el('tr');
    const th = el('th', label); th.scope = 'row';
    tr.append(th, el('td', value, mono ? 'mono' : null));
    tbody.append(tr);
  };
  row(t('from'), senderDisplay(email));
  row(t('address'), email.sender || '—', true);
  row(t('to'), email.receiver || '—', true);
  row(t('received'), fmtFull(email.received_at));
  if (email.attachments?.length) row(t('attachmentsLabel'), t('attachmentsCount', { n: email.attachments.length }));
  table.append(tbody);
  infoWrap.append(table);
  head.append(infoWrap);
  page.append(head);

  if (email.attachments?.length) {
    const attRule = el('h2', null, 'star-rule');
    attRule.append(el('span', t('attachmentsRule', { n: email.attachments.length })));
    page.append(attRule);
    const wrap = el('ul', null, 'attachments');
    for (const a of email.attachments) {
      const item = el('li', null, 'attachment');
      const grow = el('span', null, 'grow');
      grow.append(document.createTextNode(a.filename || t('unnamed')));
      grow.append(el('small', [a.mime_type, fmtSize(a.size), a.stored ? '' : t('attNotStored')].filter(Boolean).join(', ')));
      item.append(grow);
      if (a.stored) {
        item.append(button(t('download'), 'btn', async () => {
          const res = await fetch(`/api/attachments/${encodeURIComponent(a.id)}/download`, {
            headers: { authorization: `Bearer ${state.token}` },
          });
          if (!res.ok) return toast(t('downloadFail'));
          const url = URL.createObjectURL(await res.blob());
          const link = document.createElement('a');
          link.href = url; link.download = a.filename || 'attachment'; link.click();
          URL.revokeObjectURL(url);
        }));
      }
      wrap.append(item);
    }
    page.append(wrap);
  }

  // Isi: HTML (iframe sandbox) atau teks. Email berkode default ke teks, lebih jernih.
  // Gambar eksternal tampil secara default; tombolnya untuk menyembunyikan.
  let mode = email.body_html && !code ? 'html' : 'text';
  let allowImages = true;
  const bodyBox = el('div', null, 'body-box');
  const renderBody = () => {
    bodyBox.replaceChildren();
    if (mode === 'html' && email.body_html) {
      const frame = document.createElement('iframe');
      frame.className = 'email-frame';
      frame.title = t('iframeTitle');
      frame.setAttribute('sandbox', '');
      frame.referrerPolicy = 'no-referrer';
      frame.srcdoc = safeHtmlDocument(email.body_html, allowImages);
      bodyBox.append(frame);
    } else {
      bodyBox.append(linkifiedText(email.body_text || t('noBody')));
    }
  };

  const viewBar = el('div', null, 'view-bar');
  const links = el('div', null, 'view-links');
  if (email.body_html) {
    const tabs = el('div', null, 'view-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', t('viewAria'));
    const bHtml = button(t('viewOriginal'), 'tab');
    const bText = button(t('viewText'), 'tab');
    const imgBtn = button(null, 'link-btn bracket');
    const sync = () => {
      bHtml.setAttribute('aria-pressed', String(mode === 'html'));
      bText.setAttribute('aria-pressed', String(mode === 'text'));
      imgBtn.classList.toggle('hidden', mode !== 'html');
      imgBtn.textContent = allowImages ? t('hideImages') : t('showImages');
    };
    bHtml.onclick = () => { if (mode === 'html') return; mode = 'html'; sync(); renderBody(); };
    bText.onclick = () => { if (mode === 'text') return; mode = 'text'; sync(); renderBody(); };
    imgBtn.onclick = () => { allowImages = !allowImages; sync(); renderBody(); };
    tabs.append(bHtml, bText);
    viewBar.append(tabs);
    links.append(imgBtn);
    sync();
  }
  links.append(button(t('copyBody'), 'link-btn bracket', () => copyText(email.body_text || '', t('bodyCopied'))));
  viewBar.append(links);
  const rule = el('p', null, 'star-rule');
  rule.append(el('span', t('bodyRule')));
  page.append(rule, viewBar, bodyBox);
  renderBody();

  const foot = el('p', null, 'entry-foot');
  foot.append(document.createTextNode(t('receivedFoot', { date: fmtFull(email.received_at) })));
  if (email.raw_size) foot.append(document.createTextNode(t('rawSize', { size: fmtSize(email.raw_size) })));
  foot.append(document.createTextNode('. ID: '));
  foot.append(el('span', email.id, 'mono'));
  page.append(foot);
}

/* ---------- Sent folder & compose ---------- */
function enterDetailPane() {
  if (!document.body.classList.contains('detail-open')) {
    document.body.classList.add('detail-open');
    if (matchMedia('(max-width: 860px)').matches) {
      history.pushState({ pane: true }, '');
      state.pushed = true;
    }
  }
  $('#pane-detail').scrollTop = 0;
}
function applyFolderLabels() {
  const folder = state.folder;
  $('#folder-inbox').setAttribute('aria-pressed', String(folder === 'inbox'));
  $('#folder-sent').setAttribute('aria-pressed', String(folder === 'sent'));
  $('#list-title').textContent = folder === 'sent' ? t('sent') : t('inbox');
  $('#list-head-main').textContent = folder === 'sent' ? t('listHeadSentMain') : t('listHeadMain');
  $('#list-head-side').textContent = folder === 'sent' ? t('listHeadSentSide') : t('listHeadSide');
  $('#live-state').classList.toggle('hidden', folder === 'sent');
  $('#chips').classList.toggle('hidden', folder === 'sent');
  $('#search').placeholder = folder === 'sent' ? t('sentSearchPlaceholder') : t('searchPlaceholder');
  syncLive();
}
function setFolder(folder) {
  state.folder = folder;
  applyFolderLabels();
  if (folder === 'sent') loadSent().catch(err => toast(err.message));
  else loadEmails().catch(err => toast(err.message));
}
function refreshCurrent() {
  return state.folder === 'sent' ? loadSent() : loadEmails();
}
async function loadSent() {
  const params = new URLSearchParams({ limit: '100' });
  if ($('#search').value.trim()) params.set('q', $('#search').value.trim());
  const data = await api(`/api/sent?${params}`);
  state.sent = data.sent;
  renderSentList();
  state.statusKey = 'statusSentUpdated'; state.statusVars = { count: data.count, time: clock(new Date()) };
  $('#status').textContent = t(state.statusKey, state.statusVars);
}
function renderSentList() {
  const list = $('#email-list');
  list.replaceChildren();
  list.removeAttribute('aria-busy');
  if (!state.sent.length) {
    const box = el('div', null, 'notice');
    box.append(el('strong', t('sentEmptyTitle')));
    box.append(el('p', t('sentEmptyText')));
    box.append(button(t('writeLetter'), 'btn', () => openCompose()));
    list.append(box);
    return;
  }
  const ol = el('ol', null, 'rows');
  for (const sent of state.sent) {
    const selected = sent.id === state.currentId;
    const li = el('li', null, `row row-read${selected ? ' active' : ''}`);
    li.dataset.id = sent.id;
    const open = button(null, 'row-open', () => openSent(sent.id));
    if (selected) open.setAttribute('aria-current', 'true');
    const main = el('span', null, 'row-main');
    const line1 = el('span', null, 'row-line1');
    line1.append(el('span', (sent.to_addrs || []).join(', ') || '—', 'row-sender'));
    line1.append(el('span', aliasOf(sent.from_addr), 'tag'));
    main.append(line1, el('span', sent.subject || t('noSubject'), 'row-subject'));
    const preview = (sent.preview || '').replace(/\s+/g, ' ').trim();
    if (preview) main.append(el('span', preview, 'row-preview'));
    const side = el('span', null, 'row-side');
    const time = el('time', fmtTime(sent.created_at), 'row-time');
    if (sent.created_at) time.dateTime = sent.created_at;
    time.title = fmtFull(sent.created_at);
    side.append(time);
    open.append(main, side);
    li.append(open);
    ol.append(li);
  }
  list.append(ol);
}
async function openSent(id) {
  $('#compose').classList.add('hidden');
  state.currentId = id;
  renderSentList();
  const detail = $('#detail');
  $('#detail-empty').classList.add('hidden');
  detail.classList.remove('hidden');
  detail.replaceChildren(detailBar(null), el('p', t('loadingSent'), 'detail-loading'));
  enterDetailPane();
  let sent;
  try {
    ({ sent } = await api(`/api/sent/${encodeURIComponent(id)}`));
  } catch (err) {
    if (state.currentId !== id) return;
    detail.replaceChildren(detailBar(null), el('p', t('openSentFail', { msg: err.message }), 'detail-loading'));
    return;
  }
  if (state.currentId !== id) return;
  state.currentSent = sent;
  renderSentDetail(sent);
}
function renderSentDetail(sent) {
  const detail = $('#detail');
  detail.replaceChildren();
  const bar = detailBar(null);
  bar.querySelector('.crumbs').textContent = t('sentCrumbs', { alias: aliasOf(sent.from_addr) });
  const page = el('div', null, 'detail-body');
  detail.append(bar, page);
  page.append(el('h1', sent.subject || t('noSubject'), 'entry-title'));
  const infoWrap = el('div', null, 'infobox-wrap');
  const table = el('table', null, 'grid-table infobox');
  const tbody = el('tbody');
  const row = (label, value, mono) => {
    const tr = el('tr');
    const th = el('th', label); th.scope = 'row';
    tr.append(th, el('td', value, mono ? 'mono' : null));
    tbody.append(tr);
  };
  row(t('from'), sent.from_addr || '—', true);
  row(t('to'), (sent.to_addrs || []).join(', ') || '—', true);
  row(t('sentAt'), fmtFull(sent.created_at));
  row(t('statusLabel'), sent.status === 'sent' ? t('statusAccepted') : sent.status);
  table.append(tbody);
  infoWrap.append(table);
  page.append(infoWrap);
  const rule = el('p', null, 'star-rule');
  rule.append(el('span', t('bodyRule')));
  const bodyBox = el('div', null, 'body-box');
  bodyBox.append(linkifiedText(sent.body_text || t('noBody')));
  page.append(rule, bodyBox);
  const foot = el('p', null, 'entry-foot');
  foot.append(document.createTextNode(t('sentFoot')));
  if (sent.provider_id) {
    foot.append(document.createTextNode(' ID Resend: '));
    foot.append(el('span', sent.provider_id, 'mono'));
  }
  page.append(foot);
}
function renderComposeHead() {
  const title = $('#compose-title'), hint = $('#compose-hint');
  if (!title || !hint) return;
  if (state.composeMode === 'reply') {
    title.textContent = t('replyTitle');
    hint.textContent = t('replyHint', { addr: state.composeReplyAddr, alias: state.composeReplyAlias });
  } else {
    title.textContent = t('composeTitle');
    hint.textContent = state.composeMode === 'draft' ? t('draftHint') : t('composeHint');
  }
}
function openCompose(replyEmail = null) {
  if (!state.canSend) return;
  state.composeReturnId = replyEmail?.id || null;
  state.composeReplyId = replyEmail?.id || null;
  $('#compose-error').textContent = '';
  if (replyEmail) {
    state.draftKept = false;
    state.composeMode = 'reply';
    state.composeReplyAddr = replyEmail.reply_to || replyEmail.sender;
    state.composeReplyAlias = replyEmail.receiver;
    $('#compose-from').value = aliasOf(replyEmail.receiver);
    $('#compose-to').value = replyEmail.reply_to || replyEmail.sender || '';
    const subject = (replyEmail.subject || '').trim();
    $('#compose-subject').value = /^re:/i.test(subject) ? subject : `Re: ${subject}`;
    const quote = (replyEmail.body_text || '').trim().split('\n').slice(0, 30)
      .map(line => `> ${line}`).join('\n');
    $('#compose-text').value = quote
      ? `\n\n---\n${t('quoteOn', { date: fmtFull(replyEmail.received_at), addr: replyEmail.reply_to || replyEmail.sender })}\n${quote}`
      : '';
  } else if (!state.draftKept) {
    state.composeMode = 'new';
    if (!$('#compose-from').value.trim()) {
      const topAlias = state.emails.length ? aliasOf(state.emails[0].receiver) : '';
      $('#compose-from').value = topAlias;
    }
    $('#compose-to').value = '';
    $('#compose-subject').value = '';
    $('#compose-text').value = '';
  } else {
    state.composeMode = 'draft';
  }
  renderComposeHead();
  $('#detail').classList.add('hidden');
  $('#detail-empty').classList.add('hidden');
  $('#compose').classList.remove('hidden');
  enterDetailPane();
  const focusEl = $('#compose-to').value ? $('#compose-text') : $('#compose-to');
  focusEl.focus();
  if (focusEl.id === 'compose-text') focusEl.setSelectionRange(0, 0);
}
function closeCompose(fromPop = false) {
  const hadText = $('#compose-text').value.trim() || $('#compose-subject').value.trim();
  state.draftKept = Boolean(hadText) && !state.composeReplyId;
  $('#compose').classList.add('hidden');
  const returningToDetail = (state.composeReturnId && state.current?.id === state.composeReturnId)
    || (state.currentId && state.folder === 'sent');
  if (returningToDetail) $('#detail').classList.remove('hidden');
  else $('#detail-empty').classList.remove('hidden');
  state.composeReplyId = null;
  state.composeReturnId = null;
  // Batal dari balasan kembali ke isi surat asal; tombol kembali browser
  // (fromPop) menutup panel sekalian ke daftar.
  if (!returningToDetail || fromPop) closeDetail(fromPop);
}
async function submitCompose(e) {
  e.preventDefault();
  const fromAlias = $('#compose-from').value.trim().replace(/@.*$/, '');
  const to = $('#compose-to').value.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const subject = $('#compose-subject').value.trim();
  const text = $('#compose-text').value;
  const fail = message => { $('#compose-error').textContent = message; };
  $('#compose-error').textContent = '';
  if (!fromAlias) return fail(t('errFromAlias'));
  if (!to.length) return fail(t('errTo'));
  if (to.length > 5) return fail(t('errToMax'));
  if (!subject) return fail(t('errSubject'));
  if (!text.trim()) return fail(t('errBody'));
  const from = state.mailDomain ? `${fromAlias}@${state.mailDomain}` : fromAlias;
  const ok = await confirmDialog(t('sendConfirmTitle'),
    t('sendConfirmText', { from, to: to.join(', '), subject }),
    t('sendNow'), false);
  if (!ok) return;
  const sendBtn = $('#compose-send');
  sendBtn.disabled = true;
  sendBtn.textContent = t('sending');
  try {
    const data = await api('/api/send', {
      method: 'POST',
      body: JSON.stringify({
        from_alias: fromAlias, to, subject, text,
        ...(state.composeReplyId ? { in_reply_to_email_id: state.composeReplyId } : {}),
      }),
    });
    state.draftKept = false;
    state.composeReplyId = null;
    state.composeReturnId = null;
    $('#compose').classList.add('hidden');
    toast(t('sentToast'));
    mascotSay(t('sentMascot'));
    setFolder('sent');
    if (data.sent?.id) openSent(data.sent.id);
  } catch (err) {
    fail(err.code === 'send_not_configured'
      ? t('sendNotConfigured')
      : t('sendFail', { msg: err.message }));
  } finally {
    sendBtn.disabled = false;
    sendBtn.textContent = t('sendBtn');
  }
}

/* ---------- dialog ---------- */
function confirmDialog(title, text, okLabel = t('confirmOk'), danger = true) {
  return new Promise(resolve => {
    const dlg = $('#confirm-dialog');
    let result = false;
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('#confirm-ok').textContent = okLabel;
    $('#confirm-ok').className = danger ? 'btn btn-danger' : 'btn btn-strong';
    $('#confirm-ok').onclick = () => { result = true; dlg.close(); };
    $('#confirm-cancel').onclick = () => dlg.close();
    dlg.onclose = () => { dlg.onclose = null; resolve(result); };
    dlg.showModal();
    $('#confirm-cancel').focus();
  });
}
for (const dlg of $$('dialog.win')) {
  dlg.addEventListener('click', e => {
    if (e.target !== dlg) return; // klik di backdrop menarget <dialog> itu sendiri
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
  dlg.querySelector('[data-close]')?.addEventListener('click', () => dlg.close());
}

/* ---------- token terpisah (admin) ---------- */
async function loadTokens() {
  const data = await api('/api/tokens');
  const list = $('#token-list');
  list.replaceChildren();
  if (!data.tokens.length) list.append(el('p', t('tokensEmpty'), 'muted'));
  for (const token of data.tokens) {
    const row = el('div', null, 'token-row');
    const grow = el('span', null, 'grow');
    grow.append(document.createTextNode(token.name));
    if (token.revoked_at) grow.append(el('span', t('tokenRevoked'), 'revoked'));
    grow.append(el('small', t('tokenMeta', { scopes: token.scopes.join(', '), aliases: token.alias_patterns.join(', ') }) + (token.expires_at ? t('tokenUntil', { date: fmtFull(token.expires_at) }) : '')));
    row.append(grow);
    if (!token.revoked_at && token.id !== state.me.id) {
      row.append(button(t('revoke'), 'btn btn-danger', async () => {
        if (!await confirmDialog(t('revokeTitle'), t('revokeText', { name: token.name }), t('revoke'))) return;
        try { await api(`/api/tokens/${encodeURIComponent(token.id)}`, { method: 'DELETE' }); await loadTokens(); }
        catch (err) { toast(err.message); }
      }));
    }
    list.append(row);
  }
}

/* ---------- peristiwa ---------- */
$('#login-form').onsubmit = async e => {
  e.preventDefault();
  $('#login-error').textContent = '';
  $('#login-submit').disabled = true;
  $('#login-submit').textContent = t('loginChecking');
  try {
    await login($('#token').value.trim(), $('#remember').checked);
    $('#token').value = '';
  } catch (err) {
    $('#login-error').textContent = err.status === 401
      ? t('loginBadCode')
      : t('loginFail', { msg: err.message });
  } finally {
    $('#login-submit').disabled = false;
    $('#login-submit').textContent = t('loginTitle');
  }
};
$('#toggle-token').onclick = () => {
  const input = $('#token');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  $('#toggle-token').textContent = show ? t('hide') : t('show');
  $('#toggle-token').setAttribute('aria-pressed', String(show));
};
$('#logout').onclick = () => { $('#menu-dialog').close(); logout(); };
$('#menu-btn').onclick = () => $('#menu-dialog').showModal();
$('#refresh').onclick = () => refreshCurrent().catch(err => toast(err.message));
$('#compose-btn').onclick = () => openCompose();
$('#folder-inbox').onclick = () => { if (state.folder !== 'inbox') setFolder('inbox'); };
$('#folder-sent').onclick = () => { if (state.folder !== 'sent') setFolder('sent'); };
$('#compose-form').onsubmit = submitCompose;
$('#compose-cancel').onclick = () => closeCompose();
$('#compose-back').onclick = () => closeCompose();

const syncFilterBtn = () => $('#filter-btn').classList.toggle('on', Boolean($('#receiver').value.trim()));
$('#filter-btn').onclick = () => {
  const row = $('#filter-row');
  const open = row.classList.toggle('hidden') === false;
  $('#filter-btn').setAttribute('aria-expanded', String(open));
  if (open) $('#receiver').focus();
};
$('#new-pill').onclick = () => {
  $('#email-list').scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('#new-pill').classList.add('hidden');
};
$('#email-list').addEventListener('scroll', e => {
  if (e.target.scrollTop < 120) $('#new-pill').classList.add('hidden');
}, { passive: true });

let debounce;
for (const id of ['#search', '#receiver']) {
  $(id).addEventListener('input', () => {
    syncFilterBtn();
    clearTimeout(debounce);
    debounce = setTimeout(() => refreshCurrent().catch(err => toast(err.message)), 350);
  });
}
$('#search-form').onsubmit = e => {
  e.preventDefault();
  clearTimeout(debounce);
  refreshCurrent().catch(err => toast(err.message));
};

/* Auto-reload: only while the tab is visible and signed in. */
const autoBox = $('#auto');
autoBox.checked = localStorage.getItem('inbox-auto') !== '0';
const syncLive = () => {
  const live = $('#live-state');
  live.textContent = autoBox.checked ? t('liveAuto') : t('liveOff');
  live.classList.toggle('off', !autoBox.checked);
};
autoBox.onchange = () => {
  localStorage.setItem('inbox-auto', autoBox.checked ? '1' : '0');
  syncLive();
  if (state.me && state.knownIds) renderStats();
};
syncLive();
setInterval(() => {
  if (!autoBox.checked || !state.me || document.hidden || state.loading) return;
  if (state.folder !== 'inbox') return; // folder Terkirim tidak dimuat ulang sendiri
  loadEmails().catch(() => {});
}, AUTO_MS);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && autoBox.checked && state.me && state.folder === 'inbox') loadEmails().catch(() => {});
});

$('#token-form').onsubmit = async e => {
  e.preventDefault();
  const form = new FormData(e.target);
  const aliases = String(form.get('aliases') || '').split(',').map(s => s.trim()).filter(Boolean);
  const body = {
    name: form.get('name'),
    scopes: String(form.get('scopes')).split(','),
    alias_patterns: aliases.length ? aliases : ['*'],
  };
  if (form.get('days')) body.expires_in_days = Number(form.get('days'));
  try {
    const data = await api('/api/tokens', { method: 'POST', body: JSON.stringify(body) });
    $('#new-token-value').textContent = data.token;
    $('#new-token').classList.remove('hidden');
    $('#copy-new-token').onclick = () => copyText(data.token, t('tokenCopied'));
    e.target.reset();
    await loadTokens();
  } catch (err) { toast(err.message); }
};

/* Tombol kembali Android / browser menutup detail, bukan keluar inbox. */
addEventListener('popstate', () => {
  if (!$('#compose').classList.contains('hidden')) closeCompose(true);
  else if (document.body.classList.contains('detail-open')) closeDetail(true);
});
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; // dialog menangani tombolnya sendiri
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if (e.key === '/' && !typing && state.me) { e.preventDefault(); $('#search').focus(); }
  if (e.key === 'c' && !typing && state.me && state.canSend) { e.preventDefault(); openCompose(); }
  if (e.key === 'Escape' && !$('#compose').classList.contains('hidden')) closeCompose();
  else if (e.key === 'Escape' && document.body.classList.contains('detail-open')) closeDetail();
  if ((e.key === 'j' || e.key === 'k') && !typing && state.me && state.folder === 'inbox') {
    const emails = visibleEmails();
    if (!emails.length) return;
    const idx = emails.findIndex(em => em.id === state.currentId);
    const next = e.key === 'j'
      ? emails[Math.min(idx + 1, emails.length - 1)]
      : emails[Math.max(idx - 1, 0)];
    if (next && next.id !== state.currentId) {
      openEmail(next.id);
      document.querySelector(`.row[data-id="${CSS.escape(next.id)}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }
});

/* Widget jam: hanya berdetak saat sudah masuk dan tab terlihat. */
function tickClock() {
  const now = new Date();
  $('#clock-time').textContent = clock(now);
  $('#clock-date').textContent = `${DAYS[state.lang][now.getDay()]}, ${now.getDate()} ${MONTHS[state.lang][now.getMonth()]} ${now.getFullYear()}`;
}
setInterval(() => { if (state.me && !document.hidden) tickClock(); }, 1000);

/* ---------- mulai ---------- */
for (const btn of $$('.lang-btn')) btn.onclick = () => setLang(btn.dataset.lang);
$('#lang-select').onchange = e => setLang(e.target.value);
applyI18n();
loadBranding();
$('#banner-upload')?.addEventListener('click', uploadBanner);
$('#banner-remove')?.addEventListener('click', removeBanner);
$('#page-foot').textContent = t('pageOpened', { time: clock(state.pageOpenedAt) });
const visits = (Number(localStorage.getItem('inbox-visits')) || 0) + 1;
localStorage.setItem('inbox-visits', String(visits));
setDigits($('#visit-ctr'), visits);
for (const id of ['#st-total', '#st-otp', '#st-unread', '#st-alias']) setDigits($(id), 0);
if (state.token) {
  login(state.token, Boolean(localStorage.getItem('inbox-token')))
    .catch(err => { if (err.status === 401) logout(t('sessionExpired')); else showLogin(t('sessionRestoreFail', { msg: err.message })); });
} else {
  showLogin();
}
