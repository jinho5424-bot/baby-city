// Tiny MQTT 3.1.1 client over WebSocket (QoS 0 only). Enough for realtime game state through a free public broker,
// so the static GitHub Pages build can go online with no server or account.
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const raw = p => typeof p === 'string' ? enc.encode(p) : p;
const lenBytes = n => { const out = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; out.push(d); } while (n > 0); return out; };
const packet = (head, body) => { const b = new Uint8Array(1 + lenBytes(body.length).length + body.length); const L = lenBytes(body.length); b[0] = head; b.set(L, 1); b.set(body, 1 + L.length); return b; };

export class Mqtt {
	constructor(url, { clientId, will, keepalive = 30 } = {}) {
		this.url = url; this.clientId = clientId; this.will = will; this.keepalive = keepalive;
		this.onmessage = null; this.onclose = null; this.connected = false; this.buf = new Uint8Array(0); this.pid = 1;
	}
	connect(timeoutMs = 6000) {
		return new Promise((resolve, reject) => {
			let done = false;
			const fail = e => { if (!done) { done = true; try { this.ws?.close(); } catch { } reject(e); } };
			const t = setTimeout(() => fail(new Error('timeout')), timeoutMs);
			let ws;
			try { ws = this.ws = new WebSocket(this.url, ['mqtt']); } catch (e) { clearTimeout(t); return fail(e); }
			ws.binaryType = 'arraybuffer';
			ws.onopen = () => {
				let flags = 0x02; // clean session
				const payload = [...str(this.clientId)];
				if (this.will) { flags |= 0x04; const w = raw(this.will.payload); payload.push(...str(this.will.topic), w.length >> 8, w.length & 255, ...w); }
				ws.send(packet(0x10, new Uint8Array([...str('MQTT'), 4, flags, this.keepalive >> 8, this.keepalive & 255, ...payload])));
			};
			ws.onerror = () => fail(new Error('ws error'));
			ws.onclose = () => { const was = this.connected; this.connected = false; clearInterval(this.ping); if (!done) fail(new Error('closed')); else if (was) this.onclose?.(); };
			ws.onmessage = ev => {
				this.unanswered = 0;
				const a = new Uint8Array(ev.data), b = new Uint8Array(this.buf.length + a.length); b.set(this.buf); b.set(a, this.buf.length); this.buf = b;
				for (;;) {
					let mul = 1, len = 0, i = 1, byte;
					do { if (i >= this.buf.length) return; byte = this.buf[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128);
					if (this.buf.length < i + len) return;
					const type = this.buf[0] >> 4, flags = this.buf[0] & 15, body = this.buf.subarray(i, i + len);
					this.buf = this.buf.slice(i + len);
					if (type === 2) { // CONNACK
						clearTimeout(t);
						if (body[1] !== 0) return fail(new Error('refused ' + body[1]));
						this.connected = true; done = true;
						this.unanswered = 0;
						this.ping = setInterval(() => {
							if (++this.unanswered > 3) { this.dead(); return; } // the network went away without closing the socket
							if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xc0, 0]));
						}, this.keepalive * 500);
						resolve(this);
					} else if (type === 3) { // PUBLISH
						const tl = (body[0] << 8) | body[1], topic = dec.decode(body.subarray(2, 2 + tl));
						const qos = (flags >> 1) & 3, off = 2 + tl + (qos ? 2 : 0);
						try { this.onmessage?.(topic, body.slice(off)); } catch (e) { console.warn(e); }
					}
				}
			};
		});
	}
	subscribe(topic) { const id = this.pid++ & 0xffff || 1; this.ws.send(packet(0x82, new Uint8Array([id >> 8, id & 255, ...str(topic), 0]))); }
	unsubscribe(topic) { const id = this.pid++ & 0xffff || 1; if (this.ws?.readyState === 1) this.ws.send(packet(0xa2, new Uint8Array([id >> 8, id & 255, ...str(topic)]))); }
	publish(topic, payload, retain = false) {
		if (!this.connected || this.ws.readyState !== 1 || this.ws.bufferedAmount > 64e3) return;
		const p = raw(payload);
		const body = new Uint8Array([...str(topic), ...p]);
		this.ws.send(packet(retain ? 0x31 : 0x30, body));
	}
	dead() { const was = this.connected; this.connected = false; clearInterval(this.ping); try { this.ws.onclose = null; this.ws.close(); } catch { } if (was) this.onclose?.(); }
	close() { if (this.ws && this.ws.readyState === 1) try { this.ws.send(new Uint8Array([0xe0, 0])); } catch { } this.connected = false; clearInterval(this.ping); try { this.ws?.close(); } catch { } }
}
