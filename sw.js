/* Kotonoha offline app (2027-01-02). Keeps the game and its dictionaries on the device so it opens
   with no connection. A new build changes VERSION; the browser installs it in the background, copying the files that did
   not change from the version already here (only the changed ones are downloaded), and it takes over at once. The page
   reloads itself into the new version when nothing is lost by it. */
'use strict';
const VERSION = '4d44309ff997';
const CACHE = 'kotonoha-' + VERSION, FONTS = 'kotonoha-fonts', ART = 'kotohana-art';
const FILES = ["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png","data/kuromoji.js","data/kuro-1.js","data/kuro-2.js","data/kuro-3.js","data/kuro-4.js","data/jmdict.js","data/strokes.js","data/webllm.js","data/ort.js","data/LICENSES.txt","data/jlpt/n5.js","data/jlpt/n4.js","data/jlpt/n3.js","data/jlpt/n2.js","data/jlpt/n1.js","data/words/examples.js","data/listen/listen.js","data/ear/ear.js","data/songbook/songbook.js","data/kiki/kiki.js","data/see/words.js","data/japan/map.js","data/japan/index.js","data/japan/p0.js","data/japan/p1.js","data/japan/p2.js","data/japan/p3.js","data/japan/p4.js","data/japan/p5.js","data/japan/p6.js","data/japan/p7.js","data/japan/p8.js","art/studio-rain.png","data/kotohana/index.js","data/kotohana/voice/index.js","places/arc.js","places/assets.js","places/bg/classroom.webp","places/bg/clinic-exam.webp","places/bg/clinic-pharmacy.webp","places/bg/clinic.webp","places/bg/gym.webp","places/bg/harajuku-takeshita.webp","places/bg/omotesando.webp","places/bg/shibuya-109.webp","places/bg/shibuya-centergai.webp","places/bg/shibuya-crossing.webp","places/bg/shibuya-hachiko.webp","places/bg/shibuya-miyashita.webp","places/bg/shibuya-night.webp","places/bg/shibuya.webp","places/body.js","places/cloth.js","places/embed.js","places/fitness.js","places/food.js","places/full/fitness.webp","places/full/goth.webp","places/full/gyaru.webp","places/full/hakama.webp","places/full/kimono.webp","places/full/maid.webp","places/full/miko.webp","places/full/suit.webp","places/full/swim.webp","places/full/tennis.webp","places/full/yukata.webp","places/index.html","places/live.js","places/newyear.js","places/platforms.js","places/scene.js","places/smooth.js","places/sound.js","places/stories2.js","places/vrm.js"];
const HASH = {"./":"b88355ff43c7a14c2d8f873e3b30cc69410c148d316361d61f210321774d6930","index.html":"b88355ff43c7a14c2d8f873e3b30cc69410c148d316361d61f210321774d6930","manifest.webmanifest":"3d647e7ac90aa4468549c6e829afc317a7accf2bb709cfa21c22d3dd88d382c7","icons/icon-192.png":"6dce5e35dae9c66371ab71b127080a6f4624d0d7e6c7f90e7a1e22a35deecb92","icons/icon-512.png":"f3d18b640c2c31873cb1edb05225ba0d650b67679accd8aadf065650647cb8e3","icons/maskable-512.png":"956661cad40fdb8eb2ba8f9c93d41ec0fc836b099d70dac8ca9b2a030be33556","icons/apple-touch-icon.png":"d73d8cd139977c9b7ebe172f22ef85bc8a4b629f937758ea8bd918e3e3e43b55","data/kuromoji.js":"1b10178a4ba3e149427d59c5cbb1f4779a1dbc991859ef4e67a97ba7387009ef","data/kuro-1.js":"b77e645123b4973bf4f1aea796fdd7da3bce0cb797fc10035d47c49306c7abf7","data/kuro-2.js":"695ffb8a69466d7750d9fe6810f766c68348a0531cde562c43977f180e5e42d1","data/kuro-3.js":"954651bb952ef1ec4f837880938d3de07de0b1e29b30a8752a232c7b61c76f36","data/kuro-4.js":"5f0ba9bfdee8bd7acf0424104afe2e5013fdbafbc981378f7f2275c4087afd8d","data/jmdict.js":"d126f43bd324c4d2c366cd8cd1f279697bec02d0ec6d10242f4a6d5f271bfa06","data/strokes.js":"30995bc7cceb8cc44affb16d5e960a5afbc961c656e1bc308c95dbfde7a65f6f","data/webllm.js":"047f6bef32b8d1605d0585e76aa9e7e15db59037c8c33b186a103b2713223404","data/ort.js":"c1f30614404756447b7fdaf49fead14652b027e799c8131be40403aa65878fbb","data/LICENSES.txt":"9ad05a095615d1333e331238a41b6db5654e6586200534e4caf8478b29f2803f","data/jlpt/n5.js":"dcc32ef884a7a3add4e33dfcb3ea2d6db87bdbd8f46e7c7f2b802fabc67bfa28","data/jlpt/n4.js":"3ceeb932325c2b9dddaf84ffe3c130ff224c0f358fcf2148585716981ea8a936","data/jlpt/n3.js":"8e5ef432ad17cf8203ef26cfca2eba68b39dd7d9c464a7d073fc5e422f47db05","data/jlpt/n2.js":"3a5ac67e763e921d30411ea4907c3b4938dbc6125390211f80ca667f559e392a","data/jlpt/n1.js":"4d183c60ac08e699b014b8ab6ee8785eda2f0ccab8d2137ba22e26010a405b67","data/words/examples.js":"a5f69916b1e7360e1ed556e7e5ee6969891b1b5ee0c3f7733b67bb5b65629324","data/listen/listen.js":"934fa19cf55343ba7fcf4f82fa566b926f0877e9fc38a46dc3d981506fd92ada","data/ear/ear.js":"ae09500b7675f5e43790dc1117299a10376a5d272e890faf63912c7356475604","data/songbook/songbook.js":"5b51f4aaa0b8367b73818fdbc127f9540f9b67b3291f043256715a5d2f9d909b","data/kiki/kiki.js":"e956157899ad47d628ff16055628c26cbb4fb5abd887bee3379002c3e3310f98","data/see/words.js":"f557b5286acb34064a2f1f27a11a9cd8303bfb0bcedfc6fee6ee01ea82f158fe","data/japan/map.js":"fd2e18ba65366a0a5c17b4f80624bbbcba1dd58b9d7d82c5f392631f3ac997a4","data/japan/index.js":"608580eab723d97a7f1f7c24a661a3ba84c75d9c16de0551cadc591a92d7e0b9","data/japan/p0.js":"8bd2ec5f3c760e8ba3682d1ac328f7d0647da19afa55596619fb21ef62a7fee2","data/japan/p1.js":"c7ce1a5a816a99387f0f9a85779972d274fcfdd3d439f20b4937c6cf7e541247","data/japan/p2.js":"331be2775a0f3b85d4e791a4fb095c8d3e71dfacaaf9afee1b2150da5b66910b","data/japan/p3.js":"648023df1744e795f61aaf3b868a900e4028c40d8cbad0bf0aa1930e25881de1","data/japan/p4.js":"2075720c2ebfefcfa3c5c12dab7b50eaace7ee3956f8917eafdf1cbb4732da0f","data/japan/p5.js":"e5d3ce388f13ae870a527feea77358bc3966836a88fdcb08a1a901dfcc9d4afc","data/japan/p6.js":"c7eff0bbbb0a5c4d50771acfda55b909224e658e2ed2752360e7f50d2c17ffeb","data/japan/p7.js":"148dd2de83e2fe8750e6d263553c420ab91c8c70e318e6224a4980d7281e507c","data/japan/p8.js":"4e0eae4024a9c4a0f844677c3df9eebe34725276a32919dae330f57088efd369","art/studio-rain.png":"2d53b42d3ca7f29ade4d191e3074d19c4a82250689b62c2e7284b9e7166fd014","data/kotohana/index.js":"d948753534293e0e400ae2318d90545f85e5a85e0c3d8749ffb6b97328a96170","data/kotohana/voice/index.js":"27c47b82f599143bd42231e9b49bfcfa567c6b226ed541015a47904648b526de","places/arc.js":"3434241185705421ac97b0d31a5bafe9ba10c6f5f27d2aebee1685c7db6752bb","places/assets.js":"03518167a19ff731c7b07aff3e206eeb7660eab9198dfc5db3974d8fc641d3d1","places/bg/classroom.webp":"40075a4022f169811aa3daf423fd577d09b2bc6a2b7960d942ce5bfb8fa7def7","places/bg/clinic-exam.webp":"bf25a27aba52de694ecd372b42e66fff0435a16534e668ef141efd05724d254e","places/bg/clinic-pharmacy.webp":"92aa3ab7a0c7e456872bda8c9d21badcca88b60e6bf7660efd634592be11270c","places/bg/clinic.webp":"3de5063db4db81a2711542cb1a71e425c00787cc33751c1226cf7748827f8f34","places/bg/gym.webp":"a064c150899026e5241b72fc8230fe8b379d433beef76ca031dd7fa2ea128bb0","places/bg/harajuku-takeshita.webp":"2f47c4508067cc090df892493c06cc6233798c9a3ad54c4c9114ce40a3adf92f","places/bg/omotesando.webp":"3d4efc41f89a9c6d9a9d85c811f24945c7004a91c083da22e0678bcfbda28940","places/bg/shibuya-109.webp":"c3fe4b8e68e2c1c5592358db46a529feb225ffc90e6b1f6230955c38b6e591ff","places/bg/shibuya-centergai.webp":"14e9bdf5449610244a5b80ac05561982cd17c6648d18d003ee63ecdf8d7421dc","places/bg/shibuya-crossing.webp":"3d4fd0ae780b5bebad85e47bd55f1fcb78cf66ab8ac4799924ce9a3e1fa43349","places/bg/shibuya-hachiko.webp":"e088ddbde72c4aad00b0c73e6e97df8d3d26c93827b97ebf0a418c4ab337e3ff","places/bg/shibuya-miyashita.webp":"436059117b8b814d24affa11365308aac6783136d4ddb9cfdf5c05dc36a3120c","places/bg/shibuya-night.webp":"3f8929babfa2c1fc9458b3c3ca1a7725df678d5574b8b279c42ece0c0d5fa7e1","places/bg/shibuya.webp":"c76990de29098489d34e96b2143e09cd28aac94670045d80de49f59ade1994b4","places/body.js":"5e312b72424ae16a7116ce05e76179e1ceb4f64aac69338b0bfe67c2d0ff589d","places/cloth.js":"7f0ab78c9fd8c110a204eeb00625a4b884d94e7b85347b0fa7c9e0b052f1dd55","places/embed.js":"c85e93a4d0095c7de2273dda430d71dbe3e41ac403be52657e1f029fbad3f0a0","places/fitness.js":"c412c29cfeb2a841b87e9e894b940295039ae1249a87a33700f731a544547432","places/food.js":"196aa2a7427af4dd456d239dab9993327492c6cde86a44513ad90318bb12c985","places/full/fitness.webp":"1e72844149a76a4eeaeabec3ed8ae1ef9f414596510019495fcf3a08b20b1f00","places/full/goth.webp":"5c24753e5596a4c905292ce6fa4790d9c6135bdd9b88184b72d92e70556fb9ed","places/full/gyaru.webp":"48aa1dff8612991d3a04bfb478e82eb03138c36997b2f67b30f0efbafc6c0c16","places/full/hakama.webp":"f5fa71f94d18a0cde1e17c648882548532d5717a32dd60bbcf90fb6472a48386","places/full/kimono.webp":"0e48c8ef51bff11a6b56c7a72be27cee20032716329ba8b476dd46faad72a740","places/full/maid.webp":"1a4c150346cda6032dca9c2ee9cd6501a20dfb0cb63e4e957609917a98056a8e","places/full/miko.webp":"48099db957e971bec54e463191476867ad22cae1239dee6a27713c394f0b0064","places/full/suit.webp":"a07d6cf10f6b2961d0ad85c644ff1cc2746e3b0d0b8184875e47545e69bcbec5","places/full/swim.webp":"5b5f2055a725b25398f759fcc5a10f816ce37b63b10a7cc6954ca66215682367","places/full/tennis.webp":"c23edf3248daf3dfd15da57891b3b3b7b294e242e4f3b90504b524ca432392c6","places/full/yukata.webp":"7ffac39d3f9cbf97846e98be57288126ed2d777d45c334dea07b9cac55b35d51","places/index.html":"481974cab3274f4ee5ed7287796d4643a949ac89bbb2553804e9e61409e62656","places/live.js":"c80fe79e215804357e169ac0c884a12c63fe6c99d9c43903fc663f3981e2742b","places/newyear.js":"9428fabe39ea20441a2dbafb00f10017c0ee02ec2d74f1303c359c9bf92601e4","places/platforms.js":"acf969e6fa4a67f863a5160d73bd123b829586b4212e61f7c7e13e7962229303","places/scene.js":"f69f67c2cecbe917d1a73600f483a039ba536e70ef896f0361b03f06994cd40f","places/smooth.js":"959a9088818cc6af19771701f0717c4aa6cc728d1064d3bf7d2c00c71a20b413","places/sound.js":"cd9305d18803cd971f9b494ac2afcbabae92bbcee5044d215d6f3a1c13a910a7","places/stories2.js":"e1f093b6ecb08b5bd9e82bdcd38dbfe3dff6dc6f81c264c21de3b8b98b40d83b","places/vrm.js":"7c244f98e74b35c5f8a48b70071a407fc9fb845124ced2107b27f9c2e71f603d"};
const LEGACY = ["05dbc5a0cd03","1a1e26696960","2e1175e888b5","410765965d5c","42f3846ed154","4a8e6841b38f","4d1d71292ee7","5d0fc4f034ba","6b66423f075e","76f805648c5f","8062f0cfb1f4","991657cc2557","9f7f035bb4cd","c2a8c28ea484","c7febbf416fc","d6d1f6219866","dcb1764088b1","e067ad00e875","e565c80b706d","e7a75d667f9b","e83113bb9725","fa9270020232"];
const hex = async res => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()))).map(x => x.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // where a file may already be: this version's own store (an install can run twice) and the versions before it
    const old = [CACHE].concat((await caches.keys()).filter(k => k.startsWith('kotonoha-') && k !== CACHE && k !== FONTS));
    self.stat = { reused: [], fetched: [] };
    await Promise.all(FILES.map(async f => {
      for (const k of old) {
        try { const r = await (await caches.open(k)).match(f); if (r && r.ok && (await hex(r)) === HASH[f]) { if (k !== CACHE) await c.put(f, r); self.stat.reused.push(f); return; } } catch (err) {}
      }
      // only the very file this version was made with: right after a release the site may still hand out an old one for some minutes. Asked for once more under
      // an address of its own; if it is still another file, this version is not installed, the one before goes on, and the browser tries again later
      let res = null;
      for (const ask of [f, f + '?v=' + VERSION]) { const r = await fetch(new Request(ask, { cache: 'reload' })); if (r.ok && (await hex(r)) === HASH[f]) { res = r; break; } }
      if (!res) throw new Error(f + ' is not the file of version ' + VERSION);
      await c.put(f, res);
      self.stat.fetched.push(f);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    let legacy = false;
    for (const k of await caches.keys()) if (k.startsWith('kotonoha-') && k !== CACHE && k !== FONTS) { if (LEGACY.indexOf(k.slice(9)) !== -1) legacy = true; await caches.delete(k); }
    await self.clients.claim();
    // pages from before 27 Nov 2026 do not reload themselves after an update: open them again in the new version.
    // Not waited for: the reopened pages need this worker, which answers only once it is active.
    if (legacy) { const ws = await self.clients.matchAll({ type: 'window' }); ws.forEach(w => { w.navigate(w.url).catch(() => {}); }); }
  })());
});
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share-target')) {   // something shared into the app: keep it, then open the app on it
    e.respondWith((async () => {
      const f = await req.formData(), c = await caches.open('kshare');
      for (const k of await c.keys()) await c.delete(k);
      const meta = { at: Date.now(), title: String(f.get('title') || ''), text: String(f.get('text') || '') + (f.get('url') ? '\n' + f.get('url') : ''), files: [] };
      let i = 0;
      for (const file of f.getAll('media')) { if (!file || typeof file === 'string') continue; const key = './share-file-' + (i++); await c.put(key, new Response(file, { headers: { 'content-type': file.type || 'application/octet-stream' } })); meta.files.push({ key, name: file.name, type: file.type, size: file.size }); }
      await c.put('./share-meta', new Response(JSON.stringify(meta), { headers: { 'content-type': 'application/json' } }));
      return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.headers.has('range')) return;
    // Kotohana's outfit pictures and the nine worlds: each version (?v=) is downloaded once, when it is first shown, and kept
    if ((url.pathname.indexOf('/data/kotohana/') !== -1 || url.pathname.indexOf('/data/planets/') !== -1 || url.pathname.indexOf('/data/listen/') !== -1 || url.pathname.indexOf('/data/opening/') !== -1) && url.search) {
      e.respondWith((async () => {
        const c = await caches.open(ART), hit = await c.match(req);
        if (hit) return hit;
        const r = await fetch(req);
        if (r && r.ok) { for (const k of await c.keys()) if (new URL(k.url).pathname === url.pathname) await c.delete(k); await c.put(req, r.clone()); }
        return r;
      })());
      return;
    }
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { return await fetch(req); }
      catch (err) { if (req.mode === 'navigate') { const page = await c.match('index.html'); if (page) return page; } throw err; }
    })());
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(FONTS);
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()).catch(() => {}); return r; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
  }
});
