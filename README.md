# Cadence Gezondheid

Web-app voor op het beginscherm van je iPhone of op je pc. Toont slaap, herstel, belasting en trends uit OpenAthlete.

- **Gegevens:** de app haalt alles rechtstreeks op bij `api.openathlete.org`, met een leessleutel die je zelf in de app invult. Sleutel, instellingen en cijfers staan alleen in de opslag van je browser. In deze repository staan geen gezondheidsgegevens.
- **Voor iedereen vanaf 14 jaar:** normen voor lichaamsleeftijd, stappen, slaap en training horen bij je leeftijd en geslacht. Het geslacht komt uit OpenAthlete of kies je zelf. De bron staat in de app bij Uitleg, Jouw normen.
- **Dagboek:** antwoorden staan alleen in de opslag van je browser. Een reservekopie maak je zelf.
- **Bed- en opstaantijden:** komen uit OpenAthlete zodra die nachten van je horloge heeft. Voor eerdere nachten: kies bij Instellingen een JSON-bestand: `{"rows": [{"date": "JJJJ-MM-DD", "bedtime": "23:30", "wakeTime": "07:30"}]}`.
- **Gezondheidsrapport:** de app maakt een pdf met je metingen op je eigen toestel. Die gaat nergens heen, behalve als je hem zelf deelt.
- **Bijwerken:** met internet laadt de app altijd de nieuwste versie. Zonder internet zie je de laatst opgehaalde cijfers.
- **Hosten:** het zijn losse bestanden zonder bouwstap. Elke hosting met https werkt.
- **Fonts:** Proxima Nova en DINPro zijn commerciële fonts, hier gebruikt onder de licentie van de eigenaar van deze app. Ze zijn niet vrij te hergebruiken.
- **Geen medisch hulpmiddel.** Lichaamsleeftijd, tempo en herstel zijn eigen schattingen.
- **iPhone-app:** `ios/` bevat een kleine app om deze bestanden heen. De actie "IPA bouwen" maakt een IPA zonder handtekening. Die moet je zelf ondertekenen, bijvoorbeeld met Sideloadly of AltStore.
