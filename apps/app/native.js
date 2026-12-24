// What only the phone can do. The game looks for self.NATIVE and works without it on the web.
if (capacitorExports.Capacitor.isNativePlatform()) {
  const plugin = capacitorExports.registerPlugin;
  const Notes = plugin('LocalNotifications'), Share = plugin('Share'), Files = plugin('Filesystem'),
    App = plugin('App'), Prefs = plugin('Preferences'), Awake = plugin('KeepAwake');
  const KEY = 'mindfulness.v1', BELL = 1;

  // The system can clear a web view's storage, so the journal has a second copy in the app's own settings.
  let ready = false;
  const started = (async () => {
    const { value } = await Prefs.get({ key: KEY });
    if (value && !localStorage.getItem(KEY)) { localStorage.setItem(KEY, value); return location.reload(); }
    ready = true;
    const now = localStorage.getItem(KEY); if (now) await Prefs.set({ key: KEY, value: now });
  })().catch(() => { ready = true; });

  // One bell at a time. Calls wait for each other, so a cancel can never overtake a schedule.
  let line = Promise.resolve();
  self.NATIVE = {
    keep(json) { started.then(() => ready && Prefs.set({ key: KEY, value: json })).catch(() => {}); },
    // A notification for the end of the meditation, in case the phone locks and silences the game.
    alarm(secs, title, body) {
      const at = new Date(Date.now() + secs * 1000);
      return line = line.then(async () => {
        await Notes.cancel({ notifications: [{ id: BELL }] });
        if (!secs) return;
        let { display } = await Notes.checkPermissions();
        if (display.startsWith('prompt')) ({ display } = await Notes.requestPermissions());
        if (display !== 'granted' || at < Date.now()) return;
        await Notes.schedule({ notifications: [{ id: BELL, title, body, isExactNotification: false, schedule: { at, allowWhileIdle: true } }] });
      }).catch(() => {});
    },
    async save(filename, data) {
      const { uri } = await Files.writeFile({ path: filename, data, directory: 'CACHE', encoding: 'utf8' });
      await Share.share({ title: filename, files: [uri] });
    },
    async share(text) {
      try { await Share.share({ text }); } catch (e) { if (!/cancel/i.test(e?.message)) throw e; }
    },
    awake(on) { (on ? Awake.keepAwake() : Awake.allowSleep()).catch(() => {}); },
  };
  App.addListener('backButton', () => { if (!self.goBack?.()) App.minimizeApp(); });
}
