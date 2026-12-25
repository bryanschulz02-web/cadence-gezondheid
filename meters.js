(() => {
  // Zonder bedtijden geen streepjes, maar wat je eraan kunt doen
  dash.draw('bedhulp', (el) => {
    const d = dash.data('slaaptijden'), n = d.data?.length || 0, mist = el.closest('#vanavond') ? !rows('vanavond')[0]?.bed : n < 3;
    el.textContent = d.status !== 'ok' || !mist ? '' : (n ? 'Nog te weinig nachten bekend.' : 'Je bedtijden ontbreken nog.') + ' Kies je slaapbestand';
  });
})();
