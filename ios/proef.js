const g = (i) => document.getElementById(i), eerder = localStorage.getItem('proef');
localStorage.setItem('proef', 'ja');
g('v-maand').value = '1'; g('v-jaar').value = '2000'; g('v-sleutel').value = 'ongeldig'; g('instelformulier').requestSubmit();
for (let i = 0; i < 40 && !g('v-fout').textContent; i++) await new Promise((r) => setTimeout(r, 250));
await document.fonts.ready;
return JSON.stringify({melding: g('v-fout').textContent, opslagVanVorigeStart: eerder, fonts: [...document.fonts].map((f) => f.status), breed: innerWidth + '/' + document.documentElement.scrollWidth});
