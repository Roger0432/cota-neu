// One full ski day, without equipment, insurance or a reusable card.
// A pair holds the lowest and highest published rates for the same product.
export type Fare = number | [number, number]

export interface DayPass {
    adult: Fare
    youth?: Fare
    child?: Fare
    senior?: Fare
    currency?: 'EUR' | 'CHF'
    pricing?: 'from' | 'high' | 'reference'
    area?: string
    note?: string
    nordic?: boolean
    counterOnly?: boolean
    withTrain?: number
    url: string
    source?: string
}

export const passSeason = '2026–27'

const astunCandanchu: DayPass = {
    adult: 54.5, child: 46.5, senior: 46.5,
    area: 'Astún i Candanchú',
    note: 'Preu en línia. A taquilla el forfet d’adult costa 59,50\u00a0€.',
    url: 'https://tienda.astuncandanchu.com/',
    source: 'https://astun.com/forfaits/',
}

const skiArlberg: DayPass = {
    adult: 85, youth: 78, child: 51, senior: 78, pricing: 'high',
    area: 'Ski Arlberg',
    url: 'https://www.skiarlberg.at/en/tickets-season-times/webshop',
    source: 'https://www.skiarlberg.at/en/tickets-season-times/prices-tickets-winter',
}

const oberstdorf: DayPass = {
    adult: 72.9, youth: 56.1, child: 31.3,
    area: 'Oberstdorf Kleinwalsertal',
    url: 'https://www.ok-bergbahnen.com/shop/#TraminoAnhang639676',
    source: 'https://www.ok-bergbahnen.com/info-service/preise-tickets/winterpreise/',
}

const cents = new Intl.NumberFormat('ca-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function amount(value: number) {
    return Number.isInteger(value) ? String(value) : cents.format(value)
}

export function formatFare(pass: DayPass, fare = pass.adult) {
    const price = Array.isArray(fare) ? fare.map(amount).join('–') : amount(fare)
    const prefix = pass.pricing === 'from' ? 'Des de ' : ''
    return prefix + price + '\u00a0' + (pass.currency === 'CHF' ? 'CHF' : '€')
}

export function formatComparisonFare(pass: DayPass) {
    return Array.isArray(pass.adult)
        ? formatFare({ ...pass, pricing: 'from' }, pass.adult[0])
        : formatFare(pass)
}

export const dayPasses: Partial<Record<string, DayPass>> = {
    // Catalunya
    'baqueira-beret': {
        adult: 74, child: 49, pricing: 'reference',
        note: 'La recàrrega es fa amb la BaqueiraTICKET.',
        url: 'https://www.baqueira.es/recarga-baqueiraticket/select-product',
        source: 'https://esqui.aralleida.cat/estacions/baqueira-beret-esqui-alpi/',
    },
    'la-molina': {
        adult: [44.5, 49], youth: [38, 41.5], child: [33, 36], senior: [33, 36],
        note: 'Preus en línia. A taquilla s’hi afegeixen 3\u00a0€.',
        url: 'https://ecommerce.pirineu365.cat/ca/Products/Tickets/Date/521/60/2144',
        source: 'https://pirineu365.cat/lamolina/estacio/tarifes/',
    },
    masella: {
        adult: 53, youth: 47, child: 43,
        note: 'A taquilla el forfet d’adult costa 56\u00a0€. El primer suport costa 2\u00a0€.',
        url: 'https://masella.axess.shop/ca/Tickets#pg1001',
        source: 'https://www.masella.com/ca/paginas/forfets_masella',
    },
    'boi-taull': {
        adult: 49, youth: 41.5, child: 36, senior: 36,
        note: 'Preu en línia. A taquilla s’hi afegeixen 3\u00a0€.',
        url: 'https://ecommerce.pirineu365.cat/ca/Products/Tickets/Quantity/521/245/12031',
        source: 'https://pirineu365.cat/boitaull/estacio/tarifes/',
    },
    espot: {
        adult: 39, youth: 32.5, child: 28.5, senior: 28.5,
        note: 'Preu en línia. A taquilla s’hi afegeixen 3\u00a0€.',
        url: 'https://ecommerce.pirineu365.cat/ca/Products/Tickets/Quantity/521/74/7249',
        source: 'https://pirineu365.cat/espotesqui/estacio/tarifes/',
    },
    'port-aine': {
        adult: [44, 48], youth: [37, 40.5], child: [32.5, 35.5], senior: [32.5, 35.5],
        note: 'Cal comprar el forfet en línia abans d’arribar a l’estació.',
        url: 'https://ecommerce.pirineu365.cat/ca/Products/Tickets/Date/521/613/7286',
        source: 'https://pirineu365.cat/portaine/estacio/tarifes/',
    },
    vallter: {
        adult: 35, youth: 30, child: 26.5, senior: 26.5, pricing: 'high',
        note: 'En temporada alta cal comprar el forfet abans d’arribar a l’estació.',
        url: 'https://ecommerce.pirineu365.cat/ca/Products/Tickets/Date/521/174/5018',
        source: 'https://pirineu365.cat/vallter/estacio/tarifes/',
    },
    'vall-de-nuria': {
        adult: 23.5, child: 17.5, senior: 17.5,
        withTrain: 41,
        area: 'Sense cremallera',
        note: 'El paquet en línia inclou el cremallera d’anada i tornada des de Queralbs. El preu per infant és de 31\u00a0€.',
        url: 'https://vol.valldenuria.cat/ca/Products/Tickets/Calendar/521/453/6459',
        source: 'https://pirineu365.cat/valldenuria/estacio/tarifes/',
    },
    'port-del-comte': {
        adult: [39, 45.5], child: [31, 38.5],
        counterOnly: true,
        note: 'Preus de temporada baixa i alta.',
        url: 'https://portdelcomte.net/tarifes-generals/',
    },
    tavascan: {
        adult: 17.5, child: 9, senior: 9,
        nordic: true,
        url: 'https://tavascan.axess.shop/ca/Products/Tickets/',
        source: 'https://www.totnordic.com/venda-de-forfets-i-tarifes/',
    },

    // Andorra
    grandvalira: {
        adult: 72, youth: 61, child: 47, pricing: 'reference',
        url: 'https://www.grandvalira.com/es/forfait/dia',
        source: 'https://www.skiresort.com/en/ski-resort/grandvalira-pas-de-la-casa-grau-roig-soldeu-el-tarter-canillo-encamp/',
    },
    'ordino-arcalis': {
        adult: 51, youth: 45, child: 42, pricing: 'reference',
        url: 'https://assistant.ordinoarcalis.com/ca/oa/assistant/forfait?step=seleccionfecha',
        source: 'https://www.skiresort.com/en/ski-resort/ordino-arcalis/',
    },
    'pal-arinsal': {
        adult: 55, youth: 48.5, child: 43, pricing: 'reference',
        url: 'https://assistant.palarinsal.com/ca/pa/assistant/forfait?step=seleccionfecha',
        source: 'https://www.skiresort.com/en/ski-resort/pal-arinsal-la-massana/',
    },

    // Aragó
    astun: astunCandanchu,
    candanchu: astunCandanchu,
    cerler: {
        adult: 50.1, child: 39.9, senior: 39.9, pricing: 'from',
        url: 'https://www.aramon.com/cerler/comprar-forfait-alquiler-cerler',
        source: 'https://www.aramon.com/cerler/tarifas-cerler.html',
    },
    formigal: {
        adult: 53.5, child: 42.9, senior: 42.9, pricing: 'from',
        area: 'Formigal i Panticosa',
        url: 'https://www.aramon.com/formigal-panticosa/comprar-forfait-alquiler-formigal-panticosa',
        source: 'https://www.aramon.com/formigal-panticosa/tarifas-formigal-panticosa.html',
    },
    panticosa: {
        adult: 45, child: 36.1, senior: 36.1, pricing: 'from',
        area: 'Sector de Panticosa',
        url: 'https://www.aramon.com/formigal-panticosa/comprar-forfait-alquiler-formigal-panticosa',
        source: 'https://www.aramon.com/formigal-panticosa/tarifas-formigal-panticosa.html',
    },

    // Navarra
    'larra-belagua': {
        adult: 12, child: 8, senior: 7,
        nordic: true,
        url: 'https://entradaslarrabelagua.nicdo.es/secured/selection/event/date?productId=10230354713942',
        source: 'https://www.esquilarrabelagua.com/entrada-de-dia',
    },
    abodi: {
        adult: 10, child: 6, pricing: 'reference',
        nordic: true,
        counterOnly: true,
        note: 'Consulta les condicions d’accés al centre de muntanya d’Irati-Abodi.',
        url: 'https://www.valledesalazar.com/turismo/esqui-de-fondo/',
        source: 'https://www.infonieve.es/espacio-nordico/irati-abodi/ficha-tecnica/',
    },

    // Pirineu francès
    'ax-3-domaines': {
        adult: 47.5, child: 41.5, senior: 41.5,
        url: 'https://www.ax.ski/fr/forfait-journee-ax',
    },
    'cambre-aze': {
        adult: 41, child: 38, senior: 38,
        area: 'Trio Pyrénées',
        note: 'El preu en línia inclou 2\u00a0€ de descompte.',
        url: 'https://skipass.trio-pyrenees.com/fr/forfait-ski/1-jour-trio-internet-8430/',
        source: 'https://www.trio-pyrenees.com/cambre-aze/forfaits-ski/',
    },
    cauterets: {
        adult: 46, child: 41,
        url: 'https://www.n-py.com/fr/cauterets/forfaits-ski',
    },
    'font-romeu': {
        adult: [37.1, 49.5], child: [31.9, 42.5], senior: [31.9, 42.5],
        note: 'La tarifa de primavera s’aplica a partir del 13 de març.',
        url: 'https://forfaits.altiservice.com/font-romeu-pyrenees-2000/forfait-journee-font-romeu/',
        source: 'https://www.altiservice.com/sites/default/files/2026-10/ALT_2026_FRP2K_Hiver_FICHE-TARIFS_FR_WEB-1.pdf',
    },
    gourette: {
        adult: 45, child: 39.5,
        url: 'https://www.n-py.com/fr/gourette/forfaits-ski',
    },
    'grand-tourmalet': {
        adult: 55, child: 50,
        url: 'https://www.n-py.com/fr/grand-tourmalet/forfaits-ski',
    },
    guzet: {
        adult: 38, child: 33.5, senior: 33.5,
        url: 'https://www.guzet.ski/fr/forfait-journee-guzet',
    },
    'la-pierre-saint-martin': {
        adult: 43.5, child: 38,
        url: 'https://www.n-py.com/fr/pierre-saint-martin/forfaits-ski',
    },
    'les-angles': {
        adult: 47, child: 42.5, senior: 44.5,
        url: 'https://forfait-ski.lesangles.com/fr/forfait-ski/1-jour-forfait-813',
        source: 'https://forfait-ski.lesangles.com/fr/tarifs-billetterie-hiver',
    },
    'luchon-superbagneres': {
        adult: 37.5, child: 37.5, senior: 19,
        note: 'Tarifa única dels 5 als 70 anys. Els menors de 5 anys paguen 11\u00a0€.',
        url: 'https://billetterie-superbagneres.hg-montagne.com/',
        source: 'https://www.haute-garonne-montagne.com/en/pyrenees-ski-pass-prices/',
    },
    'luz-ardiden': {
        adult: 44, child: 44,
        url: 'https://www.n-py.com/fr/luz-ardiden/forfaits-ski',
    },
    peyragudes: {
        adult: 51, child: 45,
        url: 'https://www.n-py.com/fr/peyragudes/forfaits-ski',
    },
    'porte-puymorens': {
        adult: 41, child: 38, senior: 38,
        area: 'Trio Pyrénées',
        note: 'El preu en línia inclou 2\u00a0€ de descompte.',
        url: 'https://skipass.trio-pyrenees.com/fr/forfait-ski/1-jour-trio-internet-8430/',
        source: 'https://www.trio-pyrenees.com/porte-puymorens/forfaits-ski/',
    },
    'piau-engaly': {
        adult: 45, child: 39.5,
        url: 'https://www.n-py.com/fr/piau-engaly/forfaits-ski',
    },
    'saint-lary': {
        adult: [41, 54.7], child: [36.5, 48.7], senior: [36.5, 48.7],
        note: 'La tarifa de final de temporada s’aplica a partir del 13 de març.',
        url: 'https://forfaits.altiservice.com/saint-lary/forfait-journee-saint-lary/',
        source: 'https://www.altiservice.com/sites/default/files/2026-09/ALT_2026_Saint-Lary_Hiver_Fiche-Tarifs_paysage_WEB.pdf',
    },

    // Alps francesos
    'alpe-huez': {
        adult: 68, child: 56.5, senior: 62, pricing: 'high',
        url: 'https://skipass.alpedhuez.com/hiver/forfait/forfait-ski/',
    },
    avoriaz: {
        adult: [43, 55], youth: [43, 51], child: [43, 44], senior: [43, 51],
        area: 'Avoriaz',
        url: 'https://www.skipass-avoriaz.com/fr/hiver/forfait/forfait-avoriaz-hiver',
        source: 'https://www.skipass-avoriaz.com/fr/hiver/tarifs',
    },
    chamonix: {
        adult: [49, 76.5], child: [41.7, 65], senior: [41.7, 65],
        area: 'Chamonix Le Pass',
        url: 'https://domaineschamonix.montblancnaturalresort.com/fr/billetterie/chamonix-lepass',
    },
    courchevel: {
        adult: 77, child: 63.1, pricing: 'high',
        area: 'Courchevel',
        url: 'https://www.skipasscourchevel.com/produit?short_name=COURCHEVEL&valcat=1DAYZE',
        source: 'https://www.skipasscourchevel.com/forfaits-courchevel',
    },
    'la-plagne': {
        adult: 72, child: 58, senior: 58, pricing: 'high',
        area: 'La Plagne',
        url: 'https://www.skipass-laplagne.com/fr/forfaits-journee',
        source: 'https://www.la-plagne.com/decouvrir-la-plagne/domaine-skiable/des-forfaits-pour-toutes-les-envies',
    },
    'les-arcs': {
        adult: 71, child: 57, pricing: 'high',
        area: 'Les Arcs i Peisey-Vallandry',
        url: 'https://www.lesarcs-peiseyvallandry.com/fr/forfaits_offre',
        source: 'https://www.skiresort.com/en/ski-resort/les-arcs-peisey-vallandry-paradiski/',
    },
    'les-deux-alpes': {
        adult: 68, youth: 63.5, child: 54.5, senior: 64, pricing: 'high',
        url: 'https://www.skipass-2alpes.com/fr/forfaits?filter=winter',
        source: 'https://www.skipass-2alpes.com/fr/tarifs',
    },
    meribel: {
        adult: 71.2, child: 58.3, pricing: 'high',
        area: 'Vall de Méribel',
        url: 'https://www.skipassmeribelmottaret.com/produit?short_name=VALLEE-DE-MERIBEL&valcat=1DAY',
        source: 'https://www.skipassmeribelmottaret.com/forfaits-meribel',
    },
    morzine: {
        adult: [42.5, 50], youth: [37.4, 44], child: [34, 40], senior: [40.8, 48],
        area: 'Morzine i Les Gets',
        url: 'https://www.ski-morzine.com/hiver/boutique/',
        source: 'https://www.ski-morzine.com/hiver/tarifs/tarifs-morzine-les-gets-hiver/',
    },
    'serre-chevalier': {
        adult: [54.5, 68], child: [44.5, 56], senior: [49.5, 62],
        note: 'La tarifa de primavera s’aplica del 27 de març al 4 d’abril.',
        url: 'https://www.serrechevalier-pass.com/fr/grille-tarifaire',
    },
    tignes: {
        adult: 70, child: 57, senior: 57, pricing: 'high',
        area: 'Tignes',
        url: 'https://www.skipass-tignes.com/',
        source: 'https://www.tignes.net/ski/forfaits-ski',
    },
    'val-isere': {
        adult: 78, child: 63, senior: 63, pricing: 'high',
        area: 'Tignes i Val d’Isère',
        url: 'https://www.valdisere.ski/fr/tarifs-forfait',
        source: 'https://www.tignes.net/ski/forfaits-ski',
    },
    'val-thorens': {
        adult: 73.5, child: 60.2, senior: 18.3, pricing: 'high',
        area: 'Val Thorens i Orelle',
        note: 'Tarifa infantil de 5 a 17 anys i sènior a partir dels 75.',
        url: 'https://ski.valthorens.com/tarifs-hiver/',
    },

    // Suïssa
    andermatt: {
        adult: 92, youth: 65, child: 46, currency: 'CHF', pricing: 'reference',
        area: 'Andermatt, Sedrun i Disentis',
        url: 'https://peak.ticketcorner.ch/en/andermatt-sedrun-disentis/ski-resort-13/ski-ticket',
        source: 'https://snow.myswitzerland.com/snow_reports/andermatt-oberalp-sedrun-111/',
    },
    'crans-montana': {
        adult: 94, youth: 73, child: 53, currency: 'CHF', pricing: 'reference',
        note: 'Tarifa de taquilla. El preu en línia varia segons el dia.',
        url: 'https://shop.mycma.ch/en/',
        source: 'https://www.mycma.ch/tarifs-hiver/',
    },
    'davos-klosters': {
        adult: 94, youth: 66, child: 38, currency: 'CHF',
        area: 'Forfet regional',
        url: 'https://www.davosklostersmountains.ch/en/mountains/webshop',
        source: 'https://www.davosklostersmountains.ch/en/mountains/winter/rates-tickets/ski-regional-tickets',
    },
    grindelwald: {
        adult: 79, currency: 'CHF', pricing: 'from',
        area: 'Jungfrau Ski Region',
        note: 'Els dissabtes, amb un forfet d’adult a preu complet, fins a tres infants de 6 a 15 anys esquien de franc.',
        url: 'https://www.jungfrau.ch/en-gb/jungfrau-ski-region/buy-skipass/',
    },
    laax: {
        adult: 59, youth: 39.5, child: 20.5, currency: 'CHF', pricing: 'from',
        area: 'Flims, Laax i Falera',
        url: 'https://shop.laax.com/en/products/ski-daytickets',
        source: 'https://snow.myswitzerland.com/snow_reports/laax-67/',
    },
    'saas-fee': {
        adult: 86, youth: 73, child: 44, currency: 'CHF',
        url: 'https://www.saas-fee.ch/en/ski-passes-1/skipasses',
        source: 'https://www.saas-fee.ch/en/winter-in-the-saas-valley/ski-pass-prices/saas-fee',
    },
    'st-moritz': {
        adult: 55, currency: 'CHF', pricing: 'from',
        area: 'Engadin St. Moritz',
        note: 'El preu varia segons la data i l’antelació de la compra. Consulta el calendari de la botiga.',
        url: 'https://booking.engadin.ch/de/skitickets/tages--und-mehrtageskarten',
        source: 'https://snow.myswitzerland.com/snow_reports/st-moritz-77/',
    },
    verbier: {
        adult: 86, youth: 73, child: 43, currency: 'CHF', pricing: 'reference',
        area: 'Verbier i La Tzoumaz',
        url: 'https://verbier4vallees.ch/en/online-shop/tickets/ski-passes-1-multi-day-passes_ticket_159334',
        source: 'https://verbier4vallees.ch/fr/informations-utiles/prix-des-forfaits-hiver',
    },
    zermatt: {
        adult: 89, currency: 'CHF', pricing: 'from',
        area: 'Zermatt',
        note: 'Descompte del 50 % de 9 a 15 anys i del 15 % de 16 a 19 anys. L’accés a Itàlia requereix el forfet internacional.',
        url: 'https://www.matterhornparadise.ch/en/book/tickets/ski-pass-winter',
    },

    // Itàlia
    'alta-badia': {
        adult: [75, 83], youth: [52, 58], child: [37, 42], senior: [67, 75],
        area: 'Alta Badia',
        note: 'Descompte del 5 % en línia amb un mínim de dos dies d’antelació.',
        url: 'https://shop.dolomitisuperski.com/home?idlang=en',
        source: 'https://www.dolomitisuperski.com/en/plan-and-book/skipassandprices',
    },
    bormio: {
        adult: 65, child: 33, senior: 62, pricing: 'high',
        area: 'Bormio',
        url: 'https://shop.bormioski.eu/',
        source: 'https://www.bormioski.eu/wp-content/uploads/2026/09/Tariffario-Bormio-Skipass-26-27_ITA.pdf',
    },
    'breuil-cervinia': {
        adult: 64, youth: 51, child: 45, senior: 56.5,
        area: 'Breuil-Cervinia i Valtournenche',
        url: 'https://shop.cervinoskiparadise.it/',
        source: 'https://drive.google.com/file/d/1mXQHehvBzR39FtN9t_5SFMKihn1bmam4/view',
    },
    'cortina-ampezzo': {
        adult: [76, 84], youth: [53, 59], child: [38, 42], senior: [68, 76],
        area: 'Cortina d’Ampezzo',
        note: 'Descompte del 5 % en línia amb un mínim de dos dies d’antelació.',
        url: 'https://shop.dolomitisuperski.com/home?idlang=en',
        source: 'https://www.dolomitisuperski.com/en/plan-and-book/skipassandprices',
    },
    courmayeur: {
        adult: 75, youth: 60, child: 53, senior: 66,
        area: 'Courmayeur',
        note: 'Els menors de 8 anys sense acompanyant paguen 19\u00a0€.',
        url: 'https://courmayeurmontblanc.skiperformance.com/en/winter/store#/en/winter/buy?skugroup_id=2537',
        source: 'https://www.courmayeur-montblanc.com/en/skipass-rates/daily-rates/',
    },
    livigno: {
        adult: [51.5, 74.5], youth: [44, 63], child: [25.5, 37], senior: [44, 63],
        url: 'https://shop.skipasslivigno.com/en/winter/store#/en/winter/buy?skugroup_id=2506',
        source: 'https://www.livigno.eu/skipass-online',
    },
    'madonna-campiglio': {
        adult: 59, pricing: 'from',
        area: 'SkiArea Campiglio',
        note: 'El preu en línia varia segons l’antelació de la compra. A taquilla, entre 75 i 89\u00a0€.',
        url: 'https://www.ski.it/it/skipass/acquista-skipass-online-pinzolo-campiglio-folgarida-marilleva',
        source: 'https://www.ski.it/it/skipass/listini',
    },
    sestriere: {
        adult: [52, 60], child: [49, 57], senior: [37.5, 43],
        area: 'Vialattea italiana',
        url: 'https://vialattea-webshop.axess.shop/it/Products/Tickets/',
        source: 'https://www.vialattea.it/wp-content/uploads/2026/07/Prezziario-ITA_3.pdf',
    },
    'val-gardena': {
        adult: [75, 83], youth: [53, 58], child: [38, 42], senior: [68, 75],
        area: 'Val Gardena i Alpe di Siusi',
        note: 'Descompte del 5 % en línia amb un mínim de dos dies d’antelació.',
        url: 'https://shop.dolomitisuperski.com/home?idlang=en',
        source: 'https://www.dolomitisuperski.com/en/plan-and-book/skipassandprices',
    },

    // Àustria
    ischgl: {
        adult: 83, child: 51, pricing: 'high',
        area: 'Silvretta',
        url: 'https://tickets.ischgl.com/en/winter/store#/en/winter/buy?skugroup_id=4136',
        source: 'https://www.ischgl.com/en/winter/operating-times-prices/skipass-prices-silvretta',
    },
    kitzbuhel: {
        adult: [69, 83], youth: [52, 62.5], child: [34.5, 41.5],
        area: 'KitzSki',
        url: 'https://www.kitzski.at/de/ticket-shop-kitzski.html',
        source: 'https://www.kitzski.at/media/preise-26-27-hp-de.pdf',
    },
    'lech-zurs': skiArlberg,
    mayrhofen: {
        adult: 82, youth: 65.5, child: 37,
        url: 'https://www.mayrhofen.at/de/mountopolis/winter/skipass',
        source: 'https://assets.contenthub.dev/390osprlshgj/ba31c4a09be469699c4e97bfbb2a751e/2026-27_Tarife%20Winter_DE.pdf',
    },
    'saalbach-hinterglemm': {
        adult: [74, 82], youth: [55.5, 61.5], child: [37, 41],
        area: 'Ski ALPIN CARD',
        url: 'https://tickets.saalbach.com/en/winter/store#/en/winter/buy?skugroup_id=4930&product_id=23451&bookable_y_n_a=a',
        source: 'https://www.schmitten.at/de/Tickets-Preise/Wintertickets',
    },
    solden: {
        adult: 86.5, youth: 69, child: 47.5, pricing: 'high',
        url: 'https://www.soelden.com/en/search-book/ski-mountain-lift-tickets',
        source: 'https://www.bergfex.com/soelden/preise/',
    },
    'st-anton-arlberg': skiArlberg,
    'zell-am-see': {
        adult: [74, 82], youth: [55.5, 61.5], child: [37, 41],
        area: 'Ski ALPIN CARD',
        url: 'https://tickets.schmitten.at/de/winter/store#/de/winter/buy?skugroup_id=3370&product_id=14951&bookable_y_n_a=a',
        source: 'https://www.schmitten.at/de/Tickets-Preise/Wintertickets',
    },

    // Alemanya
    fellhorn: oberstdorf,
    'garmisch-classic': {
        adult: 69, youth: 55, child: 34.5,
        note: 'Preu en línia. A taquilla el forfet d’adult costa 72\u00a0€.',
        url: 'https://zugspitze.skiperformance.com/en/winter/store#/en/winter/buy?skugroup_id=7454&product_id=14942&bookable_y_n_a=a',
        source: 'https://zugspitze.de/Downloads/Tarife/W2627_Preistafel%20Gesamt%C3%BCbersicht%20alle%20Gebiete_A4.pdf',
    },
    nebelhorn: oberstdorf,
    zugspitze: {
        adult: 70.5, youth: 56.5, child: 35.5,
        note: 'Preu en línia. A taquilla el forfet d’adult costa 78\u00a0€.',
        url: 'https://zugspitze.skiperformance.com/en/winter/store#/en/winter/buy?skugroup_id=7453&product_id=15028&bookable_y_n_a=a',
        source: 'https://zugspitze.de/Downloads/Tarife/W2627_Preistafel%20Gesamt%C3%BCbersicht%20alle%20Gebiete_A4.pdf',
    },

    // Eslovènia
    'kranjska-gora': {
        adult: 50, youth: 45, child: 31,
        url: 'https://ski-kranjska-gora.axess.shop/',
        source: 'https://www.ski-kranjska-gora.com/en/winter/price-list',
    },
    krvavec: {
        adult: 49, youth: 45, child: 31, senior: 45,
        url: 'https://skipass.krvavec.eu/',
        source: 'https://www.rtc-krvavec.si/assets/pdf/cenik-redni-od-11-12-26.pdf',
    },
    vogel: {
        adult: 49, youth: 42, child: 25, senior: 42,
        counterOnly: true,
        note: 'Inclou la pujada en telefèric.',
        url: 'https://vogel.si/en/price-list-winter1/',
        source: 'https://vogel.si/cenik-zima/',
    },

    // Liechtenstein
    malbun: {
        adult: 55, youth: 42, child: 30, senior: 42, currency: 'CHF',
        url: 'https://malbun.ticketcorner.ch/de/malbun-bergbahnen/skigebiet-40/skiticket',
        source: 'https://www.bergbahnen.li/winter/tickets-und-preise/alle-tarife',
    },
}
