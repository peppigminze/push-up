// Gemeinsame peppigminze-Leiste (pm-kit.js, als klassisches Script vor den Modulen geladen).
import { $ } from './ui.js';
import * as store from './store.js';

export function mountBar({ isHome, inCamera, onSound }) {
  if (!window.PMKit) return null;
  return window.PMKit.mount({
    id: 'push-up', container: $('pmTop'), plain: true,
    theme: {
      bg: '#0a0a0a', surface: '#161616', text: '#f5f5f5', muted: '#a8a8a8',
      accent: '#ff3030', onAccent: '#0a0a0a',
      line: 'rgba(255, 255, 255, 0.16)', lineStrong: 'rgba(255, 48, 48, 0.55)',
      font: '"Sora Variable", Sora, system-ui, sans-serif',
      mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace',
      head: '"Big Shoulders Variable", "Arial Narrow", system-ui, sans-serif',
      radius: 4,
    },
    mode: () => (inCamera() ? 'off' : isHome() ? 'home' : 'menu'),
    buttons: { home: ['sound', 'info'], menu: ['sound', 'info'] },
    sound: {
      get: () => store.settings().sound !== 'off',
      set: (on) => { store.setSetting('sound', on ? 'voice' : 'off'); onSound(); },
    },
    info: {
      title: 'So läuft dein Liegestütz-Jahr',
      intro: 'Am 1. Januar machst du einen Liegestütz, danach jeden Tag einen mehr. Am 31. Dezember sind es 365.',
      sections: [
        { h: 'Ziel', p: 'Erreiche jeden Tag das Tagesziel. Du kannst es auf mehrere Runden verteilen und verpasste Tage jederzeit nachholen.' },
        { h: 'Kamera', list: [
          'Stell das Handy auf den Boden, etwa 2 Meter vor dich oder quer neben dich.',
          'Schultern, Ellbogen und Hände müssen im Bild sein. Streck zuerst die Arme durch.',
          'Jede Wiederholung wird angesagt und sofort gespeichert. Die Bilder bleiben auf deinem Handy.',
        ] },
        { h: 'Von Hand', p: 'Du kannst Liegestütze auch eintragen. Sie sind weiss markiert, bis die Kamera den Tag belegt.' },
        { h: 'Rangliste', p: 'Es zählen die Tage, die du mit der Kamera erreicht hast, bei Gleichstand die Liegestütze. Mitmachen ist freiwillig.' },
        { h: 'Freunde', p: 'Schick eine Anfrage an einen Benutzernamen. Erst wenn beide zustimmen, seht ihr euren heutigen Stand.' },
      ],
    },
  });
}
