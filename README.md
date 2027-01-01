# Cadence Gezondheid

Web-app voor op het beginscherm van je iPhone of op je pc. Toont slaap, herstel, belasting en trends uit OpenAthlete.

- **Gegevens:** de app haalt alles rechtstreeks op bij `api.openathlete.org`, met een leessleutel die je zelf in de app invult. Sleutel, instellingen en cijfers staan alleen in de opslag van je browser. In deze repository staan geen gezondheidsgegevens.
- **Voor iedereen vanaf 14 jaar:** normen voor lichaamsleeftijd, stappen, slaap en training horen bij je leeftijd en geslacht. Het geslacht komt uit OpenAthlete of kies je zelf. De bron staat in de app bij Uitleg, Jouw normen.
- **Hardlopen:** voorspelde tijden, looprecords en kilometers per week. De voorspelling is een eigen schatting uit je snelste tijden van de laatste 17 weken, met de formule van Riegel buiten de afstanden die je liep. Progressie laat zien hoe die tijd het laatste jaar veranderde.
- **Route, kalender en jaaroverzicht:** je route als gekleurde lijn zonder landkaart (je locatie gaat nergens heen en wordt niet bewaard), een maand aan trainingen in één beeld en een terugblik per jaar.
- **Sporten en vergelijken**: alle sporten apart op Trends, en twee lopen of ritten naast elkaar. Het oordeel gaat alleen over de minuten met dezelfde hartslag, en blijft weg als de vergelijking niet eerlijk is.
- **Dagboek:** antwoorden staan alleen in de opslag van je browser. Een reservekopie maak je zelf.
- **Bed- en opstaantijden:** komen uit OpenAthlete zodra die nachten van je horloge heeft. Voor eerdere nachten: kies bij Instellingen een JSON-bestand: `{"rows": [{"date": "JJJJ-MM-DD", "bedtime": "23:30", "wakeTime": "07:30"}]}`.
- **Gezondheidsrapport:** de app maakt een pdf met je metingen op je eigen toestel. Die gaat nergens heen, behalve als je hem zelf deelt.
- **Eigen Garmin-koppeling:** een extraatje voor je hartslag, HRV en slaapfases door de nacht, je dag met Body Battery en stress, en belasting met je hartslag van de hele dag. De app werkt volledig zonder. Zie onderaan.
- **Bijwerken:** met internet laadt de app altijd de nieuwste versie. Zonder internet zie je de laatst opgehaalde cijfers.
- **Hosten:** het zijn losse bestanden zonder bouwstap. Elke hosting met https werkt.
- **Fonts:** Proxima Nova en DINPro zijn commerciële fonts, hier gebruikt onder de licentie van de eigenaar van deze app. Ze zijn niet vrij te hergebruiken.
- **Geen medisch hulpmiddel.** Lichaamsleeftijd, tempo en herstel zijn eigen schattingen.
- **iPhone-app:** `ios/` bevat een kleine app om deze bestanden heen. De actie "IPA bouwen" maakt een IPA zonder handtekening. Die moet je zelf ondertekenen, bijvoorbeeld met Sideloadly of AltStore.

## Eigen Garmin-koppeling

Garmin geeft je eigen gegevens door met een persoonlijke sleutel. Die mag niet in een web-app staan. Daarom bewaart een klein programma bij Cloudflare de sleutel, en vraagt de app daar één nacht of dag tegelijk op. De koppeling is voor je eigen gegevens, niet voor anderen.

1. Maak een gratis account bij Cloudflare en daar een Worker. Plak de code uit `koppeling/worker.js` erin. Host je de app zelf, pas dan `APP` aan naar jouw adres.
2. Maak in Garmin Connect bij Instellingen een persoonlijke API-sleutel. Zet hem bij je Worker als geheim (Secret) met de naam `GARMIN_SLEUTEL`. De sleutel verloopt na hoogstens een jaar.
3. Open in de app Instellingen, Eigen Garmin-koppeling. Maak een toegangscode en zet die bij je Worker als geheim met de naam `TOEGANG`.
4. Vul in de app het adres van je Worker in en druk op Opslaan. Gebruik op je andere toestellen dezelfde code.

Uit Garmin leest het programma alleen, en die metingen bewaart het niet.

### Krachttraining uit Cadence (mag je overslaan)

Log je krachttraining in Cadence, dan kan je volume meetellen in je belasting. Je trainingen staan dan in je eigen Cloudflare.

1. Maak in Cloudflare bij Storage & Databases een KV-opslag, bijvoorbeeld met de naam `kracht`.
2. Koppel die bij je Worker (Bindings, KV namespace) met de naam `KRACHT`.
3. Druk in de app bij Instellingen, Eigen Garmin-koppeling op Koppel met Cadence. Plak de code in Cadence bij Info, Gezondheidsapp. Die code geeft toegang tot je koppeling, dus deel hem met niemand.
