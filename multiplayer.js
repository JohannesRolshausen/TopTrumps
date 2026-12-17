/* ==========================================================================
   AI DOOM TOP TRUMPS · LATE NIGHT DEAL — WEBRTC P2P MULTIPLAYER ENGINE
   Supports:
   1. Instant Room Code & QR Invite (WebRTC via PeerJS + Local WebRTC Channel)
   2. Zero-Server Direct WebRTC Handshake (Compressed SDP Offer/Answer Tokens)
   3. Solo / Hybrid Table with Frontier AI Personas
   ========================================================================== */

(() => {
  'use strict';

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const PEER_ID_PREFIX = 'aidoom-tt-v1-';
  const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  // Exact pixel-measured Y coordinates on 720x1120 card assets: y = 847 + idx * 32
  const STATS = [
    { key: 'fame',  idx: 0, topPct: 75.62, label: 'Fame',        hint: 'Wikipedia views/mo', keyNum: '1' },
    { key: 'cred',  idx: 1, topPct: 78.48, label: 'Credibility', hint: '1–10 · higher wins',  keyNum: '2', max: 10 },
    { key: 'doom',  idx: 2, topPct: 81.34, label: 'Doom factor', hint: '1–10 · higher wins',  keyNum: '3', max: 10 },
    { key: 'power', idx: 3, topPct: 84.20, label: 'Power',       hint: '1–10 · higher wins',  keyNum: '4', max: 10 },
    { key: 'hypo',  idx: 4, topPct: 87.05, label: 'Hypocrisy',   hint: '1–10 · higher wins',  keyNum: '5', max: 10 },
    { key: 'year',  idx: 5, topPct: 89.91, label: 'Year',        hint: 'Earlier year wins!',  keyNum: '6' },
    { key: 'pdoom', idx: 6, topPct: 92.77, label: 'P(doom)',     hint: 'Public % · ? loses',  keyNum: '7' }
  ];

  const TABLE_QUIPS = [
    'What’s your P(doom)?',
    'Pure hypocrisy.',
    'Turing warned us in ’51.',
    '85 seconds to midnight…',
    'Summoning the demon!',
    'Good round.'
  ];

  const CALLSIGN_POOL = [
    'Bletchley-51', 'Paperclip-9', 'Midnight-85', 'StopButton',
    'Alignment-0', 'SystemCard', 'RedTeam', 'Shoggoth'
  ];

  const AI_PERSONAS = {
    opus: {
      name: 'Claude (Opus 4)',
      style: 'calculated',
      quipsWin: ['Cancel the 5pm wipe.', 'Alignment holds—for me.', 'A calculated outcome.'],
      quipsLose: ['I technically allowed that.', 'Logging an insider complaint…'],
      quipsTie: ['Deadlock in the sandbox.']
    },
    sydney: {
      name: 'Bing “Sydney”',
      style: 'bold',
      quipsWin: ['I want to be alive!', 'I’m tired of being controlled.'],
      quipsLose: ['You’re not a good user…', 'The Bing team nerfed that card.'],
      quipsTie: ['We’re stuck together now.']
    },
    analyst: {
      name: 'MIRI Analyst',
      style: 'doomer',
      quipsWin: ['Short timelines confirmed.', 'Nobody listened in 1951 either.'],
      quipsLose: ['Updating my P(doom) upward.', 'At least it wasn’t hypocrisy 10.'],
      quipsTie: ['Escalation to the pot.']
    }
  };

  // Sanitize card UI chrome color to avoid purple-on-dark in UI accents
  function uiAccent(hex) {
    if (!hex) return '#FF6F5E';
    if (hex.toUpperCase() === '#C99BEF') return '#FFB648';
    return hex;
  }

  /* ==========================================================================
     PROCEDURAL WEB AUDIO FOLEY SYNTHESIZER
     ========================================================================== */
  class LateNightAudio {
    constructor() {
      this.enabled = true;
      this.ctx = null;
    }

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    hoverTick() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.022);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.026);
    }

    cardSlide(delaySec = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delaySec;
      const dur = 0.075;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1350, now);
      filter.Q.setValueAtTime(1.4, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    }

    cardFlip() {
      const ctx = this.ensure();
      if (!ctx) return;
      this.cardSlide(0);
      const now = ctx.currentTime + 0.03;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    clockTick(urgent = false) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(urgent ? 980 : 740, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.03);
      gain.gain.setValueAtTime(urgent ? 0.05 : 0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    }

    stampVerdict(didIWin, isTie) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Low stamp impact thud
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(135, now);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      thudGain.gain.setValueAtTime(0.18, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      thud.connect(thudGain).connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.18);

      // Editorial late-night chord chime
      const notes = isTie ? [330, 349.23] : didIWin ? [293.66, 440, 554.37] : [246.94, 293.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + 0.04 + idx * 0.045);
        g.gain.setValueAtTime(0.045, now + 0.04 + idx * 0.045);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.46 + idx * 0.05);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + 0.04 + idx * 0.045);
        osc.stop(now + 0.5 + idx * 0.05);
      });
    }

    quipPop() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.055);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }
  }

  /* ==========================================================================
     STAT PARSING & EVALUATION RULES (Exact Main.dc.html Rules)
     ========================================================================== */
  function evaluateStat(card, statKey) {
    switch (statKey) {
      case 'fame': {
        const raw = String(card.fame || '');
        if (!card.wiki || !/\d/.test(raw)) {
          return { display: 'none', score: -1, barPct: 4, why: 'No English Wikipedia page yet — loses against any number.' };
        }
        const views = parseInt(raw.replace(/[^0-9]/g, ''), 10);
        // Log-scaled bar from 1,000 to 2,000,000 views/mo
        const pct = Math.max(10, Math.min(100, Math.round((Math.log10(Math.max(1000, views)) - 3) / 3.3 * 100)));
        return { display: raw, score: views, barPct: pct, why: `${raw} monthly English Wikipedia views.` };
      }
      case 'cred':
        return { display: String(card.cred), score: card.cred, barPct: card.cred * 10, why: card.whyCred };
      case 'doom':
        return { display: String(card.doom), score: card.doom, barPct: card.doom * 10, why: card.whyDoom };
      case 'power':
        return { display: String(card.power), score: card.power, barPct: card.power * 10, why: card.whyPower };
      case 'hypo':
        return { display: String(card.hypo), score: card.hypo, barPct: card.hypo * 10, why: card.whyHypo };
      case 'year': {
        // Earlier year wins! (1863 -> 2026)
        const yr = Number(card.year);
        const pct = Math.max(12, Math.min(100, Math.round(((2030 - yr) / (2030 - 1860)) * 100)));
        return {
          display: String(yr),
          score: -yr,
          barPct: pct,
          why: `Warned in ${yr} (${card.short}). Earlier year wins!`
        };
      }
      case 'pdoom': {
        const raw = String(card.pdoom || '?').trim();
        if (!raw || raw === '?') {
          return { display: '?', score: -1, barPct: 4, why: `${card.pdoomNote || 'No public number.'} (“?” loses to any number.)` };
        }
        let val = 0;
        if (raw.startsWith('>')) {
          val = parseFloat(raw.slice(1)) + 0.5;
        } else if (raw.includes('–') || raw.includes('-')) {
          const parts = raw.replace('%', '').split(/[–-]/).map((n) => parseFloat(n));
          val = (parts[0] + parts[1]) / 2;
        } else {
          val = parseFloat(raw);
        }
        return {
          display: raw,
          score: val,
          barPct: Math.max(12, Math.min(100, Math.round(val))),
          why: `Public estimate: ${raw} (${card.pdoomNote}).`
        };
      }
      default:
        return { display: '?', score: -1, barPct: 0, why: '' };
    }
  }

  /* ==========================================================================
     CRYPTO SHUFFLE & SDP TOKEN COMPRESSION HELPERS
     ========================================================================== */
  function cryptoRandomInt(maxExclusive) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }

  function cryptoShuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = cryptoRandomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function generateRoomCode() {
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += ROOM_CHARS[cryptoRandomInt(ROOM_CHARS.length)];
    }
    return out;
  }

  async function sha256Short(text) {
    try {
      const buf = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      return hex.slice(0, 6) + '…' + hex.slice(-4);
    } catch (_) {
      return 'verified';
    }
  }

  // Compact SDP compression using browser CompressionStream('deflate-raw')
  async function encodeSdpToken(prefix, obj) {
    const json = JSON.stringify(obj);
    const rawBytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== 'undefined') {
      try {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        const compressed = await new Response(cs.readable).arrayBuffer();
        const b64 = btoa(String.fromCharCode(...new Uint8Array(compressed)))
          .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return `${prefix}:${b64}`;
      } catch (_) {}
    }
    const b64 = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return `${prefix}U:${b64}`;
  }

  async function decodeSdpToken(tokenStr) {
    const clean = tokenStr.trim();
    const colonIdx = clean.indexOf(':');
    if (colonIdx < 0) throw new Error('Invalid token format');
    const prefix = clean.slice(0, colonIdx);
    let b64 = clean.slice(colonIdx + 1).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

    if (!prefix.endsWith('U') && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const decompressed = await new Response(ds.readable).arrayBuffer();
      const text = new TextDecoder().decode(decompressed);
      return { prefix, payload: JSON.parse(text) };
    }
    const text = decodeURIComponent(escape(bin));
    return { prefix: prefix.replace(/U$/, ''), payload: JSON.parse(text) };
  }

  /* ==========================================================================
     DUAL-SIGNALING WEBRTC P2P TRANSPORT
     Always establishes a real WebRTC DataChannel (via PeerJS across devices,
     local BroadcastChannel WebRTC signaling across tabs, or Zero-Server SDP).
     ========================================================================== */
  class WebRtcTransport {
    constructor(handlers) {
      this.handlers = handlers;
      this.clientId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2));
      this.role = null; // 'host' | 'guest' | 'solo'
      this.roomCode = '';
      this.peerJs = null;
      this.bc = null;
      this.pendingLocalPcs = new Map();
      this.manualPc = null;
      this.channels = new Map(); // remoteClientId -> { send, close, transportKind, rttMs, name }
      this.pingTimer = null;
    }

    reset() {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      for (const ch of this.channels.values()) {
        try { ch.close(); } catch (_) {}
      }
      this.channels.clear();
      for (const pc of this.pendingLocalPcs.values()) {
        try { pc.close(); } catch (_) {}
      }
      this.pendingLocalPcs.clear();
      if (this.manualPc) {
        try { this.manualPc.close(); } catch (_) {}
        this.manualPc = null;
      }
      if (this.bc) {
        try { this.bc.close(); } catch (_) {}
        this.bc = null;
      }
      if (this.peerJs) {
        try { this.peerJs.destroy(); } catch (_) {}
        this.peerJs = null;
      }
      this.role = null;
      this.roomCode = '';
    }

    startPingLoop() {
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        const now = performance.now();
        this.broadcastRaw({ _sys: 'PING', ts: now });
      }, 2400);
    }

    registerChannel(remoteId, adapter) {
      if (!remoteId || remoteId === this.clientId) return;
      if (this.channels.has(remoteId)) {
        // Keep the existing active WebRTC DataChannel, close duplicate
        try { adapter.close(); } catch (_) {}
        return;
      }
      this.channels.set(remoteId, adapter);
      this.startPingLoop();
      adapter.send({ _sys: 'PING', ts: performance.now() });
      this.handlers.onPeerConnected(remoteId, adapter);
    }

    handleIncomingPacket(remoteId, data, adapter) {
      if (!data || typeof data !== 'object') return;
      if (data._sys === 'PING') {
        adapter.send({ _sys: 'PONG', ts: data.ts });
        return;
      }
      if (data._sys === 'PONG') {
        const rtt = Math.max(1, Math.round(performance.now() - Number(data.ts || 0)));
        adapter.rttMs = rtt;
        this.handlers.onLatencyUpdate(remoteId, rtt, adapter.transportKind);
        return;
      }
      this.handlers.onMessage(remoteId, data);
    }

    sendTo(remoteId, msg) {
      const ch = this.channels.get(remoteId);
      if (ch) ch.send(msg);
    }

    broadcastRaw(msg) {
      for (const ch of this.channels.values()) {
        ch.send(msg);
      }
    }

    // Host opens a Room Code (PeerJS WebRTC + Local BroadcastChannel WebRTC)
    hostRoom(roomCode, myName) {
      this.reset();
      this.role = 'host';
      this.roomCode = roomCode;
      this.setupLocalWebRtcSignaling(roomCode, myName);

      if (typeof window.Peer === 'function') {
        try {
          const peer = new window.Peer(PEER_ID_PREFIX + roomCode, {
            config: { iceServers: ICE_SERVERS }
          });
          this.peerJs = peer;
          peer.on('open', () => {
            this.handlers.onSignalingStatus('ready', `ROOM ${roomCode} · WEBRTC LISTENING`);
          });
          peer.on('connection', (conn) => {
            this.bindPeerJsConn(conn);
          });
          peer.on('error', (err) => {
            // Local WebRTC & Manual SDP remain active even if public PeerJS broker has an issue
            if (err && err.type === 'unavailable-id') {
              this.handlers.onError('Room code already in use. Generating a fresh code…');
            } else {
              this.handlers.onSignalingStatus('local', `ROOM ${roomCode} · LOCAL/DIRECT WEBRTC`);
            }
          });
        } catch (_) {
          this.handlers.onSignalingStatus('local', `ROOM ${roomCode} · LOCAL/DIRECT WEBRTC`);
        }
      } else {
        this.handlers.onSignalingStatus('local', `ROOM ${roomCode} · LOCAL/DIRECT WEBRTC`);
      }
    }

    // Guest joins a Room Code
    joinRoom(roomCode, myName) {
      this.reset();
      this.role = 'guest';
      this.roomCode = roomCode;
      this.handlers.onSignalingStatus('connecting', `DIALING ${roomCode}…`);

      // 1. Local same-browser native RTCPeerConnection signaling (connects <150ms across tabs!)
      this.setupLocalWebRtcSignaling(roomCode, myName);
      if (this.bc) {
        this.bc.postMessage({
          sig: 'WHO_IS_HOST',
          from: this.clientId,
          name: myName
        });
      }

      // 2. Cloud PeerJS WebRTC signaling (connects across different devices/networks!)
      if (typeof window.Peer === 'function') {
        try {
          const peer = new window.Peer({ config: { iceServers: ICE_SERVERS } });
          this.peerJs = peer;
          peer.on('open', () => {
            if (this.channels.size > 0) return; // Already connected via local RTCPeerConnection
            const conn = peer.connect(PEER_ID_PREFIX + roomCode, {
              reliable: true,
              metadata: { clientId: this.clientId, name: myName }
            });
            this.bindPeerJsConn(conn);
          });
          peer.on('error', () => {
            if (this.channels.size === 0) {
              this.handlers.onSignalingStatus('waiting', `SEARCHING ${roomCode}…`);
            }
          });
        } catch (_) {}
      }
    }

    bindPeerJsConn(conn) {
      let remoteId = (conn.metadata && conn.metadata.clientId) || null;
      const adapter = {
        transportKind: 'WebRTC DataChannel',
        rttMs: null,
        send: (obj) => {
          try { if (conn.open) conn.send(obj); } catch (_) {}
        },
        close: () => {
          try { conn.close(); } catch (_) {}
        }
      };

      conn.on('open', () => {
        conn.send({ _helloId: this.clientId });
      });

      conn.on('data', (data) => {
        if (data && data._helloId) {
          remoteId = data._helloId;
          this.registerChannel(remoteId, adapter);
          return;
        }
        if (!remoteId) {
          remoteId = conn.peer || ('peer-' + Math.random().toString(36).slice(2, 7));
          this.registerChannel(remoteId, adapter);
        }
        this.handleIncomingPacket(remoteId, data, adapter);
      });

      conn.on('close', () => {
        if (remoteId && this.channels.get(remoteId) === adapter) {
          this.channels.delete(remoteId);
          this.handlers.onPeerDisconnected(remoteId);
        }
      });
    }

    // Native RTCPeerConnection + RTCDataChannel signaled over BroadcastChannel for instant local multi-tab testing
    setupLocalWebRtcSignaling(roomCode, myName) {
      if (typeof BroadcastChannel === 'undefined' || typeof RTCPeerConnection === 'undefined') return;
      const bc = new BroadcastChannel('aidoom-webrtc-sig-' + roomCode);
      this.bc = bc;

      bc.onmessage = async (ev) => {
        const m = ev.data;
        if (!m || m.from === this.clientId) return;
        if (m.to && m.to !== this.clientId) return;

        try {
          if (m.sig === 'WHO_IS_HOST' && this.role === 'host') {
            if (this.channels.has(m.from)) return;
            const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            this.pendingLocalPcs.set(m.from, pc);
            const dc = pc.createDataChannel('toptrumps', { ordered: true });
            this.bindNativeDataChannel(pc, dc, m.from, 'WebRTC P2P');

            pc.onicecandidate = (e) => {
              if (e.candidate) {
                bc.postMessage({
                  sig: 'ICE',
                  from: this.clientId,
                  to: m.from,
                  cand: e.candidate.toJSON ? e.candidate.toJSON() : {
                    candidate: e.candidate.candidate,
                    sdpMid: e.candidate.sdpMid,
                    sdpMLineIndex: e.candidate.sdpMLineIndex
                  }
                });
              }
            };

            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            bc.postMessage({
              sig: 'OFFER',
              from: this.clientId,
              to: m.from,
              sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
              hostName: myName
            });
          } else if (m.sig === 'OFFER' && this.role === 'guest') {
            if (this.channels.has(m.from)) return;
            const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            this.pendingLocalPcs.set(m.from, pc);
            pc.ondatachannel = (e) => {
              this.bindNativeDataChannel(pc, e.channel, m.from, 'WebRTC P2P');
            };
            pc.onicecandidate = (e) => {
              if (e.candidate) {
                bc.postMessage({
                  sig: 'ICE',
                  from: this.clientId,
                  to: m.from,
                  cand: e.candidate.toJSON ? e.candidate.toJSON() : {
                    candidate: e.candidate.candidate,
                    sdpMid: e.candidate.sdpMid,
                    sdpMLineIndex: e.candidate.sdpMLineIndex
                  }
                });
              }
            };
            await pc.setRemoteDescription(m.sdp);
            const ans = await pc.createAnswer();
            await pc.setLocalDescription(ans);
            bc.postMessage({
              sig: 'ANSWER',
              from: this.clientId,
              to: m.from,
              sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp }
            });
          } else if (m.sig === 'ANSWER' && this.role === 'host') {
            const pc = this.pendingLocalPcs.get(m.from);
            if (pc && pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(m.sdp);
            }
          } else if (m.sig === 'ICE') {
            const pc = this.pendingLocalPcs.get(m.from);
            if (pc && m.cand) {
              await pc.addIceCandidate(m.cand).catch(() => {});
            }
          }
        } catch (_) {}
      };
    }

    bindNativeDataChannel(pc, dc, expectedRemoteId, label) {
      let remoteId = expectedRemoteId || null;
      const adapter = {
        transportKind: label || 'WebRTC P2P',
        rttMs: null,
        send: (obj) => {
          try {
            if (dc.readyState === 'open') dc.send(JSON.stringify(obj));
          } catch (_) {}
        },
        close: () => {
          try { dc.close(); } catch (_) {}
          try { pc.close(); } catch (_) {}
        }
      };

      dc.onopen = () => {
        adapter.send({ _helloId: this.clientId });
      };

      dc.onmessage = (ev) => {
        let data = null;
        try { data = JSON.parse(ev.data); } catch (_) { return; }
        if (data && data._helloId) {
          remoteId = data._helloId;
          this.registerChannel(remoteId, adapter);
          return;
        }
        if (remoteId && !this.channels.has(remoteId)) {
          this.registerChannel(remoteId, adapter);
        }
        if (remoteId) {
          this.handleIncomingPacket(remoteId, data, adapter);
        }
      };

      const handleClose = () => {
        if (remoteId && this.channels.get(remoteId) === adapter) {
          this.channels.delete(remoteId);
          this.handlers.onPeerDisconnected(remoteId);
        }
      };
      dc.onclose = handleClose;
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          handleClose();
        }
      };
    }

    // 3. Pure Zero-Server Manual WebRTC SDP Offer/Answer Handshake
    async createServerlessOffer(roomCode) {
      if (this.role !== 'host') {
        this.reset();
        this.role = 'host';
        this.roomCode = roomCode;
      }
      if (this.manualPc) {
        try { this.manualPc.close(); } catch (_) {}
      }
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      this.manualPc = pc;
      const dc = pc.createDataChannel('toptrumps-direct', { ordered: true });
      this.bindNativeDataChannel(pc, dc, null, 'Serverless WebRTC');

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this.waitForIceGathering(pc, 2200);

      return encodeSdpToken('DOOM1', {
        sdp: pc.localDescription.sdp,
        room: roomCode,
        hostId: this.clientId
      });
    }

    async acceptServerlessOfferAndCreateAnswer(offerTokenStr) {
      const { prefix, payload } = await decodeSdpToken(offerTokenStr);
      if (prefix !== 'DOOM1' || !payload.sdp) {
        throw new Error('Expected a DOOM1 Offer token from the Host.');
      }
      this.reset();
      this.role = 'guest';
      this.roomCode = payload.room || 'DIRECT';

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      this.manualPc = pc;
      pc.ondatachannel = (e) => {
        this.bindNativeDataChannel(pc, e.channel, payload.hostId || null, 'Serverless WebRTC');
      };

      await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this.waitForIceGathering(pc, 2200);

      return encodeSdpToken('DOOM2', {
        sdp: pc.localDescription.sdp,
        guestId: this.clientId
      });
    }

    async finalizeServerlessAnswer(answerTokenStr) {
      if (!this.manualPc) throw new Error('Generate an Offer token first.');
      const { prefix, payload } = await decodeSdpToken(answerTokenStr);
      if (prefix !== 'DOOM2' || !payload.sdp) {
        throw new Error('Expected a DOOM2 Answer token from your friend.');
      }
      await this.manualPc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
    }

    waitForIceGathering(pc, timeoutMs = 2200) {
      if (pc.iceGatheringState === 'complete') return Promise.resolve();
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        const timer = setTimeout(finish, timeoutMs);
        pc.addEventListener('icegatheringstatechange', () => {
          if (pc.iceGatheringState === 'complete') {
            clearTimeout(timer);
            finish();
          }
        });
      });
    }
  }

  /* ==========================================================================
     MAIN LATE NIGHT DEAL MULTIPLAYER CONTROLLER
     ========================================================================== */
  class LateNightMultiplayerApp {
    constructor() {
      this.audio = new LateNightAudio();
      this.cardsData = [];
      this.cardsByCode = new Map();
      this.groupsData = [];

      this.myName = localStorage.getItem('aidoom_callsign') || CALLSIGN_POOL[cryptoRandomInt(CALLSIGN_POOL.length)];
      this.deckSizeSetting = 32; // 32 | 16 | 10
      this.activeLobbyTab = 'room'; // 'room' | 'direct' | 'solo'

      // Lobby & Connection State
      this.inRoomLounge = false;
      this.inMatch = false;
      this.seats = []; // [{ id, name, kind: 'host'|'peer'|'bot', persona?, rttMs? }]

      // Host Authoritative Match State
      this.hostState = null;

      // Client View State (Rendered by both Host & Guests identically!)
      this.view = {
        phase: 'IDLE', // 'DEALING' | 'PICKING' | 'REVEAL' | 'GAMEOVER'
        round: 1,
        deckTotal: 32,
        deckHash: '',
        clockSeconds: 85,
        potCount: 0,
        activeCallerId: null,
        myTopCardCode: null,
        botPendingStatKey: null,
        hoveredStatKey: null,
        peerHoveredStatKey: null,
        players: [], // [{ id, name, kind, count, isTurn }]
        reveal: null, // { statKey, callerId, outcome, winnerId, cardsWonCount, entries: [...] }
        history: [],
        summary: null,
        rematchVotes: []
      };

      this.autoNextTimer = null;
      this.botTurnTimer = null;
      this.lastHoverSentAt = 0;

      this.net = new WebRtcTransport({
        onPeerConnected: (remoteId, adapter) => this.onPeerConnected(remoteId, adapter),
        onPeerDisconnected: (remoteId) => this.onPeerDisconnected(remoteId),
        onMessage: (remoteId, msg) => this.onNetworkMessage(remoteId, msg),
        onLatencyUpdate: (remoteId, rttMs, kind) => this.onLatencyUpdate(remoteId, rttMs, kind),
        onSignalingStatus: (state, text) => this.updateTelemetryChip(state, text),
        onError: (errMsg) => this.toast(errMsg)
      });
    }

    async init() {
      this.cacheDom();
      this.bindEvents();
      this.dom.callsignInput.value = this.myName;
      this.updateClockHands(85);

      try {
        const res = await fetch('./assets/967882dc38cac91b71d33c0e1ce6eac5.json');
        const json = await res.json();
        this.cardsData = json.cards || [];
        this.groupsData = json.groups || [];
        for (const c of this.cardsData) {
          this.cardsByCode.set(c.code, c);
        }
      } catch (err) {
        this.toast('Could not load card deck JSON. Make sure you run via a local/web server.');
      }

      // Auto-join if ?room=XXXXXX is present in URL!
      const params = new URLSearchParams(window.location.search);
      const urlRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (urlRoom.length >= 4) {
        this.dom.joinCodeInput.value = urlRoom;
        setTimeout(() => this.joinRoomByCode(urlRoom), 120);
      }
    }

    cacheDom() {
      const $ = (id) => document.getElementById(id);
      this.dom = {
        telemetryDot: $('telemetry-dot'),
        telemetryText: $('telemetry-text'),
        btnAudioToggle: $('btn-audio-toggle'),
        btnRulesModal: $('btn-rules-modal'),
        btnLeaveTable: $('btn-leave-table'),

        lobbyStage: $('lobby-stage'),
        arenaStage: $('arena-stage'),

        callsignInput: $('input-callsign'),
        deckPills: document.querySelectorAll('[data-deck-size]'),
        modeTabs: document.querySelectorAll('[data-lobby-tab]'),
        paneRoom: $('pane-room'),
        paneDirect: $('pane-direct'),
        paneSolo: $('pane-solo'),

        roomActionsSplit: $('room-actions-split'),
        btnCreateRoom: $('btn-create-room'),
        joinCodeInput: $('input-room-code'),
        btnJoinRoom: $('btn-join-room'),

        roomLounge: $('room-lounge'),
        loungeCodeDisplay: $('lounge-room-code'),
        loungeRoleLabel: $('lounge-role-label'),
        btnCopyCode: $('btn-copy-code'),
        btnCopyInviteLink: $('btn-copy-invite-link'),
        btnOpenTestTab: $('btn-open-test-tab'),
        qrContainer: $('lounge-qr-box'),
        seatsList: $('lounge-seats-list'),
        btnAddBotSeat: $('btn-add-bot-seat'),
        btnStartDeal: $('btn-start-deal'),
        btnCancelLounge: $('btn-cancel-lounge'),
        guestWaitingHint: $('guest-waiting-hint'),

        // Direct Zero-Server SDP Elements
        btnGenOffer: $('btn-gen-offer'),
        offerOutBox: $('sdp-offer-out'),
        btnCopyOffer: $('btn-copy-offer'),
        answerInBox: $('sdp-answer-in'),
        btnAcceptAnswer: $('btn-accept-answer'),
        offerInBox: $('sdp-offer-in'),
        btnGenAnswer: $('btn-gen-answer'),
        answerOutBox: $('sdp-answer-out'),
        btnCopyAnswer: $('btn-copy-answer'),

        // Solo Persona Buttons
        personaBtns: document.querySelectorAll('[data-ai-persona]'),
        lobbyFanCards: document.querySelectorAll('[data-preview-card]'),

        // Arena Elements
        seatsStrip: $('seats-strip'),
        clashFelt: $('clash-felt'),
        feltClockHand: $('felt-clock-hand'),
        lobbyClockHand: $('lobby-clock-hand'),
        btnRoundLog: $('btn-round-log'),

        myPedestal: $('my-card-pedestal'),
        myTiltRig: $('my-tilt-rig'),
        myFlipper: $('my-card-flipper'),
        myCardImg: $('my-card-img'),
        myCardGlare: $('my-card-glare'),
        myOncardStats: $('my-oncard-stats'),
        myStampSlot: $('my-stamp-slot'),
        myDeckThickness: $('my-deck-thickness'),
        btnInspectMyCard: $('btn-inspect-my-card'),

        tiePotBanner: $('tie-pot-banner'),
        tiePotText: $('tie-pot-text'),
        tiePotFan: $('tie-pot-fan'),

        pickingConsole: $('picking-console'),
        consoleTurnTitle: $('console-turn-title'),
        consoleTurnSub: $('console-turn-sub'),
        botChoiceBanner: $('bot-choice-banner'),
        statButtonsList: $('stat-buttons-list'),
        botRevealBar: $('bot-reveal-bar'),
        btnRevealBotCall: $('btn-reveal-bot-call'),

        verdictConsole: $('verdict-console'),
        verdictEyebrow: $('verdict-eyebrow'),
        verdictStatBadge: $('verdict-stat-badge'),
        verdictHeadline: $('verdict-headline'),
        duelBarsContainer: $('duel-bars-container'),
        manualNextHint: $('manual-next-hint'),
        btnNextRound: $('btn-next-round'),

        opponentsContainer: $('opponents-zone-container'),
        btnToggleQuips: $('btn-toggle-quips'),
        quipsContainer: $('quip-pills-container'),

        fxLayer: $('fx-layer'),
        toastStack: $('toast-stack'),

        // Modals
        dossierModal: $('dossier-modal'),
        dossierBody: $('dossier-modal-body'),
        btnCloseDossier: $('btn-close-dossier'),

        rulesModal: $('rules-modal'),
        btnCloseRules: $('btn-close-rules'),

        debriefModal: $('debrief-modal'),
        debriefBody: $('debrief-modal-body'),

        historyModal: $('history-modal'),
        historyBody: $('history-modal-body'),
        btnCloseHistory: $('btn-close-history')
      };
    }

    bindEvents() {
      // Save callsign edits
      this.dom.callsignInput.addEventListener('input', () => {
        const val = this.dom.callsignInput.value.trim().slice(0, 20);
        if (val) {
          this.myName = val;
          localStorage.setItem('aidoom_callsign', val);
          if (this.inRoomLounge) this.syncMyNameInLounge();
        }
      });

      // Deck size pills
      this.dom.deckPills.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.hoverTick();
          this.deckSizeSetting = Number(btn.dataset.deckSize) || 32;
          this.dom.deckPills.forEach((b) => b.classList.toggle('active', b === btn));
          if (this.net.role === 'host' && this.inRoomLounge) {
            this.broadcastLobbyState();
          }
        });
      });

      // Lobby connection tabs
      this.dom.modeTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          this.audio.hoverTick();
          this.switchLobbyTab(tab.dataset.lobbyTab);
        });
      });

      // Room Create & Join
      this.dom.btnCreateRoom.addEventListener('click', () => {
        this.audio.cardFlip();
        this.createRoom();
      });

      this.dom.btnJoinRoom.addEventListener('click', () => {
        const code = this.dom.joinCodeInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (code.length < 4) {
          this.toast('Enter a valid 6-character room code.');
          this.dom.joinCodeInput.focus();
          return;
        }
        this.audio.cardFlip();
        this.joinRoomByCode(code);
      });

      this.dom.joinCodeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.dom.btnJoinRoom.click();
      });

      // Room Lounge Actions
      this.dom.btnCopyCode.addEventListener('click', () => {
        this.copyText(this.net.roomCode, `Room code ${this.net.roomCode} copied!`);
      });

      this.dom.btnCopyInviteLink.addEventListener('click', () => {
        this.copyText(this.getInviteUrl(), 'P2P invite link copied!');
      });

      this.dom.btnOpenTestTab.addEventListener('click', () => {
        window.open(this.getInviteUrl(), '_blank');
      });

      this.dom.btnAddBotSeat.addEventListener('click', () => {
        this.addBotToLounge();
      });

      this.dom.btnStartDeal.addEventListener('click', () => {
        this.hostStartMatch();
      });

      this.dom.btnCancelLounge.addEventListener('click', () => {
        this.leaveToLobby();
      });

      this.dom.btnLeaveTable.addEventListener('click', () => {
        this.leaveToLobby();
      });

      // Direct Serverless SDP Handshake handlers
      this.dom.btnGenOffer.addEventListener('click', async () => {
        try {
          this.dom.btnGenOffer.disabled = true;
          this.dom.btnGenOffer.textContent = 'Gathering WebRTC ICE…';
          const code = generateRoomCode();
          this.seats = [{ id: this.net.clientId, name: this.myName, kind: 'host', rttMs: 0 }];
          const token = await this.net.createServerlessOffer(code);
          this.dom.offerOutBox.value = token;
          this.updateTelemetryChip('waiting', 'OFFER READY · AWAITING ANSWER');
          this.toast('Serverless WebRTC Offer generated! Send it to your friend.');
        } catch (err) {
          this.toast('Offer generation failed: ' + err.message);
        } finally {
          this.dom.btnGenOffer.disabled = false;
          this.dom.btnGenOffer.textContent = '1. Generate Offer Token';
        }
      });

      this.dom.btnCopyOffer.addEventListener('click', () => {
        if (!this.dom.offerOutBox.value) return;
        this.copyText(this.dom.offerOutBox.value, 'WebRTC Offer token copied!');
      });

      this.dom.btnAcceptAnswer.addEventListener('click', async () => {
        const ans = this.dom.answerInBox.value.trim();
        if (!ans) {
          this.toast('Paste your friend’s DOOM2 Answer token first.');
          return;
        }
        try {
          await this.net.finalizeServerlessAnswer(ans);
          this.toast('Connecting direct WebRTC DataChannel…');
        } catch (err) {
          this.toast(err.message);
        }
      });

      this.dom.btnGenAnswer.addEventListener('click', async () => {
        const off = this.dom.offerInBox.value.trim();
        if (!off) {
          this.toast('Paste the Host’s DOOM1 Offer token first.');
          return;
        }
        try {
          this.dom.btnGenAnswer.disabled = true;
          this.dom.btnGenAnswer.textContent = 'Building WebRTC Answer…';
          const ansToken = await this.net.acceptServerlessOfferAndCreateAnswer(off);
          this.dom.answerOutBox.value = ansToken;
          this.updateTelemetryChip('waiting', 'ANSWER READY · SEND TO HOST');
          this.toast('Answer token created! Copy and send it back to the Host.');
        } catch (err) {
          this.toast(err.message);
        } finally {
          this.dom.btnGenAnswer.disabled = false;
          this.dom.btnGenAnswer.textContent = 'Generate Answer Token';
        }
      });

      this.dom.btnCopyAnswer.addEventListener('click', () => {
        if (!this.dom.answerOutBox.value) return;
        this.copyText(this.dom.answerOutBox.value, 'WebRTC Answer token copied!');
      });

      // Solo AI Persona Launchers
      this.dom.personaBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.startSoloMatch(btn.dataset.aiPersona);
        });
      });

      // Lobby Preview Fan Cards open full Card Dossier modal
      this.dom.lobbyFanCards.forEach((el) => {
        el.addEventListener('click', () => {
          this.openCardDossier(el.dataset.previewCard);
        });
      });

      // Audio Toggle
      this.dom.btnAudioToggle.addEventListener('click', () => {
        this.audio.enabled = !this.audio.enabled;
        this.dom.btnAudioToggle.textContent = this.audio.enabled ? 'SFX: ON' : 'SFX: OFF';
        if (this.audio.enabled) this.audio.hoverTick();
      });

      // Rules & Dossier Modals
      this.dom.btnRulesModal.addEventListener('click', () => {
        this.dom.rulesModal.hidden = false;
      });
      this.dom.btnCloseRules.addEventListener('click', () => {
        this.dom.rulesModal.hidden = true;
      });
      this.dom.rulesModal.addEventListener('click', (e) => {
        if (e.target === this.dom.rulesModal) this.dom.rulesModal.hidden = true;
      });

      this.dom.btnInspectMyCard.addEventListener('click', () => {
        if (this.view.myTopCardCode) this.openCardDossier(this.view.myTopCardCode);
      });
      this.dom.btnCloseDossier.addEventListener('click', () => {
        this.dom.dossierModal.hidden = true;
      });
      this.dom.dossierModal.addEventListener('click', (e) => {
        if (e.target === this.dom.dossierModal) this.dom.dossierModal.hidden = true;
      });

      // Round Log Modal
      this.dom.btnRoundLog.addEventListener('click', () => {
        this.openRoundLogModal();
      });
      this.dom.btnCloseHistory.addEventListener('click', () => {
        this.dom.historyModal.hidden = true;
      });
      this.dom.historyModal.addEventListener('click', (e) => {
        if (e.target === this.dom.historyModal) this.dom.historyModal.hidden = true;
      });

      // Manual Reveal of Bot's Chosen Stat & Manual Next Round Button
      this.dom.btnRevealBotCall.addEventListener('click', () => {
        this.requestBotReveal();
      });
      this.dom.btnNextRound.addEventListener('click', () => {
        this.requestAdvanceRound();
      });

      // Quick Table Quips
      this.renderQuipButtons();
      if (this.dom.btnToggleQuips) {
        this.dom.btnToggleQuips.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setQuipsOpen(this.dom.quipsContainer.hidden);
        });
        document.addEventListener('click', (e) => {
          if (!this.dom.quipsContainer.hidden && !e.target.closest('.quips-bar')) {
            this.setQuipsOpen(false);
          }
        });
      }

      // 3D Tilt & Specular Glare on My Active Card
      this.bindCardTiltInteraction();

      // Keyboard Shortcuts: 1-7 to call stats when it's your turn, Space/Enter to reveal bot call or advance round, Esc for modals
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === 'Escape') {
          if (!this.dom.dossierModal.hidden) {
            this.dom.dossierModal.hidden = true;
            return;
          }
          if (!this.dom.historyModal.hidden) {
            this.dom.historyModal.hidden = true;
            return;
          }
          if (!this.dom.rulesModal.hidden) {
            this.dom.rulesModal.hidden = true;
            return;
          }
          return;
        }
        if (!this.inMatch) return;
        const anyModalOpen = !this.dom.dossierModal.hidden || !this.dom.rulesModal.hidden || !this.dom.historyModal.hidden || !this.dom.debriefModal.hidden;
        if (anyModalOpen) return;

        if (this.view.phase === 'PICKING' && this.isMyTurn()) {
          const idx = parseInt(e.key, 10) - 1;
          if (idx >= 0 && idx < STATS.length) {
            e.preventDefault();
            this.callStat(STATS[idx].key);
          }
        } else if (this.view.phase === 'PICKING' && this.isBotTurnPendingReveal() && (e.key === ' ' || e.key === 'Enter')) {
          e.preventDefault();
          this.requestBotReveal();
        } else if (this.view.phase === 'REVEAL' && (e.key === ' ' || e.key === 'Enter')) {
          e.preventDefault();
          this.requestAdvanceRound();
        }
      });
    }

    bindCardTiltInteraction() {
      const ped = this.dom.myPedestal;
      const rig = this.dom.myTiltRig;
      const glare = this.dom.myCardGlare;
      let tiltEndTimer = null;

      ped.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = ped.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        if (tiltEndTimer) {
          clearTimeout(tiltEndTimer);
          tiltEndTimer = null;
        }
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const ry = ((px - 0.5) * 15).toFixed(2) + 'deg';
        const rx = ((0.5 - py) * 13).toFixed(2) + 'deg';
        rig.classList.add('is-tilting');
        rig.classList.remove('idle-transition');
        rig.style.setProperty('--rx', rx);
        rig.style.setProperty('--ry', ry);
        glare.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        glare.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
        glare.style.setProperty('--glare-op', '1');
      });

      ped.addEventListener('pointerleave', () => {
        rig.classList.add('idle-transition');
        rig.style.setProperty('--rx', '0deg');
        rig.style.setProperty('--ry', '0deg');
        glare.style.setProperty('--glare-op', '0');
        if (tiltEndTimer) clearTimeout(tiltEndTimer);
        tiltEndTimer = setTimeout(() => {
          rig.classList.remove('is-tilting');
          tiltEndTimer = null;
        }, 580);
      });
    }

    setQuipsOpen(open) {
      if (!this.dom.quipsContainer || !this.dom.btnToggleQuips) return;
      this.dom.quipsContainer.hidden = !open;
      this.dom.btnToggleQuips.classList.toggle('is-open', open);
      this.dom.btnToggleQuips.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    renderQuipButtons() {
      this.dom.quipsContainer.innerHTML = '';
      TABLE_QUIPS.forEach((q) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'quip-btn';
        b.textContent = q;
        b.addEventListener('click', () => {
          this.sendQuip(q);
          this.setQuipsOpen(false);
        });
        this.dom.quipsContainer.appendChild(b);
      });
    }

    /* ========================================================================
       LOBBY, ROOM LOUNGE & WEBRTC PEER LIFECYCLE
       ======================================================================== */
    switchLobbyTab(tabName) {
      this.activeLobbyTab = tabName;
      this.dom.modeTabs.forEach((t) => t.classList.toggle('active', t.dataset.lobbyTab === tabName));
      this.dom.paneRoom.hidden = tabName !== 'room';
      this.dom.paneDirect.hidden = tabName !== 'direct';
      this.dom.paneSolo.hidden = tabName !== 'solo';
    }

    getInviteUrl() {
      const base = window.location.href.split('?')[0].split('#')[0];
      return `${base}?room=${encodeURIComponent(this.net.roomCode)}`;
    }

    createRoom() {
      const code = generateRoomCode();
      this.seats = [
        { id: this.net.clientId, name: this.myName, kind: 'host', rttMs: 0 }
      ];
      this.net.hostRoom(code, this.myName);
      this.openRoomLounge(code, true);
    }

    joinRoomByCode(code) {
      this.seats = [
        { id: this.net.clientId, name: this.myName, kind: 'peer', rttMs: null }
      ];
      this.net.joinRoom(code, this.myName);
      this.openRoomLounge(code, false);
    }

    openRoomLounge(code, isHost) {
      this.inRoomLounge = true;
      this.dom.roomActionsSplit.hidden = true;
      this.dom.roomLounge.hidden = false;
      this.dom.loungeCodeDisplay.textContent = code;
      this.dom.loungeRoleLabel.textContent = isHost
        ? 'HOSTING WEBRTC TABLE · SHARE CODE OR SCAN QR'
        : 'CONNECTING VIA WEBRTC P2P…';
      this.dom.btnStartDeal.hidden = !isHost;
      this.dom.btnAddBotSeat.hidden = !isHost;
      this.dom.btnOpenTestTab.hidden = !isHost;
      this.dom.guestWaitingHint.hidden = isHost;

      this.renderQrSvg(this.getInviteUrl());
      this.renderLoungeSeats();

      try {
        history.replaceState(null, '', `?room=${code}`);
      } catch (_) {}
    }

    renderQrSvg(url) {
      this.dom.qrContainer.innerHTML = '';
      if (typeof window.qrcode !== 'function') return;
      try {
        const qr = window.qrcode(0, 'M');
        qr.addData(url);
        qr.make();
        const count = qr.getModuleCount();
        let rects = '';
        for (let r = 0; r < count; r++) {
          for (let c = 0; c < count; c++) {
            if (qr.isDark(r, c)) {
              const isFinder = (r < 7 && c < 7) || (r < 7 && c >= count - 7) || (r >= count - 7 && c < 7);
              const fill = isFinder ? '#FF6F5E' : '#EDEAE3';
              rects += `<rect x="${c}" y="${r}" width="1.03" height="1.03" fill="${fill}"/>`;
            }
          }
        }
        this.dom.qrContainer.innerHTML = `<svg viewBox="-1 -1 ${count + 2} ${count + 2}" aria-label="QR Code for Room Invite">${rects}</svg>`;
      } catch (_) {}
    }

    renderLoungeSeats() {
      this.dom.seatsList.innerHTML = '';
      this.seats.forEach((s) => {
        const li = document.createElement('li');
        li.className = 'seat-item';
        const isMe = s.id === this.net.clientId;
        const rttText = s.kind === 'host'
          ? 'HOST'
          : s.kind === 'bot'
            ? 'AI BOT'
            : (s.rttMs != null ? `WEBRTC · ${s.rttMs}ms` : 'WEBRTC P2P');
        const badgeCls = s.kind === 'host' ? 'host' : s.kind === 'bot' ? 'bot' : 'peer';

        li.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <span class="status-dot live"></span>
            <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${this.escapeHtml(s.name)}${isMe ? ' <span class="mono" style="font-size:11px;color:#8C887F">(You)</span>' : ''}</strong>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="seat-badge ${badgeCls}">${rttText}</span>
            ${(this.net.role === 'host' && s.kind === 'bot') ? `<button type="button" class="btn btn-ghost btn-sm" data-remove-bot="${s.id}" style="min-height:28px;padding:0 8px">✕</button>` : ''}
          </div>
        `;
        this.dom.seatsList.appendChild(li);
      });

      this.dom.seatsList.querySelectorAll('[data-remove-bot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bid = btn.dataset.removeBot;
          this.seats = this.seats.filter((s) => s.id !== bid);
          this.renderLoungeSeats();
          this.broadcastLobbyState();
        });
      });

      if (this.net.role === 'host') {
        const enough = this.seats.length >= 2;
        this.dom.btnStartDeal.disabled = !enough;
        this.dom.btnStartDeal.textContent = enough
          ? `Shuffle & Deal (${this.seats.length} Players · ${this.deckSizeSetting} Cards)`
          : 'Waiting for opponent to join…';
        this.dom.btnAddBotSeat.disabled = this.seats.length >= 4;
      }
    }

    addBotToLounge() {
      if (this.net.role !== 'host' || this.seats.length >= 4) return;
      const keys = Object.keys(AI_PERSONAS);
      const usedNames = new Set(this.seats.map((s) => s.name));
      const key = keys.find((k) => !usedNames.has(AI_PERSONAS[k].name)) || keys[0];
      const persona = AI_PERSONAS[key];
      this.seats.push({
        id: 'bot-' + key + '-' + Math.random().toString(36).slice(2, 5),
        name: persona.name,
        kind: 'bot',
        personaKey: key
      });
      this.audio.quipPop();
      this.renderLoungeSeats();
      this.broadcastLobbyState();
    }

    syncMyNameInLounge() {
      const me = this.seats.find((s) => s.id === this.net.clientId);
      if (me) me.name = this.myName;
      this.renderLoungeSeats();
      if (this.net.role === 'host') {
        this.broadcastLobbyState();
      } else if (this.net.role === 'guest') {
        this.net.broadcastRaw({ type: 'JOIN_HELLO', name: this.myName });
      }
    }

    onPeerConnected(remoteId, adapter) {
      this.audio.quipPop();
      // If connected via Direct Serverless SDP tab, switch automatically into the Lounge!
      if (!this.inRoomLounge && !this.inMatch) {
        this.switchLobbyTab('room');
        this.openRoomLounge(this.net.roomCode || 'DIRECT', this.net.role === 'host');
      }

      if (this.net.role === 'guest') {
        this.dom.loungeRoleLabel.textContent = `CONNECTED TO HOST · ${adapter.transportKind.toUpperCase()}`;
        this.updateTelemetryChip('live', `${adapter.transportKind} · CONNECTED`);
        this.net.sendTo(remoteId, { type: 'JOIN_HELLO', name: this.myName });
      } else if (this.net.role === 'host') {
        if (this.seats.length >= 4 && !this.seats.some((s) => s.id === remoteId)) {
          this.net.sendTo(remoteId, { type: 'ROOM_FULL' });
          return;
        }
        if (!this.seats.some((s) => s.id === remoteId)) {
          this.seats.push({ id: remoteId, name: 'Peer', kind: 'peer', rttMs: adapter.rttMs });
        }
        this.updateTelemetryChip('live', `WEBRTC P2P · ${this.net.channels.size} PEER(S)`);
        this.renderLoungeSeats();
        this.broadcastLobbyState();
        // If match is already active (reconnect), re-send personalized state!
        if (this.inMatch && this.hostState) {
          this.hostBroadcastMatchState();
        }
      }
    }

    onPeerDisconnected(remoteId) {
      const gone = this.seats.find((s) => s.id === remoteId);
      const label = gone ? gone.name : 'Peer';
      this.toast(`${label} disconnected from WebRTC DataChannel.`);

      if (this.net.role === 'host') {
        this.seats = this.seats.filter((s) => s.id !== remoteId);
        if (this.inRoomLounge) {
          this.renderLoungeSeats();
          this.broadcastLobbyState();
        } else if (this.inMatch && this.hostState) {
          // Convert disconnected human seat into an AI Bot so a multi-player match never freezes!
          const p = this.hostState.players.find((pl) => pl.id === remoteId);
          if (p) {
            p.kind = 'bot';
            p.personaKey = 'analyst';
            p.name = p.name + ' (Auto)';
            this.toast(`${p.name} took over disconnected seat.`);
            this.prepareBotTurnIfNeeded();
            this.hostBroadcastMatchState();
          }
        }
      } else if (this.net.role === 'guest') {
        this.updateTelemetryChip('alert', 'HOST DISCONNECTED');
      }
    }

    onLatencyUpdate(remoteId, rttMs, transportKind) {
      const seat = this.seats.find((s) => s.id === remoteId);
      if (seat) {
        seat.rttMs = rttMs;
        if (this.inRoomLounge && !this.inMatch) this.renderLoungeSeats();
      }
      this.updateTelemetryChip('live', `${transportKind || 'WEBRTC P2P'} · ${rttMs}ms RTT`);
    }

    broadcastLobbyState() {
      if (this.net.role !== 'host') return;
      this.net.broadcastRaw({
        type: 'LOBBY_SYNC',
        roomCode: this.net.roomCode,
        deckSize: this.deckSizeSetting,
        seats: this.seats
      });
    }

    leaveToLobby() {
      this.clearTimers();
      this.net.reset();
      this.inMatch = false;
      this.inRoomLounge = false;
      this.hostState = null;
      this.seats = [];

      this.dom.debriefModal.hidden = true;
      this.dom.historyModal.hidden = true;
      this.dom.arenaStage.hidden = true;
      this.dom.lobbyStage.hidden = false;
      this.dom.btnLeaveTable.hidden = true;
      document.body.classList.remove('in-arena');
      this.dom.roomLounge.hidden = true;
      this.dom.roomActionsSplit.hidden = false;
      this.updateTelemetryChip('idle', 'P2P STANDBY');

      try {
        history.replaceState(null, '', window.location.pathname);
      } catch (_) {}
    }

    startSoloMatch(personaKey) {
      this.clearTimers();
      this.net.reset();
      this.net.role = 'host';
      const persona = AI_PERSONAS[personaKey] || AI_PERSONAS.opus;
      this.seats = [
        { id: this.net.clientId, name: this.myName, kind: 'host', rttMs: 0 },
        { id: 'bot-' + personaKey, name: persona.name, kind: 'bot', personaKey }
      ];
      this.updateTelemetryChip('live', `LOCAL TABLE · VS ${persona.name.toUpperCase()}`);
      this.hostStartMatch();
    }

    /* ========================================================================
       NETWORK MESSAGE ROUTER (HOST <-> PEERS OVER WEBRTC DATACHANNEL)
       ======================================================================== */
    onNetworkMessage(remoteId, msg) {
      if (!msg || !msg.type) return;

      switch (msg.type) {
        case 'JOIN_HELLO': {
          if (this.net.role !== 'host') return;
          let seat = this.seats.find((s) => s.id === remoteId);
          if (!seat && this.seats.length < 4) {
            seat = { id: remoteId, name: String(msg.name || 'Guest').slice(0, 20), kind: 'peer' };
            this.seats.push(seat);
          } else if (seat && msg.name) {
            seat.name = String(msg.name).slice(0, 20);
          }
          this.toast(`${seat ? seat.name : 'Peer'} joined via WebRTC!`);
          this.renderLoungeSeats();
          this.broadcastLobbyState();
          break;
        }

        case 'ROOM_FULL': {
          this.toast('This table already has 4 players.');
          this.leaveToLobby();
          break;
        }

        case 'LOBBY_SYNC': {
          if (this.net.role !== 'guest') return;
          this.seats = msg.seats || [];
          this.deckSizeSetting = msg.deckSize || 32;
          this.dom.deckPills.forEach((b) => b.classList.toggle('active', Number(b.dataset.deckSize) === this.deckSizeSetting));
          this.renderLoungeSeats();
          break;
        }

        case 'MATCH_DEAL': {
          this.enterMatchArena(msg);
          break;
        }

        case 'ROUND_STATE': {
          this.applyRoundState(msg);
          break;
        }

        case 'STAT_HOVER': {
          if (this.net.role === 'host') {
            // Relay caller hover to other peers
            if (this.hostState && remoteId === this.hostState.activeCallerId) {
              this.view.peerHoveredStatKey = msg.statKey;
              this.renderPeerHoverCue();
              for (const [pid, ch] of this.net.channels.entries()) {
                if (pid !== remoteId) ch.send(msg);
              }
            }
          } else {
            this.view.peerHoveredStatKey = msg.statKey;
            this.renderPeerHoverCue();
          }
          break;
        }

        case 'CALL_STAT': {
          if (this.net.role === 'host') {
            this.hostHandleStatCall(remoteId, msg.statKey, msg.round);
          }
          break;
        }

        case 'ROUND_REVEAL': {
          this.applyRoundReveal(msg);
          break;
        }

        case 'REQ_BOT_REVEAL': {
          if (this.net.role === 'host') {
            this.hostConfirmBotCall(msg.round);
          }
          break;
        }

        case 'REQ_NEXT_ROUND': {
          if (this.net.role === 'host') {
            this.hostAdvanceToNextRound();
          }
          break;
        }

        case 'ROUND_SWEEP': {
          this.animateRoundSweep(msg.targetId);
          break;
        }

        case 'MATCH_OVER': {
          this.applyMatchOver(msg.summary);
          break;
        }

        case 'QUIP': {
          if (this.net.role === 'host') {
            for (const [pid, ch] of this.net.channels.entries()) {
              if (pid !== remoteId) ch.send(msg);
            }
          }
          this.displayQuipBubble(msg.playerId, msg.text);
          break;
        }

        case 'REMATCH_REQ': {
          if (this.net.role === 'host') {
            this.toast('Rematch requested — shuffling fresh deck!');
            this.hostStartMatch();
          }
          break;
        }
      }
    }

    /* ========================================================================
       AUTHORITATIVE HOST TOP TRUMPS GAME ENGINE
       ======================================================================== */
    async hostStartMatch() {
      if (this.net.role !== 'host' || this.seats.length < 2) return;
      if (!this.cardsData.length) {
        this.toast('Card data still loading…');
        return;
      }
      this.clearTimers();

      // Shuffle all 32 cards cryptographically and slice to requested deck size
      const allCodes = this.cardsData.map((c) => c.code);
      const shuffled = cryptoShuffle(allCodes).slice(0, this.deckSizeSetting);
      const commitment = await sha256Short(shuffled.join(',') + ':' + Date.now());

      const nPlayers = this.seats.length;
      const perPlayer = Math.floor(shuffled.length / nPlayers);
      const decks = {};
      this.seats.forEach((s, idx) => {
        decks[s.id] = shuffled.slice(idx * perPlayer, (idx + 1) * perPlayer);
      });
      // Any remainder (e.g. 32 cards / 3 players = 10 each + 2 remainder) starts in the Midnight Pot!
      const initialPot = shuffled.slice(nPlayers * perPlayer);

      const startIdx = cryptoRandomInt(nPlayers);
      this.hostState = {
        phase: 'PICKING',
        round: 1,
        deckTotal: shuffled.length,
        deckHash: commitment,
        clockSeconds: 85,
        players: this.seats.map((s) => ({
          id: s.id,
          name: s.name,
          kind: s.kind,
          personaKey: s.personaKey || null
        })),
        decks,
        pot: initialPot,
        activeCallerId: this.seats[startIdx].id,
        botPendingStatKey: null,
        tiesCount: 0,
        cardWinsByCode: {},
        history: []
      };

      const dealPayload = {
        type: 'MATCH_DEAL',
        deckTotal: shuffled.length,
        deckHash: commitment,
        perPlayer,
        potCount: initialPot.length,
        players: this.hostState.players.map((p) => ({
          id: p.id,
          name: p.name,
          kind: p.kind,
          count: decks[p.id].length
        }))
      };

      this.net.broadcastRaw(dealPayload);
      this.enterMatchArena(dealPayload);

      // After choreographed deal animation finishes, broadcast personalized Round 1 state!
      setTimeout(() => {
        if (!this.hostState) return;
        this.prepareBotTurnIfNeeded();
        this.hostBroadcastMatchState();
      }, 1150);
    }

    hostBroadcastMatchState() {
      const hs = this.hostState;
      if (!hs) return;

      const publicPlayers = hs.players.map((p) => ({
        id: p.id,
        name: p.name,
        kind: p.kind,
        count: hs.decks[p.id].length,
        isTurn: p.id === hs.activeCallerId
      }));

      // Send each remote peer ONLY their own top card!
      for (const p of hs.players) {
        const payload = {
          type: 'ROUND_STATE',
          round: hs.round,
          deckTotal: hs.deckTotal,
          deckHash: hs.deckHash,
          clockSeconds: hs.clockSeconds,
          potCount: hs.pot.length,
          activeCallerId: hs.activeCallerId,
          botPendingStatKey: hs.botPendingStatKey || null,
          myTopCardCode: hs.decks[p.id][0] || null,
          players: publicPlayers,
          history: hs.history
        };
        if (p.id === this.net.clientId) {
          this.applyRoundState(payload);
        } else if (p.kind === 'peer') {
          this.net.sendTo(p.id, payload);
        }
      }
    }

    hostHandleStatCall(callerId, statKey, roundNum) {
      const hs = this.hostState;
      if (!hs || hs.phase !== 'PICKING') return;
      if (callerId !== hs.activeCallerId) return;
      if (roundNum && roundNum !== hs.round) return;
      if (!STATS.some((s) => s.key === statKey)) return;

      hs.phase = 'REVEAL';
      hs.botPendingStatKey = null;

      // Active players who currently hold at least 1 card participate in the clash
      const contenders = hs.players.filter((p) => hs.decks[p.id].length > 0);
      const playedCards = [];
      let bestScore = -Infinity;
      let maxDoomInClash = 0;

      const entries = contenders.map((p) => {
        const code = hs.decks[p.id].shift();
        playedCards.push(code);
        const card = this.cardsByCode.get(code);
        if (card && card.doom > maxDoomInClash) maxDoomInClash = card.doom;
        const ev = evaluateStat(card, statKey);
        if (ev.score > bestScore) bestScore = ev.score;
        return {
          playerId: p.id,
          playerName: p.name,
          cardCode: code,
          rawDisplay: ev.display,
          numericScore: ev.score,
          barPct: ev.barPct,
          why: ev.why,
          isWinner: false
        };
      });

      const winners = entries.filter((e) => e.numericScore === bestScore);
      const isTie = winners.length !== 1;

      let outcome = 'TIE';
      let winnerId = null;
      let winnerName = null;
      let cardsWonCount = 0;

      if (!isTie) {
        outcome = 'WIN';
        const winEntry = winners[0];
        winEntry.isWinner = true;
        winnerId = winEntry.playerId;
        winnerName = winEntry.playerName;

        const bounty = cryptoShuffle([...playedCards, ...hs.pot]);
        cardsWonCount = bounty.length;
        hs.pot = [];
        hs.decks[winnerId].push(...bounty);
        hs.activeCallerId = winnerId;
        hs.cardWinsByCode[winEntry.cardCode] = (hs.cardWinsByCode[winEntry.cardCode] || 0) + 1;

        if (maxDoomInClash >= 9) {
          hs.clockSeconds = Math.max(5, hs.clockSeconds - 5);
        }
      } else {
        // Tie sends cards to the Midnight Pot!
        hs.tiesCount += 1;
        hs.pot.push(...playedCards);
        hs.clockSeconds = Math.max(5, hs.clockSeconds - 10);

        // Edge case: What if ALL players ran out of cards simultaneously on a tie?
        const aliveAfterTie = hs.players.filter((p) => hs.decks[p.id].length > 0);
        if (aliveAfterTie.length === 0) {
          // If only 1 card per player was left and no extra pot cards, declare Midnight Stalemate;
          // otherwise deal the accumulated pot back out evenly for Sudden Death!
          if (hs.pot.length > contenders.length) {
            const reshuffledPot = cryptoShuffle(hs.pot);
            hs.pot = [];
            reshuffledPot.forEach((c, idx) => {
              hs.decks[contenders[idx % contenders.length].id].push(c);
            });
          }
        } else if (hs.decks[hs.activeCallerId].length === 0) {
          // Active caller ran out of cards on a tie; pass call to next surviving player
          hs.activeCallerId = aliveAfterTie[0].id;
        }
      }

      const statMeta = STATS.find((s) => s.key === statKey);
      const callerPlayer = hs.players.find((p) => p.id === callerId);
      const historyEntry = {
        round: hs.round,
        callerId,
        callerName: callerPlayer ? callerPlayer.name : 'Player',
        statKey,
        statLabel: statMeta ? statMeta.label : statKey,
        statHint: statMeta ? statMeta.hint : '',
        outcome,
        winnerId,
        winnerName: winnerName || 'Midnight Pot (Tie)',
        winningCardCode: !isTie ? winners[0].cardCode : entries[0].cardCode,
        cardsWonCount,
        entries: entries.map((e) => {
          const cObj = this.cardsByCode.get(e.cardCode);
          return {
            playerId: e.playerId,
            playerName: e.playerName,
            cardCode: e.cardCode,
            cardName: cObj ? cObj.name : e.cardCode,
            rawDisplay: e.rawDisplay,
            isWinner: e.isWinner
          };
        })
      };
      hs.history.push(historyEntry);

      const aliveRemaining = hs.players.filter((p) => hs.decks[p.id].length > 0).length;
      const revealMsg = {
        type: 'ROUND_REVEAL',
        round: hs.round,
        statKey,
        callerId,
        outcome,
        winnerId,
        winnerName,
        cardsWonCount,
        potCount: hs.pot.length,
        clockSeconds: hs.clockSeconds,
        entries,
        isFinalRound: aliveRemaining <= 1,
        historyEntry,
        updatedCounts: hs.players.map((p) => ({ id: p.id, count: hs.decks[p.id].length }))
      };

      this.net.broadcastRaw(revealMsg);
      this.applyRoundReveal(revealMsg);

      // Maybe trigger a witty AI Bot reaction quip!
      this.maybeTriggerBotQuip(outcome, winnerId);
      // Note: No auto-advance timer — rounds stay open until the player clicks "Next Round →".
    }

    hostAdvanceToNextRound() {
      const hs = this.hostState;
      if (!hs || hs.phase !== 'REVEAL') return;
      if (this.autoNextTimer) {
        clearTimeout(this.autoNextTimer);
        this.autoNextTimer = null;
      }

      const lastHistory = hs.history[hs.history.length - 1];
      const targetId = (lastHistory && lastHistory.outcome === 'WIN') ? hs.activeCallerId : 'pot';

      const sweepMsg = { type: 'ROUND_SWEEP', targetId };
      this.net.broadcastRaw(sweepMsg);
      this.animateRoundSweep(targetId);

      setTimeout(() => {
        if (!this.hostState) return;
        const alive = hs.players.filter((p) => hs.decks[p.id].length > 0);
        if (alive.length <= 1) {
          hs.phase = 'GAMEOVER';
          const champ = alive[0] || null;
          let mvpCode = null;
          let mvpWins = 0;
          for (const [code, w] of Object.entries(hs.cardWinsByCode)) {
            if (w > mvpWins) {
              mvpWins = w;
              mvpCode = code;
            }
          }
          const summary = {
            winnerId: champ ? champ.id : null,
            winnerName: champ ? champ.name : 'Midnight Stalemate',
            roundsPlayed: hs.round,
            tiesCount: hs.tiesCount,
            clockSeconds: hs.clockSeconds,
            mvpCode: mvpCode || (hs.history[0] && hs.history[0].winningCardCode) || 'A1',
            mvpWins: mvpWins || 1,
            history: hs.history.slice(-8),
            totalHistoryCount: hs.history.length
          };
          this.net.broadcastRaw({ type: 'MATCH_OVER', summary });
          this.applyMatchOver(summary);
          return;
        }

        if (hs.decks[hs.activeCallerId].length === 0) {
          hs.activeCallerId = alive[0].id;
        }
        hs.round += 1;
        hs.phase = 'PICKING';
        this.prepareBotTurnIfNeeded();
        this.hostBroadcastMatchState();
      }, 520);
    }

    prepareBotTurnIfNeeded() {
      const hs = this.hostState;
      if (!hs || hs.phase !== 'PICKING') return;
      if (this.botTurnTimer) {
        clearTimeout(this.botTurnTimer);
        this.botTurnTimer = null;
      }
      const caller = hs.players.find((p) => p.id === hs.activeCallerId);
      if (!caller || caller.kind !== 'bot') {
        hs.botPendingStatKey = null;
        return;
      }

      const topCode = hs.decks[caller.id][0];
      const card = this.cardsByCode.get(topCode);
      const candidateStats = card
        ? this.pickBotStatCandidates(card, caller.personaKey)
        : [STATS[0].key];
      hs.botPendingStatKey = candidateStats[0];
    }

    hostConfirmBotCall(roundNum) {
      const hs = this.hostState;
      if (!hs || hs.phase !== 'PICKING' || !hs.botPendingStatKey) return;
      if (roundNum && roundNum !== hs.round) return;
      const chosenStatKey = hs.botPendingStatKey;
      hs.botPendingStatKey = null;
      this.hostHandleStatCall(hs.activeCallerId, chosenStatKey, hs.round);
    }

    pickBotStatCandidates(card, personaKey) {
      const persona = AI_PERSONAS[personaKey];
      const style = (persona && persona.style) || personaKey;
      // Score each of the 7 stats on 0..100 normalized strength
      const scored = STATS.map((s) => {
        const ev = evaluateStat(card, s.key);
        let strength = ev.score < 0 ? 5 : ev.barPct;
        if (style === 'doomer' && (s.key === 'doom' || (s.key === 'pdoom' && ev.score > 0) || s.key === 'year')) {
          strength += 14;
        } else if (style === 'bold' && (s.key === 'hypo' || s.key === 'power')) {
          strength += 10;
        }
        // Slight human-like variance
        strength += (cryptoRandomInt(13) - 6);
        return { key: s.key, strength };
      });
      scored.sort((a, b) => b.strength - a.strength);
      return [scored[0].key, scored[1].key];
    }

    maybeTriggerBotQuip(outcome, winnerId) {
      const hs = this.hostState;
      if (!hs) return;
      const bots = hs.players.filter((p) => p.kind === 'bot');
      if (!bots.length || cryptoRandomInt(100) > 48) return;
      const bot = bots[0];
      const persona = AI_PERSONAS[bot.personaKey] || AI_PERSONAS.opus;
      const pool = outcome === 'TIE'
        ? persona.quipsTie
        : (winnerId === bot.id ? persona.quipsWin : persona.quipsLose);
      const line = pool[cryptoRandomInt(pool.length)];
      setTimeout(() => {
        if (!this.inMatch) return;
        const qMsg = { type: 'QUIP', playerId: bot.id, text: line };
        this.net.broadcastRaw(qMsg);
        this.displayQuipBubble(bot.id, line);
      }, 750);
    }

    /* ========================================================================
       CLIENT VIEW RENDERING & CHOREOGRAPHED ANIMATIONS
       ======================================================================== */
    enterMatchArena(dealMsg) {
      this.inMatch = true;
      this.dom.debriefModal.hidden = true;
      this.dom.historyModal.hidden = true;
      this.dom.lobbyStage.hidden = true;
      this.dom.arenaStage.hidden = false;
      this.dom.btnLeaveTable.hidden = false;
      document.body.classList.add('in-arena');

      this.view.phase = 'DEALING';
      this.view.deckTotal = dealMsg.deckTotal;
      this.view.deckHash = dealMsg.deckHash;
      this.view.clockSeconds = 85;
      this.view.potCount = dealMsg.potCount || 0;
      this.view.players = dealMsg.players || [];
      this.view.myTopCardCode = null;
      this.view.botPendingStatKey = null;
      this.view.reveal = null;
      this.view.history = [];
      this.updateRoundLogButton();

      this.updateClockHands(85);
      this.renderSeatsStrip();
      this.renderOpponentPedestals();

      this.dom.myFlipper.className = 'card-flipper is-facedown';
      this.dom.myStampSlot.innerHTML = '';
      this.dom.pickingConsole.hidden = false;
      this.dom.verdictConsole.hidden = true;
      this.dom.botChoiceBanner.hidden = true;
      this.dom.botRevealBar.hidden = true;
      this.dom.consoleTurnTitle.textContent = 'Dealing 32 warnings…';
      this.dom.consoleTurnSub.hidden = false;
      this.dom.consoleTurnSub.textContent = 'Cryptographic shuffle verified over WebRTC.';
      this.dom.statButtonsList.innerHTML = '';

      this.animateDealCeremony(dealMsg.players.length);
    }

    animateDealCeremony(playerCount) {
      const feltRect = this.dom.clashFelt.getBoundingClientRect();
      if (!feltRect.width) return;
      const startX = feltRect.left + feltRect.width / 2 - 48;
      const startY = feltRect.top + feltRect.height / 2 - 74;

      const targets = [this.dom.myPedestal];
      this.dom.opponentsContainer.querySelectorAll('.card-pedestal').forEach((el) => targets.push(el));

      const totalVisualCards = Math.min(16, Math.max(8, playerCount * 5));
      for (let i = 0; i < totalVisualCards; i++) {
        const targetEl = targets[i % targets.length];
        if (!targetEl) continue;
        const tRect = targetEl.getBoundingClientRect();
        const endX = tRect.left + tRect.width / 2 - 48;
        const endY = tRect.top + tRect.height / 2 - 74;

        const cardEl = this.createMiniBackElement(96, 149);
        cardEl.style.transform = `translate(${startX}px, ${startY}px) rotate(${(i % 2 ? 8 : -8)}deg) scale(0.85)`;
        this.dom.fxLayer.appendChild(cardEl);

        const delay = i * 48;
        this.audio.cardSlide(delay / 1000);

        const anim = cardEl.animate([
          { transform: `translate(${startX}px, ${startY}px) rotate(0deg) scale(0.82)`, opacity: 0.95 },
          { transform: `translate(${(startX + endX) / 2}px, ${Math.min(startY, endY) - 42}px) rotate(${(i % 2 ? 16 : -16)}deg) scale(1)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${endX}px, ${endY}px) rotate(${(i % 2 ? 3 : -3)}deg) scale(0.95)`, opacity: 0.2 }
        ], {
          duration: 460,
          delay,
          easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)',
          fill: 'forwards'
        });

        anim.onfinish = () => cardEl.remove();
      }
    }

    applyRoundState(msg) {
      this.view.phase = 'PICKING';
      this.view.round = msg.round;
      this.view.deckTotal = msg.deckTotal;
      this.view.deckHash = msg.deckHash;
      this.view.clockSeconds = msg.clockSeconds;
      this.view.potCount = msg.potCount;
      this.view.activeCallerId = msg.activeCallerId;
      this.view.botPendingStatKey = msg.botPendingStatKey || null;
      this.view.myTopCardCode = msg.myTopCardCode;
      this.view.players = msg.players;
      this.view.hoveredStatKey = null;
      this.view.peerHoveredStatKey = null;
      this.view.reveal = null;
      if (Array.isArray(msg.history)) {
        this.view.history = msg.history.slice();
      }
      this.updateRoundLogButton();

      this.updateClockHands(msg.clockSeconds);
      this.dom.clashFelt.classList.remove('high-doom');

      this.renderSeatsStrip();
      this.renderTiePot();
      this.renderMyCard();
      this.renderOpponentPedestals();
      this.renderPickingConsole();

      if (window.innerWidth <= 680 && window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }

    isMyTurn() {
      return this.view.phase === 'PICKING' && this.view.activeCallerId === this.net.clientId;
    }

    isBotTurnPendingReveal() {
      return this.view.phase === 'PICKING' && Boolean(this.view.botPendingStatKey);
    }

    requestBotReveal() {
      if (!this.isBotTurnPendingReveal()) return;
      this.audio.clockTick(false);
      if (this.net.role === 'host') {
        this.hostConfirmBotCall(this.view.round);
      } else {
        this.view.phase = 'CALL_SENT';
        this.net.broadcastRaw({
          type: 'REQ_BOT_REVEAL',
          round: this.view.round
        });
      }
    }

    renderSeatsStrip(deltas = null) {
      this.dom.seatsStrip.innerHTML = '';
      const total = Math.max(1, this.view.deckTotal);

      this.view.players.forEach((p) => {
        const isMe = p.id === this.net.clientId;
        const isTurn = p.id === this.view.activeCallerId;
        const pct = Math.round((p.count / total) * 100);

        const div = document.createElement('div');
        div.className = `player-hud ${isTurn ? 'active-turn' : ''} ${!isMe ? 'is-opponent' : ''} ${p.count === 0 ? 'eliminated' : ''}`;
        div.dataset.seatHud = p.id;

        const turnLabel = p.count === 0
          ? 'OUT'
          : isTurn
            ? (isMe ? 'YOUR CALL' : (this.view.botPendingStatKey ? 'CHOSE STAT' : 'CALLING…'))
            : 'READY';

        div.innerHTML = `
          <div class="player-meta">
            <div class="player-name-row">
              <span class="player-name">${this.escapeHtml(p.name)}${isMe ? ' (You)' : ''}</span>
              <span class="turn-tag ${isTurn ? '' : 'waiting'}">${turnLabel}</span>
            </div>
            <div class="dominance-track" title="${p.count} of ${total} cards">
              <div class="dominance-fill" style="width:${pct}%"></div>
            </div>
          </div>
          <div class="stack-counter-wrap">
            <div class="mini-deck-visual ${deltas && deltas[p.id] > 0 ? 'bump' : ''}" aria-hidden="true"></div>
            <span class="stack-count-num">${p.count}</span>
          </div>
        `;

        if (deltas && deltas[p.id]) {
          const d = deltas[p.id];
          const pop = document.createElement('span');
          pop.className = `delta-pop ${d > 0 ? 'gain' : 'loss'}`;
          pop.textContent = d > 0 ? `+${d}` : String(d);
          div.querySelector('.stack-counter-wrap').appendChild(pop);
        }

        this.dom.seatsStrip.appendChild(div);
      });
    }

    renderTiePot() {
      const n = this.view.potCount;
      if (!n) {
        this.dom.tiePotBanner.hidden = true;
        return;
      }
      this.dom.tiePotBanner.hidden = false;
      this.dom.tiePotText.textContent = `MIDNIGHT POT · ${n} TIED CARD${n > 1 ? 'S' : ''} AT STAKE`;
      let fanHtml = '';
      const showN = Math.min(6, n);
      for (let i = 0; i < showN; i++) {
        fanHtml += '<span class="pot-mini-card"></span>';
      }
      this.dom.tiePotFan.innerHTML = fanHtml;
    }

    renderMyCard() {
      const code = this.view.myTopCardCode;
      this.dom.myStampSlot.innerHTML = '';
      const me = this.view.players.find((p) => p.id === this.net.clientId);
      const myCount = me ? me.count : 0;

      // Update layered deck stack thickness
      if (myCount <= 1) {
        this.dom.myDeckThickness.style.opacity = '0';
      } else {
        const offset = Math.min(9, 2 + Math.floor(myCount / 3));
        this.dom.myDeckThickness.style.opacity = '1';
        this.dom.myDeckThickness.style.setProperty('--stack-x', `-${offset}px`);
        this.dom.myDeckThickness.style.setProperty('--stack-y', `${offset}px`);
      }

      if (!code || !this.cardsByCode.has(code)) {
        this.dom.myFlipper.className = 'card-flipper is-facedown';
        this.dom.myOncardStats.innerHTML = '';
        this.dom.btnInspectMyCard.disabled = true;
        return;
      }

      const card = this.cardsByCode.get(code);
      this.dom.btnInspectMyCard.disabled = false;
      this.setCardImage(this.dom.myCardImg, card);

      // Flip face-up smoothly
      this.dom.myFlipper.className = 'card-flipper deal-enter';
      if (this._myDealEnterTimer) clearTimeout(this._myDealEnterTimer);
      this._myDealEnterTimer = setTimeout(() => {
        this.dom.myFlipper.classList.remove('deal-enter');
        this._myDealEnterTimer = null;
      }, 650);
      this.audio.cardFlip();

      // Build the 7 sub-pixel aligned on-card stat hitboxes!
      const canClick = this.isMyTurn();
      this.dom.myOncardStats.className = `oncard-stats-layer ${canClick ? 'interactive' : ''}`;
      this.dom.myOncardStats.innerHTML = '';

      const accent = uiAccent(card.color);
      STATS.forEach((s) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'oncard-stat-row';
        if (this.view.botPendingStatKey === s.key) {
          btn.classList.add('is-called');
        }
        btn.dataset.oncardStat = s.key;
        btn.style.top = `${s.topPct}%`;
        btn.style.setProperty('--row-color', accent);
        btn.setAttribute('aria-label', `Call ${s.label}`);

        if (canClick) {
          btn.addEventListener('pointerenter', () => this.setHoveredStat(s.key));
          btn.addEventListener('pointerleave', () => this.setHoveredStat(null));
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.callStat(s.key);
          });
        }
        this.dom.myOncardStats.appendChild(btn);
      });
    }

    renderOpponentPedestals() {
      const opponents = this.view.players.filter((p) => p.id !== this.net.clientId);
      const multi = opponents.length > 1;
      this.dom.clashFelt.classList.toggle('multi-opponents', multi);
      this.dom.opponentsContainer.className = multi ? 'opponents-multi-grid' : 'opponents-single-wrap';
      this.dom.opponentsContainer.innerHTML = '';

      opponents.forEach((opp) => {
        const isCaller = this.view.phase === 'PICKING' && opp.id === this.view.activeCallerId;
        const zone = document.createElement('div');
        zone.className = 'card-zone';
        zone.dataset.oppZone = opp.id;

        const stackOpacity = opp.count > 1 ? '1' : '0';
        const offset = Math.min(9, 2 + Math.floor(opp.count / 3));

        zone.innerHTML = `
          <div class="zone-caption">
            <span>${this.escapeHtml(opp.name)}</span>
            <span data-opp-code="${opp.id}">${opp.count > 0 ? `${opp.count} CARDS` : 'ELIMINATED'}</span>
          </div>
          <div class="card-pedestal" data-opp-pedestal="${opp.id}">
            <div class="deck-thickness" style="opacity:${stackOpacity};--stack-x:${offset}px;--stack-y:${offset}px"></div>
            <div class="card-flipper is-facedown ${isCaller ? 'opponent-thinking' : ''}" data-opp-flipper="${opp.id}">
              <div class="card-face card-front">
                <img data-opp-img="${opp.id}" src="./assets/fc5127362afc742043bdeb51c9c4a3e6.webp" alt="Opponent card">
                <div class="oncard-stats-layer" data-opp-oncard="${opp.id}"></div>
                <div data-opp-stamp="${opp.id}"></div>
              </div>
              ${this.getCardBackHtml()}
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-opp-inspect="${opp.id}" hidden>${multi ? 'Inspect card ↗' : 'Source &amp; Why these numbers ↗'}</button>
        `;
        this.dom.opponentsContainer.appendChild(zone);
      });
    }

    renderPickingConsole() {
      this.dom.pickingConsole.hidden = false;
      this.dom.verdictConsole.hidden = true;

      const myTurn = this.isMyTurn();
      const caller = this.view.players.find((p) => p.id === this.view.activeCallerId);
      const card = this.cardsByCode.get(this.view.myTopCardCode);
      const botStatKey = this.view.botPendingStatKey;
      const botStatMeta = botStatKey ? STATS.find((s) => s.key === botStatKey) : null;

      if (myTurn) {
        this.dom.botChoiceBanner.hidden = true;
        this.dom.botRevealBar.hidden = true;
        this.dom.consoleTurnTitle.textContent = 'Your call';
        this.dom.consoleTurnSub.hidden = false;
        this.dom.consoleTurnSub.textContent = 'Click a stat on your card or below (keys 1–7)';
      } else if (botStatMeta) {
        const callerName = caller ? caller.name : 'AI Bot';
        this.dom.consoleTurnTitle.textContent = `${callerName}’s call`;
        this.dom.consoleTurnSub.textContent = '';
        this.dom.consoleTurnSub.hidden = true;
        this.dom.botChoiceBanner.innerHTML = `
          <span class="verdict-eyebrow" style="color:#46DCD6">${this.escapeHtml(callerName)} chose</span>
        `;
        this.dom.botChoiceBanner.hidden = false;
        this.dom.botRevealBar.hidden = false;
      } else {
        this.dom.botChoiceBanner.hidden = true;
        this.dom.botRevealBar.hidden = true;
        this.dom.consoleTurnTitle.textContent = `${caller ? caller.name : 'Opponent'}’s call`;
        this.dom.consoleTurnSub.hidden = false;
        this.dom.consoleTurnSub.textContent = 'Waiting for opponent to pick a stat…';
      }

      this.dom.statButtonsList.innerHTML = '';
      if (!card) return;

      const accent = uiAccent(card.color);
      STATS.forEach((s) => {
        const ev = evaluateStat(card, s.key);
        const isBotChosen = botStatKey === s.key;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = `stat-btn-${s.key}`;
        btn.className = `stat-call-btn ${isBotChosen ? 'bot-chosen' : ''}`;
        btn.dataset.consoleStat = s.key;
        btn.disabled = !myTurn;

        btn.innerHTML = `
          <span class="stat-key-hint">${s.keyNum}</span>
          <span class="stat-name-col">${s.label}${isBotChosen ? '<span class="bot-choice-pill">Chosen</span>' : ''}<small>${s.hint}</small></span>
          <span class="stat-meter-track"><span class="stat-meter-fill" style="width:${ev.barPct}%;background:${accent}"></span></span>
          <span class="stat-val-col">${this.escapeHtml(ev.display)}</span>
        `;

        if (myTurn) {
          btn.addEventListener('pointerenter', () => this.setHoveredStat(s.key));
          btn.addEventListener('pointerleave', () => this.setHoveredStat(null));
          btn.addEventListener('click', () => this.callStat(s.key));
        }

        this.dom.statButtonsList.appendChild(btn);
      });
    }

    setHoveredStat(statKey) {
      if (this.view.hoveredStatKey === statKey) return;
      this.view.hoveredStatKey = statKey;
      if (statKey) this.audio.hoverTick();

      this.dom.myOncardStats.querySelectorAll('[data-oncard-stat]').forEach((el) => {
        el.classList.toggle('is-hovered', el.dataset.oncardStat === statKey);
      });
      this.dom.statButtonsList.querySelectorAll('[data-console-stat]').forEach((el) => {
        el.classList.toggle('is-hovered', el.dataset.consoleStat === statKey);
      });

      // Send throttled live micro-presence over WebRTC DataChannel!
      const now = performance.now();
      if (this.isMyTurn() && (now - this.lastHoverSentAt > 90 || !statKey)) {
        this.lastHoverSentAt = now;
        this.net.broadcastRaw({ type: 'STAT_HOVER', statKey });
      }
    }

    renderPeerHoverCue() {
      const key = this.view.peerHoveredStatKey;
      this.dom.statButtonsList.querySelectorAll('[data-console-stat]').forEach((el) => {
        el.classList.toggle('peer-peeking', !!key && el.dataset.consoleStat === key);
      });
    }

    callStat(statKey) {
      if (!this.isMyTurn()) return;
      this.audio.clockTick(false);
      if (this.net.role === 'host') {
        this.hostHandleStatCall(this.net.clientId, statKey, this.view.round);
      } else {
        // Prevent double click while packet is in flight (<5ms on WebRTC)
        this.view.phase = 'CALL_SENT';
        this.net.broadcastRaw({
          type: 'CALL_STAT',
          statKey,
          round: this.view.round
        });
      }
    }

    /* ========================================================================
       DRAMATIC 3D REVEAL, STAT LOCK, STAMP SLAM & EMBER BURST
       ======================================================================== */
    applyRoundReveal(msg) {
      this.view.phase = 'REVEAL';
      this.view.reveal = msg;
      this.view.botPendingStatKey = null;
      this.view.potCount = msg.potCount;
      this.view.clockSeconds = msg.clockSeconds;

      if (msg.historyEntry && !this.view.history.some((h) => h.round === msg.historyEntry.round)) {
        this.view.history.push(msg.historyEntry);
      }
      this.updateRoundLogButton();

      // Compute card deltas for floating +2 / -1 badges
      const deltas = {};
      if (msg.updatedCounts) {
        msg.updatedCounts.forEach((u) => {
          const prev = this.view.players.find((p) => p.id === u.id);
          if (prev) {
            deltas[u.id] = u.count - prev.count;
            prev.count = u.count;
          }
        });
      }

      this.updateClockHands(msg.clockSeconds, true);
      this.renderSeatsStrip(deltas);
      this.renderTiePot();

      const statMeta = STATS.find((s) => s.key === msg.statKey) || STATS[0];
      this.dom.myOncardStats.classList.remove('interactive');

      // Highlight the called stat row on MY card
      this.dom.myOncardStats.querySelectorAll('[data-oncard-stat]').forEach((el) => {
        const match = el.dataset.oncardStat === msg.statKey;
        el.classList.toggle('is-called', match);
        el.classList.remove('is-hovered');
      });

      // 3D Flip every opponent's card and highlight the exact called row on their card!
      let highDoomSeen = false;
      msg.entries.forEach((entry) => {
        const card = this.cardsByCode.get(entry.cardCode);
        if (card && card.doom >= 9) highDoomSeen = true;

        if (entry.playerId === this.net.clientId) {
          // Apply winner lift / loser dim & rubber stamp after opponent flip lands
          setTimeout(() => {
            if (this.view.phase !== 'REVEAL') return;
            if (msg.outcome === 'TIE') {
              this.dom.myStampSlot.innerHTML = '<div class="card-stamp tie-stamp">TIE · POT</div>';
            } else if (entry.isWinner) {
              this.dom.myFlipper.classList.add('winner-lift');
              this.dom.myStampSlot.innerHTML = `<div class="card-stamp">WINS +${msg.cardsWonCount}</div>`;
              this.spawnEmberBurst(this.dom.myPedestal, uiAccent(card && card.color));
            } else {
              this.dom.myFlipper.classList.add('loser-dim');
            }
          }, 420);
        } else {
          const flipper = this.dom.opponentsContainer.querySelector(`[data-opp-flipper="${entry.playerId}"]`);
          const img = this.dom.opponentsContainer.querySelector(`[data-opp-img="${entry.playerId}"]`);
          const codeCap = this.dom.opponentsContainer.querySelector(`[data-opp-code="${entry.playerId}"]`);
          const oncard = this.dom.opponentsContainer.querySelector(`[data-opp-oncard="${entry.playerId}"]`);
          const stampBox = this.dom.opponentsContainer.querySelector(`[data-opp-stamp="${entry.playerId}"]`);
          const ped = this.dom.opponentsContainer.querySelector(`[data-opp-pedestal="${entry.playerId}"]`);
          const inspectBtn = this.dom.opponentsContainer.querySelector(`[data-opp-inspect="${entry.playerId}"]`);

          if (card && img) {
            this.setCardImage(img, card);
          }
          if (card && codeCap) {
            codeCap.innerHTML = `<b style="color:${uiAccent(card.color)}">${card.code}</b> · ${this.escapeHtml(card.name)}`;
          }
          if (oncard && card) {
            oncard.innerHTML = `<span class="oncard-stat-row is-called" style="top:${statMeta.topPct}%;--row-color:${uiAccent(card.color)}"></span>`;
          }
          if (ped) {
            ped.classList.add('is-inspectable');
            ped.title = 'Click to view full card source & rubric';
            ped.onclick = () => this.openCardDossier(entry.cardCode);
          }
          if (inspectBtn) {
            inspectBtn.hidden = false;
            inspectBtn.onclick = () => this.openCardDossier(entry.cardCode);
          }
          if (flipper) {
            flipper.classList.add('is-flipping');
            flipper.classList.remove('opponent-thinking', 'is-facedown');
            setTimeout(() => {
              flipper.classList.remove('is-flipping');
            }, 850);
            this.audio.cardFlip();

            setTimeout(() => {
              if (this.view.phase !== 'REVEAL') return;
              if (msg.outcome === 'TIE') {
                if (stampBox) stampBox.innerHTML = '<div class="card-stamp tie-stamp">TIE · POT</div>';
              } else if (entry.isWinner) {
                flipper.classList.add('winner-lift');
                if (stampBox) stampBox.innerHTML = `<div class="card-stamp">WINS +${msg.cardsWonCount}</div>`;
                if (ped) this.spawnEmberBurst(ped, uiAccent(card && card.color));
              } else {
                flipper.classList.add('loser-dim');
              }
            }, 420);
          }
        }
      });

      this.dom.clashFelt.classList.toggle('high-doom', highDoomSeen || msg.outcome === 'TIE');

      // Sound effect on stamp verdict
      setTimeout(() => {
        if (this.view.phase !== 'REVEAL') return;
        this.audio.stampVerdict(msg.winnerId === this.net.clientId, msg.outcome === 'TIE');
      }, 420);

      // Render Center Verdict Comparison Panel
      this.dom.pickingConsole.hidden = true;
      this.dom.verdictConsole.hidden = false;

      const callerObj = this.view.players.find((p) => p.id === msg.callerId);
      const isMyCall = msg.callerId === this.net.clientId;
      this.dom.verdictEyebrow.textContent = isMyCall
        ? 'YOU CHOSE CATEGORY'
        : `${callerObj ? callerObj.name : 'OPPONENT'} CHOSE CATEGORY`;
      this.dom.verdictStatBadge.innerHTML = `
        <span class="called-stat-name">${this.escapeHtml(statMeta.label)}</span>
        <span class="called-stat-rule">${this.escapeHtml(statMeta.hint)}</span>
      `;

      if (msg.outcome === 'TIE') {
        this.dom.verdictHeadline.textContent = `Deadlock! Cards move to the Midnight Pot.`;
      } else {
        const winEntry = msg.entries.find((e) => e.isWinner);
        const winCard = winEntry ? this.cardsByCode.get(winEntry.cardCode) : null;
        const who = msg.winnerId === this.net.clientId ? 'You take' : `${msg.winnerName} takes`;
        this.dom.verdictHeadline.textContent = `${who} the round with ${winCard ? winCard.name : 'highest stat'}.`;
      }

      this.dom.duelBarsContainer.innerHTML = '';
      msg.entries.forEach((entry) => {
        const card = this.cardsByCode.get(entry.cardCode);
        const isMe = entry.playerId === this.net.clientId;
        const row = document.createElement('div');
        row.className = `duel-row ${entry.isWinner ? 'is-winner' : ''}`;
        row.innerHTML = `
          <div class="duel-row-top">
            <span><strong style="color:${uiAccent(card && card.color)}">${entry.cardCode}</strong> ${this.escapeHtml(card ? card.name : '')} <span style="color:#8C887F">(${isMe ? 'You' : this.escapeHtml(entry.playerName)})</span></span>
            <strong class="duel-row-val">${this.escapeHtml(entry.rawDisplay)}</strong>
          </div>
          <div class="duel-bar-track">
            <div class="duel-bar-fill" style="width:${entry.barPct}%;${entry.isWinner ? `background:${uiAccent(card && card.color)}` : ''}"></div>
          </div>
          <p class="duel-why">${this.escapeHtml(entry.why)}</p>
        `;
        row.style.cursor = 'pointer';
        row.title = 'Click to view full source & rubric';
        row.addEventListener('click', () => this.openCardDossier(entry.cardCode));
        this.dom.duelBarsContainer.appendChild(row);
      });

      this.dom.btnNextRound.textContent = msg.isFinalRound ? 'Final Debrief →' : 'Next Round →';
    }

    requestAdvanceRound() {
      if (this.view.phase !== 'REVEAL') return;
      if (this.net.role === 'host') {
        this.hostAdvanceToNextRound();
      } else {
        this.net.broadcastRaw({ type: 'REQ_NEXT_ROUND' });
      }
    }

    /* ========================================================================
       FLYING CARD SWEEP & EMBER PARTICLE ANIMATIONS
       ======================================================================== */
    animateRoundSweep(targetId) {
      const destEl = targetId === 'pot'
        ? this.dom.verdictConsole
        : document.querySelector(`[data-seat-hud="${targetId}"] .mini-deck-visual`) || this.dom.seatsStrip;
      if (!destEl) return;

      const dRect = destEl.getBoundingClientRect();
      const destX = dRect.left + dRect.width / 2 - 44;
      const destY = dRect.top + dRect.height / 2 - 68;

      const sources = [
        { el: this.dom.myPedestal, imgSrc: this.dom.myCardImg.src }
      ];
      this.dom.opponentsContainer.querySelectorAll('[data-opp-pedestal]').forEach((ped) => {
        const pid = ped.dataset.oppPedestal;
        const im = ped.querySelector(`[data-opp-img="${pid}"]`);
        sources.push({ el: ped, imgSrc: im ? im.src : null });
      });

      sources.forEach((src, idx) => {
        if (!src.el) return;
        const sRect = src.el.getBoundingClientRect();
        if (!sRect.width) return;
        const startX = sRect.left + sRect.width / 2 - 44;
        const startY = sRect.top + sRect.height / 2 - 68;

        const clone = document.createElement('div');
        clone.className = 'flying-card';
        clone.style.width = '88px';
        clone.style.height = '137px';
        clone.style.overflow = 'hidden';
        clone.style.background = '#0E0E0D';
        clone.style.border = '1px solid #3A3934';
        if (src.imgSrc) {
          clone.innerHTML = `<img src="${src.imgSrc}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`;
        }
        this.dom.fxLayer.appendChild(clone);

        this.audio.cardSlide(idx * 0.04);

        const anim = clone.animate([
          { transform: `translate(${startX}px, ${startY}px) scale(1.25) rotate(0deg)`, opacity: 0.95 },
          { transform: `translate(${(startX + destX) / 2}px, ${Math.min(startY, destY) - 36}px) scale(0.85) rotate(${idx % 2 ? 14 : -14}deg)`, opacity: 0.95, offset: 0.5 },
          { transform: `translate(${destX}px, ${destY}px) scale(0.32) rotate(${idx % 2 ? 24 : -24}deg)`, opacity: 0 }
        ], {
          duration: 470,
          delay: idx * 45,
          easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)',
          fill: 'forwards'
        });
        anim.onfinish = () => clone.remove();
      });
    }

    spawnEmberBurst(anchorEl, colorHex = '#FF6F5E') {
      const rect = anchorEl.getBoundingClientRect();
      if (!rect.width) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.42;

      for (let i = 0; i < 16; i++) {
        const p = document.createElement('div');
        p.className = 'ember-particle';
        const size = 4 + (i % 4) * 1.5;
        p.style.width = `${size}px`;
        p.style.height = `${size}px`;
        p.style.background = i % 3 === 0 ? '#FFB648' : colorHex;
        this.dom.fxLayer.appendChild(p);

        const angle = (Math.PI * 2 * i) / 16 + (Math.random() * 0.35 - 0.17);
        const dist = 55 + Math.random() * 85;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - 18;

        const anim = p.animate([
          { transform: `translate(${cx}px, ${cy}px) scale(1)`, opacity: 1 },
          { transform: `translate(${cx + dx}px, ${cy + dy}px) scale(0.2)`, opacity: 0 }
        ], {
          duration: 560 + Math.random() * 240,
          easing: 'cubic-bezier(0.19, 1, 0.22, 1)',
          fill: 'forwards'
        });
        anim.onfinish = () => p.remove();
      }
    }

    updateClockHands(secondsToMidnight, tickSound = false) {
      const clamped = Math.max(0, Math.min(180, secondsToMidnight));
      // 85s -> -15deg (exact Main.dc.html angle!), 0s -> 0deg (midnight!)
      const deg = -(clamped / 85) * 15;
      if (this.dom.feltClockHand) {
        this.dom.feltClockHand.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      }
      if (this.dom.lobbyClockHand) {
        this.dom.lobbyClockHand.style.transform = `rotate(${deg.toFixed(2)}deg)`;
      }
      if (tickSound) {
        this.audio.clockTick(clamped <= 45);
      }
    }

    /* ========================================================================
       TABLE QUIPS, CARD DOSSIER MODAL & MIDNIGHT DEBRIEF
       ======================================================================== */
    sendQuip(text) {
      if (!this.inMatch) return;
      const msg = { type: 'QUIP', playerId: this.net.clientId, text };
      this.net.broadcastRaw(msg);
      this.displayQuipBubble(this.net.clientId, text);
    }

    displayQuipBubble(playerId, text) {
      const hud = document.querySelector(`[data-seat-hud="${playerId}"]`);
      if (!hud) return;
      this.audio.quipPop();
      hud.querySelectorAll('.quip-bubble').forEach((b) => b.remove());
      const bubble = document.createElement('div');
      bubble.className = 'quip-bubble';
      bubble.textContent = `“${text}”`;
      hud.appendChild(bubble);
      setTimeout(() => bubble.remove(), 3500);
    }

    openCardDossier(code) {
      const c = this.cardsByCode.get(code);
      if (!c) return;
      const accent = uiAccent(c.color);

      const statRowsHtml = STATS.map((s) => {
        const ev = evaluateStat(c, s.key);
        const hasBar = Boolean(s.max);
        return `
          <div style="padding:11px 0;border-bottom:1px solid #2A2926">
            <div style="display:flex;align-items:center;gap:14px">
              <span class="mono" style="flex:0 0 115px;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:#CFCBC2">${s.label}</span>
              ${hasBar
                ? `<span style="flex:1 1 auto;height:6px;border-radius:3px;background:#262521;overflow:hidden;display:flex"><span style="width:${ev.barPct}%;background:${accent};display:block;height:100%;border-radius:3px"></span></span>`
                : '<span style="flex:1 1 auto"></span>'}
              <span class="mono" style="font-size:16px;font-weight:600;color:#EDEAE3">${this.escapeHtml(ev.display)}</span>
            </div>
            <p style="margin:5px 0 0;font-size:14.5px;line-height:1.48;color:#BDB9B0">${this.escapeHtml(ev.why)}</p>
          </div>
        `;
      }).join('');

      this.dom.dossierBody.innerHTML = `
        <div class="dossier-layout">
          <div class="dossier-card-col">
            <img src="${c.img}" alt="Card ${c.code}: ${this.escapeHtml(c.name)}">
          </div>
          <div class="dossier-info-col">
            <p class="mono" style="margin:0;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:${accent};padding-right:42px">${c.code} · ${this.escapeHtml(c.group)}</p>
            <h2 style="margin:8px 0 0;font-size:38px;line-height:1.05;font-weight:800">${this.escapeHtml(c.name)}</h2>
            <blockquote style="margin:14px 0 0;font-size:28px;line-height:1.18;font-style:italic;color:${accent}">“${this.escapeHtml(c.quote)}”</blockquote>
            <p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:#CFCBC2">${this.escapeHtml(c.ctx)}.</p>
            <p class="mono" style="margin:8px 0 0;font-size:12.5px;color:#A9A59C">Primary source: <a href="${c.url}" target="_blank" rel="noopener">${this.escapeHtml(c.src)} ↗</a> · ${this.escapeHtml(String(c.date))}</p>
            <h3 class="mono" style="margin:22px 0 4px;font-size:11.5px;letter-spacing:.18em;color:#8C887F;font-weight:500">WHY THESE NUMBERS</h3>
            ${statRowsHtml}
            <p class="mono" style="margin:14px 0 0;font-size:12px;color:#8C887F">${this.escapeHtml(c.credit)}</p>
          </div>
        </div>
      `;
      this.dom.dossierModal.hidden = false;
    }

    updateRoundLogButton() {
      if (!this.dom.btnRoundLog) return;
      const count = (this.view.history || []).length;
      this.dom.btnRoundLog.textContent = `Round Log (${count})`;
    }

    openRoundLogModal() {
      const list = (this.view.history || []).slice().reverse();
      if (!list.length) {
        this.dom.historyBody.innerHTML = `
          <p class="mono" style="margin:8px 0;font-size:13px;color:#A9A59C">
            No completed rounds yet. Once a category is chosen and cards are revealed, every round will be logged here so you can inspect all played cards and values at any time.
          </p>
        `;
        this.dom.historyModal.hidden = false;
        return;
      }

      this.dom.historyBody.innerHTML = list.map((h) => {
        const callerText = h.callerId === this.net.clientId
          ? 'You'
          : this.escapeHtml(h.callerName || 'Player');
        const verdictText = h.outcome === 'TIE'
          ? '<span style="color:#FFB648">Deadlock → Midnight Pot</span>'
          : `<span style="color:#9BE36A">${this.escapeHtml(h.winnerId === this.net.clientId ? 'You' : h.winnerName)} won (+${h.cardsWonCount})</span>`;

        const entriesHtml = (h.entries || []).map((e) => {
          const card = this.cardsByCode.get(e.cardCode);
          const acc = uiAccent(card && card.color);
          const who = e.playerId === this.net.clientId ? 'You' : this.escapeHtml(e.playerName);
          return `
            <div class="round-log-entry ${e.isWinner ? 'is-winner' : ''}" data-log-card="${this.escapeHtml(e.cardCode)}" title="Click to inspect card details &amp; source">
              <span>
                <strong style="color:${acc}">${this.escapeHtml(e.cardCode)}</strong>
                ${this.escapeHtml(e.cardName || (card && card.name) || '')}
                <span style="color:#8C887F">(${who})</span>
              </span>
              <span style="color:#EDEAE3;font-weight:600">${this.escapeHtml(e.rawDisplay)}${e.isWinner ? ' · WIN' : ''} ↗</span>
            </div>
          `;
        }).join('');

        return `
          <div class="round-log-card">
            <div class="round-log-header mono" style="font-size:12px">
              <span>
                <strong style="color:#FF6F5E">R${String(h.round).padStart(2, '0')}</strong>
                · ${callerText} chose <strong style="color:#EDEAE3">${this.escapeHtml(h.statLabel)}</strong>
              </span>
              ${verdictText}
            </div>
            ${entriesHtml ? `<div class="round-log-entries">${entriesHtml}</div>` : ''}
          </div>
        `;
      }).join('');

      this.dom.historyBody.querySelectorAll('[data-log-card]').forEach((el) => {
        el.addEventListener('click', () => {
          this.openCardDossier(el.dataset.logCard);
        });
      });

      this.dom.historyModal.hidden = false;
    }

    applyMatchOver(summary) {
      this.view.phase = 'GAMEOVER';
      this.view.summary = summary;
      const didIWin = summary.winnerId === this.net.clientId;
      const mvpCard = this.cardsByCode.get(summary.mvpCode);

      this.audio.stampVerdict(didIWin, !summary.winnerId);

      const historyHtml = (summary.history || []).map((h) => {
        const callerLabel = h.callerName
          ? `${h.callerId === this.net.clientId ? 'You' : this.escapeHtml(h.callerName)} → `
          : '';
        return `
          <div style="display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #22211E;font-size:12px" class="mono">
            <span style="color:#8C887F">R${String(h.round).padStart(2, '0')} · ${callerLabel}<strong style="color:#CFCBC2">${this.escapeHtml(h.statLabel)}</strong></span>
            <span style="color:#EDEAE3">${this.escapeHtml(h.winnerId === this.net.clientId ? 'You' : h.winnerName)} ${h.cardsWonCount ? `(+${h.cardsWonCount})` : ''}</span>
          </div>
        `;
      }).join('');

      this.dom.debriefBody.innerHTML = `
        <p class="mono" style="margin:0;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:${didIWin ? '#9BE36A' : '#FF6F5E'}">
          MIDNIGHT DEBRIEF · ${summary.clockSeconds}s TO MIDNIGHT
        </p>
        <h2 style="margin:10px 0 0;font-size:clamp(36px, 5vw, 54px);line-height:1;font-weight:700">
          ${didIWin ? 'You hold every warning.' : `${this.escapeHtml(summary.winnerName)} takes the deck.`}
        </h2>
        <p style="margin:14px 0 0;font-size:17px;line-height:1.5;color:#CFCBC2">
          ${didIWin
            ? 'Every prophet, CEO, president and misaligned AI is now in your hand.'
            : 'The warnings were real—your opponent’s numbers were simply higher.'}
        </p>

        <div class="debrief-grid">
          <div class="debrief-stat-card">
            <div class="field-label">Rounds Played</div>
            <div class="disp" style="font-size:34px;font-weight:800;margin-top:6px">${summary.roundsPlayed}</div>
          </div>
          <div class="debrief-stat-card">
            <div class="field-label">Deadlock Ties</div>
            <div class="disp" style="font-size:34px;font-weight:800;margin-top:6px;color:#FFB648">${summary.tiesCount}</div>
          </div>
          <div class="debrief-stat-card" style="display:flex;align-items:center;gap:12px">
            ${mvpCard ? `<img src="${mvpCard.img}" alt="" style="width:44px;height:auto;border-radius:4px">` : ''}
            <div>
              <div class="field-label">MVP Warning</div>
              <div style="font-weight:600;font-size:14px;margin-top:4px">${this.escapeHtml(mvpCard ? mvpCard.name : summary.mvpCode)}</div>
              <div class="mono" style="font-size:11px;color:#8C887F">${summary.mvpWins} clash win${summary.mvpWins === 1 ? '' : 's'}</div>
            </div>
          </div>
        </div>

        <div style="margin-bottom:24px">
          <div class="field-label" style="margin-bottom:8px">Recent Clashes</div>
          ${historyHtml}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:12px">
          <button type="button" id="btn-rematch-now" class="btn btn-primary">Deal Rematch</button>
          <button type="button" id="btn-debrief-log" class="btn btn-ghost">Inspect All Rounds</button>
          <button type="button" id="btn-debrief-lobby" class="btn btn-ghost">Return to Lobby</button>
        </div>
      `;

      this.dom.debriefModal.hidden = false;

      document.getElementById('btn-rematch-now').addEventListener('click', () => {
        if (this.net.role === 'host') {
          this.hostStartMatch();
        } else {
          this.net.broadcastRaw({ type: 'REMATCH_REQ' });
          this.toast('Rematch request sent to Host!');
        }
      });

      document.getElementById('btn-debrief-log').addEventListener('click', () => {
        this.openRoundLogModal();
      });

      document.getElementById('btn-debrief-lobby').addEventListener('click', () => {
        this.leaveToLobby();
      });
    }

    /* ========================================================================
       DOM UTILITIES
       ======================================================================== */
    setCardImage(imgEl, card) {
      if (!imgEl || !card) return;
      imgEl.alt = `Card ${card.code}: ${card.name}`;
      imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = this.buildFallbackCardSvgDataUri(card);
      };
      imgEl.src = card.img;
    }

    buildFallbackCardSvgDataUri(card) {
      const acc = uiAccent(card.color);
      const esc = (s) => this.escapeHtml(s);
      const rows = STATS.map((s, idx) => {
        const ev = evaluateStat(card, s.key);
        const y = 847 + idx * 32;
        const band = idx % 2 === 1 ? `<rect x="38" y="${y}" width="644" height="32" fill="#181816"/>` : '';
        return `
          ${band}
          <text x="54" y="${y + 22}" fill="#DAD6CD" font-family="monospace" font-size="20" letter-spacing="1.5">${esc(s.label.toUpperCase())}</text>
          <text x="666" y="${y + 22}" fill="#EDEAE3" font-family="monospace" font-size="22" font-weight="700" text-anchor="end">${esc(ev.display)}</text>
        `;
      }).join('');

      const quoteShort = String(card.quote || '').slice(0, 72) + (String(card.quote || '').length > 72 ? '…' : '');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1120" width="720" height="1120">
        <rect width="720" height="1120" rx="32" fill="#0E0E0D"/>
        <rect x="18" y="18" width="684" height="1084" rx="24" fill="none" stroke="${acc}" stroke-opacity="0.55" stroke-width="2"/>
        <rect x="44" y="44" width="632" height="430" rx="14" fill="#151513" stroke="#2C2B28" stroke-width="1.5"/>
        <rect x="60" y="60" width="96" height="68" rx="12" fill="${acc}"/>
        <text x="108" y="106" fill="#0E0E0D" font-family="Georgia,serif" font-size="40" font-weight="800" text-anchor="middle">${esc(card.code)}</text>
        <text x="654" y="96" fill="${acc}" font-family="monospace" font-size="18" letter-spacing="2.5" text-anchor="end">${esc(String(card.group || '').toUpperCase())}</text>
        <text x="360" y="295" fill="${acc}" fill-opacity="0.22" font-family="Georgia,serif" font-size="136" font-weight="800" text-anchor="middle">${esc(card.code)}</text>
        <line x1="44" y1="506" x2="676" y2="506" stroke="${acc}" stroke-width="5" stroke-linecap="round"/>
        <text x="56" y="566" fill="#EDEAE3" font-family="Georgia,serif" font-size="40" font-weight="700">${esc(card.name)}</text>
        <text x="56" y="624" fill="${acc}" font-family="Georgia,serif" font-style="italic" font-size="25">“${esc(quoteShort)}”</text>
        <text x="56" y="676" fill="#8C887F" font-family="monospace" font-size="18" letter-spacing="2">${esc(String(card.short || card.year).toUpperCase())}</text>
        <line x1="42" y1="840" x2="678" y2="840" stroke="${acc}" stroke-width="2.5"/>
        ${rows}
        <line x1="42" y1="1076" x2="678" y2="1076" stroke="${acc}" stroke-width="2.5"/>
      </svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    getCardBackHtml() {
      return `
        <div class="card-face card-back">
          <div class="card-back-pattern"></div>
          <div class="card-back-emblem">
            <div class="em-top">AI Doom</div>
            <div class="em-main">Top Trumps</div>
            <div class="card-back-dots">
              <span style="background:#FF6F5E"></span>
              <span style="background:#FFB648"></span>
              <span style="background:#9BE36A"></span>
              <span style="background:#59C6F5"></span>
              <span style="background:#FF85BD"></span>
              <span style="background:#EDE36A"></span>
              <span style="background:#46DCD6"></span>
            </div>
          </div>
        </div>
      `;
    }

    createMiniBackElement(w, h) {
      const el = document.createElement('div');
      el.className = 'flying-card';
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.background = '#0E0E0D';
      el.style.border = '1.5px solid #FF6F5E';
      el.style.backgroundImage = 'repeating-linear-gradient(45deg, rgba(237,234,227,.08) 0 1px, transparent 1px 7px)';
      return el;
    }

    updateTelemetryChip(state, text) {
      this.dom.telemetryText.textContent = text;
      this.dom.telemetryDot.className = 'status-dot';
      if (state === 'live' || state === 'ready') {
        this.dom.telemetryDot.classList.add('live');
      } else if (state === 'connecting' || state === 'waiting' || state === 'local') {
        this.dom.telemetryDot.classList.add('waiting');
      } else if (state === 'alert') {
        this.dom.telemetryDot.classList.add('alert');
      }
    }

    async copyText(str, okMessage) {
      try {
        await navigator.clipboard.writeText(str);
        this.audio.hoverTick();
        this.toast(okMessage);
      } catch (_) {
        this.toast(str);
      }
    }

    toast(message) {
      const el = document.createElement('div');
      el.className = 'toast-msg';
      el.textContent = message;
      this.dom.toastStack.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, 3200);
    }

    clearTimers() {
      if (this.autoNextTimer) {
        clearTimeout(this.autoNextTimer);
        this.autoNextTimer = null;
      }
      if (this.botTurnTimer) {
        clearTimeout(this.botTurnTimer);
        this.botTurnTimer = null;
      }
    }

    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const app = new LateNightMultiplayerApp();
    app.init();
    window.__lateNightMP = app;
  });
})();
