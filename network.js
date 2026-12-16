// network.js — пряме P2P-з'єднання через PeerJS (WebRTC). Без власного сервера:
// для «рукостискання» використовується безкоштовний публічний брокер PeerJS, далі дані йдуть напряму.
const PREFIX = 'midnight-express-187-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class Net {
  constructor() {
    this.peer = null; this.conn = null; this.isHost = false; this.code = ''; this.handlers = {};
  }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.handlers[ev] || []).forEach((f) => f(...a)); }
  get connected() { return !!(this.conn && this.conn.open); }

  static makeCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return s;
  }
  _check() {
    if (typeof window.Peer === 'undefined') throw new Error('Бібліотека PeerJS не завантажилась (немає інтернету?)');
  }

  // Створити рейс: реєструємо id з кодом кімнати і чекаємо на напарника
  host(tries = 3) {
    this._check(); this.isHost = true;
    return new Promise((resolve, reject) => {
      const code = Net.makeCode();
      const peer = new window.Peer(PREFIX + code, { debug: 1 });
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; peer.destroy(); reject(new Error('Брокер PeerJS не відповідає')); } }, 12000);
      peer.on('open', () => {
        if (done) return; done = true; clearTimeout(timer);
        this.peer = peer; this.code = code;
        peer.on('connection', (c) => {
          if (this.connected) {   // у рейсі лише двоє
            c.on('open', () => { c.send({ type: 'full' }); setTimeout(() => c.close(), 400); });
            return;
          }
          this._attach(c);
        });
        peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
        resolve(code);
      });
      peer.on('error', (e) => {
        if (!done) {
          done = true; clearTimeout(timer); peer.destroy();
          if (e.type === 'unavailable-id' && tries > 0) this.host(tries - 1).then(resolve, reject);
          else reject(e);
        } else this.emit('error', e);
      });
    });
  }

  // Приєднатися за кодом
  join(code) {
    this._check(); this.isHost = false;
    return new Promise((resolve, reject) => {
      const peer = new window.Peer({ debug: 1 }); this.peer = peer;
      let done = false;
      const fail = (e) => { if (done) return; done = true; clearTimeout(timer); reject(e); };
      const timer = setTimeout(() => fail(new Error('Час очікування вичерпано. Перевірте код рейсу.')), 15000);
      peer.on('open', () => {
        const c = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true, serialization: 'json' });
        this._attach(c);
        c.on('open', () => { if (done) return; done = true; clearTimeout(timer); resolve(); });
      });
      peer.on('error', (e) => {
        if (e.type === 'peer-unavailable') fail(new Error('Рейс із таким кодом не знайдено.'));
        else if (!done) fail(e);
        else this.emit('error', e);
      });
    });
  }

  _attach(c) {
    this.conn = c;
    c.on('open', () => this.emit('connect'));
    c.on('data', (d) => this.emit('data', d));
    c.on('close', () => { if (this.conn === c) { this.conn = null; this.emit('disconnect'); } });
    c.on('error', (e) => this.emit('error', e));
  }

  send(obj) {
    if (!this.connected) return;
    try { this.conn.send(obj); } catch (e) { /* канал закрито */ }
  }
}
