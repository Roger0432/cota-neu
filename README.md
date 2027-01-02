# Cota Neu

Cota Neu permet comparar 82 estacions dels Pirineus i els Alps en 12 zones. Cada estació té una fitxa, un marcador al mapa i una previsió de cinc dies. El part d’esquí mostra les dades vigents que publica cada font. Les càmeres i els plànols apareixen quan estan disponibles.

## Arrencada a Windows

Cal Node.js 24, npm i Google Chrome per a les pàgines dinàmiques. Si tens Chromium en un altre directori, defineix `CHROME_PATH` amb la ruta de l’executable. A Linux el backend inclou Chromium per defecte. Obre dues terminals a l’arrel del repositori.

**Terminal de l’API**

```powershell
cd backend
npm ci
npm run dev
```

**Terminal del frontend**

```powershell
cd frontend
npm ci
npm run dev
```

Obre [Cota Neu en local](http://localhost:5173/). Vite redirigeix les crides a `/api` al port 3000. Pots comprovar l’API a [localhost:3000/api/health](http://localhost:3000/api/health).

Per a l'ús habitual en local no cal crear cap fitxer `.env`. Si necessites configurar variables com `PORT`, `FRONTEND_ORIGIN` o `DATABASE_URL`, les pots afegir a un fitxer `.env` a l'arrel del repositori.

## Fonts i actualització

- **Part d’esquí.** GitHub Actions prioritza els parts oficials disponibles. El backend llegeix la darrera còpia desada a Neon. Playwright llegeix el contingut que genera JavaScript a Pirineu365 i Baqueira. Cheerio processa l’HTML de Port del Comte, Tavascan i la portada de Masella, que conserva el resum d’avui quan l’Infoneu ja anuncia demà. La fitxa enllaça la pàgina d’on s’ha extret el part.
- **Vigència.** Els parts amb hora caduquen al cap de 36 hores. Els que només tenen data es mostren durant aquell dia a Catalunya. Si falla una font es conserva l’última lectura vàlida de la instància fins que caduqui. Un web inaccessible o un canvi de format pot deixar una estació sense part. Quan el web de Baqueira o Port del Comte falla o caduca, es comprova el part alpí de [Neu de Lleida](https://esqui.aralleida.cat/). Les sis estacions de Pirineu365 tenen com a segona opció el part d’hivern d’FGC Dades Obertes. A Tavascan els avisos explícits de tancament alpí de tota la temporada es conserven fins al 30 de juny, sense arrossegar les lectures diàries ni els recomptes nòrdics.
- **Temps.** Es prioritzen les observacions de la cota més baixa disponible al part. Open-Meteo proporciona l’estimació quan falta una observació i la previsió de cinc dies a la cota del model. Si falta el gruix del part, la fitxa identifica el gruix estimat sobre el terreny a la cota del model. Els valors de la taula de previsió corresponen a la nevada diària.
- **Altres fonts.** FGC Dades Obertes proporciona les webcams. Sis coordenades provenen de l’inventari d’FGC. El mapa utilitza OpenStreetMap.

## Pirineus i Alps

El catàleg és a `backend/src/catalog.ts` i el selector a `frontend/src/zones.ts`. Es pot obrir una zona amb `/?zona=andorra`, `/mapa?zona=suissa` o qualsevol identificador del selector. El navegador recorda la selecció. L’API admet `GET /api/resorts?zone=andorra` i `GET /api/resorts/:slug`. Per defecte retorna Catalunya. El refresc programat recorre les zones de tres en tres.

- Les pàgines oficials inclouen les dels operadors N’PY, Altiservice, Grandvalira Resorts i Aramón i els butlletins de Lumiplan, InfoSnow i Ski Arlberg. També s’utilitzen Suïssa Turisme i ATUDEM. Quan la pàgina en directe no indica l’hora de publicació, es mostra l’hora de consulta i la lectura caduca al cap d’una hora.
- Quan manca un part oficial compatible i vigent, es consulten Esquiades, OnTheSnow o Skiresort segons l’estació. El servidor comparteix els butlletins de país entre estacions i identifica cadascuna pel seu codi. Els recomptes conjunts d’Astún i Candanchú s’etiqueten com a dades del domini.
- La vall de Salazar proporciona els circuits d’Abodi i les distàncies. Sense part diari verificable es mostra el gruix estimat del model i es deixa l’obertura sense confirmar. Les coordenades de les noves estacions són punts aproximats per al mapa i la previsió.

La llista, el mapa i el comparador comparteixen la consulta a `/api/resorts?zone=totes&view=list`. El navegador reutilitza el llistat durant tres minuts. Les pestanyes visibles tornen a consultar l’API cada cinc minuts i les inactives es posen al dia quan es recuperen. Si falla la consulta, es conserva la vista anterior i se’n recalcula la vigència. Per provar els lectors sense connexió, executa `npm test` dins de `backend`.

El servidor demana sis dies a Open-Meteo i en mostra fins a cinc a partir d’avui a Catalunya. Així continua havent-hi cinc dies entre mitjanit i la primera actualització del matí. Si les condicions actuals del model superen les dues hores, es conserven els dies de previsió que encara són útils i es retiren la temperatura i el vent del model de la vista actual. Les consultes a Open-Meteo tenen un segon intent per errors de xarxa, temps d’espera o errors temporals del servidor. Els límits de peticions i les respostes amb `Retry-After` es respecten.

Els parts sense data pròpia caduquen al cap d’una hora també en llegir la còpia desada. Si el primer part amb hora encara correspon al dia anterior, es proven les altres fonts. Un part diari verificat fa més de 90 minuts o que correspon a ahir es mostra amb la data i queda fora dels filtres d’obertura actual. L’hora del part, la de la comprovació de la galeria i la de captura o desament de cada imatge són independents.

[Investigació inicial de fonts i condicions](docs/data-sources.md)

## Mapa interactiu

El mapa reutilitza les dades de la llista i permet triar el gruix màxim, l’obertura de pistes, els km oberts, el preu d’adult, la temperatura, la nevada prevista o la distància. Els marcadors agrupats mostren el valor de la primera estació segons l’ordre de la llista i el nombre d’estacions addicionals. El botó «+» de la llista i el botó de cada fitxa del mapa comparteixen la selecció del comparador, amb un límit de tres estacions.

El selector del mapa alterna entre OpenStreetMap, OpenTopoMap i Esri World Imagery. La capa es recorda al navegador. El control de pantalla completa utilitza l’API del navegador quan està disponible i, si no, amplia el mapa a la finestra.

«Trajecte» calcula temps i distància per carretera amb el servei públic OSRM. En triar la sortida al mapa o sol·licitar el càlcul des de la ubicació, s’envia l’origen arrodonit a tres decimals i els destins en una única consulta. Els resultats es conserven en memòria fins que es treu l’origen o es tanca la pàgina. Són aproximacions, sense trànsit en directe ni garantia d’accés hivernal. A Vall de Núria, Zermatt i Zugspitze es calcula només el tram fins a Queralbs, Täsch i Eibsee, respectivament.

El filtre de preu fa servir la tarifa mínima d’adult disponible dins de la moneda triada. El mode «Distància» calcula la línia recta des de l’origen al navegador. Cota Neu no desa les coordenades de l’usuari. Les nevades de 24, 48 i 72 hores se sumen a partir de l’inici de l’hora actual amb els intervals horaris d’Open-Meteo. Si falta algun interval es mostra un guió.

## Forfets d’un dia

Les targetes i el comparador mostren el preu d’adult per a un dia sencer en la moneda de cada estació. A la darrera fila del comparador, les tarifes variables mostren només el mínim d’adult amb «Des de». La fitxa inclou les altres categories publicades, la font de les tarifes i l’enllaç de compra o de venda a taquilla. Els límits d’edat depenen de cada operador. Els forfets d’esquí nòrdic i els que cobreixen diverses estacions s’identifiquen a la fitxa i al comparador.

Els imports de la temporada 2026–27 són de referència. Quan el preu varia s’indica l’interval, el preu mínim o la tarifa de temporada alta. El preu final depèn del dia i del canal de venda. No s’hi afegeixen l’assegurança, el lloguer de material ni el cost del suport. A Vall de Núria el comparador mostra el forfet sol i la fitxa també indica el preu amb cremallera.

Les tarifes es revisen manualment a [frontend/src/dayPasses.ts](frontend/src/dayPasses.ts) i no depenen de la sincronització meteorològica. Cada entrada fa servir l’identificador del catàleg d’estacions. Si la botiga també mostra els preus, el mateix enllaç serveix de font. Quan canviï la temporada, revisa els imports i els enllaços abans d’actualitzar `passSeason`. Executa `npm test` dins de `frontend` per comprovar la cobertura del catàleg, les monedes i el format dels imports.

## Cerca, plànols i webcams

La cerca de la capçalera consulta `GET /api/stations` amb els noms, zones, comarques i identificadors de totes les estacions. No demana els parts. La llista i el mapa comparteixen el mateix selector.

La ruta `/api/resorts/:slug/trail-map` redirigeix al plànol original (PDF, JPEG, PNG o WebP). La fitxa mostra la imatge o la primera pàgina del PDF just abans de les webcams. En el cas dels PDF, el visor PDF.js demana el fitxer a la mateixa ruta amb `?preview=1` quan el plànol s’acosta a la zona visible. A Larra-Belagua es pot afegir `?sector=la-contienda` o qualsevol identificador retornat a `mapSectors`. Els plànols poden correspondre a temporades anteriors o al conjunt del domini. A Ax 3 Domaines, Andermatt, Laax, Ischgl, Zell am See i Malbun la còpia prové d’OnTheSnow i queda identificada a la fitxa.

Les webcams de l’ampliació obren la galeria de l’estació, d’un portal territorial o d’OnTheSnow. A Abodi es mostren càmeres properes del port de Larrau. La disponibilitat depèn del proveïdor.

Entre les 16.30 i les 9.00, a les fonts que canvien els comptadors quan s’aturen les instal·lacions, es prioritza el part del dia d’OnTheSnow. Si només hi ha un recompte en directe, la fitxa ho indica.

## Desplegament a Vercel

Crea dos projectes de Vercel des del mateix repositori.

1. **API** amb directori arrel `backend`. Vercel detecta Express a `src/app.ts`. Comprova que [la ruta de salut de l’API](https://cota-neu-kww8.vercel.app/api/health) respon amb `{"status":"ok"}`.
2. **Web** amb directori arrel `frontend`. El fitxer `frontend/vercel.json` envia les peticions a `/api/` al domini públic de l’API, `cota-neu-kww8.vercel.app`. Si canvies el domini de l’API, actualitza la destinació d’aquesta regla.
3. Deixa `VITE_API_ORIGIN` sense configurar per fer servir la regla de Vercel. Si vols cridar l’API directament des d’un altre domini, defineix `VITE_API_ORIGIN` al frontend i `FRONTEND_ORIGIN` al backend amb els orígens corresponents, sense cap ruta.

### Actualització de dades

El workflow [.github/workflows/refresh.yml](.github/workflows/refresh.yml) té 12 execucions programades al dia, cada hora de les 07.17 a les 18.17 (Europe/Madrid). El minut 17 evita el pic de càrrega de l’hora en punt. GitHub pot endarrerir o ometre execucions. També es pot iniciar manualment a Actions → Refresh station data → Run workflow sobre main. El workflow només funciona al repositori públic original i usa un runner estàndard de Linux, sense artefactes ni memòria cau d’Actions.

#### Disparador de suport amb Vercel Schedules

Abans de desplegar aquesta variant, comprova que l’equip tingui activada la beta de [Vercel Schedules](https://vercel.com/docs/schedules). Sense accés a la beta, Vercel pot rebutjar la configuració `schedule/v1beta`. Les correccions de vigència són independents d’aquesta integració.

Si falta la credencial, la funció deixa un avís al registre i acaba sense fer cap petició a GitHub. El programador original de GitHub continua actiu. Després d’afegir o renovar la credencial, torna a desplegar la web perquè entri en vigor.

1. Crea una credencial de GitHub limitada a `Roger0432/cota-neu` amb `Actions: Read and write`. Desa-la només a les variables de producció de Vercel del projecte **cota-neu** (arrel `frontend`) com a `COTA_NEU_ACTIONS_TOKEN`. No hi afegeixis el prefix `VITE_`. Renova-la abans que caduqui.
2. Desplega la configuració de `frontend/vercel.json` i comprova que `api/station-refresh` figuri com a funció privada. Només s’executa des de Vercel Schedules. L’hora prevista és el minut 17 entre les 7 i les 18 a Catalunya, amb una finestra de 15 minuts al pla Hobby. Hi pot haver retards addicionals.
3. La funció consulta les execucions de la franja. Si no en troba cap de completa reeixida o en curs, demana un `workflow_dispatch` de `refresh.yml` a `main`. El procés d’extracció i la validació OIDC es mantenen a GitHub i a l’API. Un inici posterior del programador original de GitHub pot comportar una segona recollida. La concurrència del workflow en serialitza les execucions.
4. Verifica la primera execució a GitHub Actions i contrasta `checkedAt`, `weather.asOf`, `weather.days[0].date` i `webcamsCheckedAt` a `/api/resorts/la-molina` quan s’hagi renovat la memòria cau. Per retirar el suport, desfés aquesta integració, torna a desplegar la web i revoca la credencial.

#### Publicació a l’API

El runner compila el backend i recull dades de tres zones alhora. Envia el lot complet a POST /api/refresh amb una identitat temporal OIDC. L’API valida la signatura, el destinatari, el repositori, el workflow, la branca i el tipus d’esdeveniment. Si canvien el nom del repositori o el domini de l’API, revisa també backend/src/ingest.ts i backend/scripts/refresh.mjs.

Connecta Neon Free al projecte de producció de l’API amb DATABASE_URL. La primera publicació inicialitza les taules. En local i a les previsualitzacions sense credencials es consulta l’API pública. Les fitxes, la meteorologia i les webcams es desen juntes a resort_snapshots. Els camps que falten conserven la darrera lectura. Es desa un part diari per estació durant dos anys a snow_history i el resultat de cada sincronització durant 90 dies a sync_logs. La CDN pot reutilitzar les dades durant cinc minuts. Les consultes dels visitants no inicien cap extracció.

[Express a Vercel](https://vercel.com/docs/frameworks/backend/express)

### Webcams

Cada sincronització comprova les imatges de les galeries de cada estació. La tasca descodifica les captures, descarta els duplicats exactes dins de l’estació i separa les galeries dels enllaços a càmeres individuals. Les panoràmiques de Roundshot fan servir la miniatura del visor. Per als enllaços temporals d’Infonieve es prioritza la captura horària persistent de la mateixa càmera. Les webcams mostren la data i l’hora de captura o, si falten, les de desament. Les imatges continuen allotjades a les fonts originals.

Per renovar només les càmeres, selecciona **Actions → Refresh station data → Run workflow → Refresh only the webcam galleries**. Aquesta opció conserva les dades i dates dels parts i les previsions. El registre mostra els recomptes i les incidències per estació. La llista resumida usa `GET /api/resorts?zone=totes&view=list` i les fitxes carreguen les càmeres amb `GET /api/resorts/:slug`.

Per a les imatges sense data que canvien de contingut amb el mateix URL, el navegador utilitza una versió basada en els bytes de la captura. Si la font rebutja la versió, torna a provar l’URL original. L’hora de comprovació de la galeria no garanteix que el proveïdor hagi renovat totes les captures.
