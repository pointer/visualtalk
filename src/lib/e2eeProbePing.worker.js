// DEV-only module-worker ping used by the media-E2EE feasibility probe.
self.onmessage = () => self.postMessage({ ok: true, crypto: !!crypto.subtle });
