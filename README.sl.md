# Brick train control

[![Različica](https://img.shields.io/github/v/release/simonrek/brick-train-control?label=razli%C4%8Dica&color=d6221c)](https://github.com/simonrek/brick-train-control/releases/latest)
[![Deluje na macOS, na Windows kot poskusna različica](https://img.shields.io/badge/deluje%20na-macOS%20%7C%20Windows%20%28poskusno%29-0a5cb0)](#kaj-potrebuješ)
[![Brezplačno, licenca MIT](https://img.shields.io/badge/brezpla%C4%8Dno-licenca%20MIT-1e8a3c)](LICENSE)
[![100 % na tvojem računalniku](https://img.shields.io/badge/zasebno-100%20%25%20lokalno-6f3fa0)](#kaj-zna)
[![Jezika: slovenščina in angleščina](https://img.shields.io/badge/jezika-SL%20%7C%20EN-e0a800)](README.md)

Zaženi svoja vlaka iz kock, pozabi nanju in ju samo glej, ali pa posezi vmes z roko, ko te zgodba potrebuje. Enega ali dva vlaka vodiš s strani na svojem računalniku. Progo lahko opazuje navadna spletna kamera, zato se vlaka sama ustavita na postaji, počakata drug drugega in zapiskata tam, kjer želiš.

**[Namestitev](#namestitev-v-5-korakih)** | **[Windows](#na-windows-poskusna-različica)** | **[Naj ti pomaga UI](#naj-ti-pomaga-umetna-inteligenca)** | **[Ne deluje](#če-kaj-ne-deluje)** | **[Kaj zna](#kaj-zna)** | **[English](README.md)**

![Vlak se ustavi na postaji, nato čaka, dokler je kocka na signalu za stop](docs/demo/preview.gif)

*Narisan prikaz. [Prenesi cel video](https://github.com/simonrek/brick-train-control/raw/main/docs/demo/brick-train-control.mp4): 34 sekund, z zvokom, v angleščini, 9 MB.*

![Samodejno: proga s točkami, kot jo vidi kamera](docs/automatic-sl.png)

*Posneto z navideznima vlakoma in narisano sliko kamere.*

## Kaj potrebuješ

- Mac z Bluetoothom. Ali računalnik z Windows 10 ali 11 in Bluetoothom: to je [poskusna različica](#na-windows-poskusna-različica). Na Linuxu še ne deluje.
- Vlak z enoto Bluetooth z dvema priključkoma (številka 88009) in njenim motorjem za vlak (88011). Luči (88005) niso obvezne.
- Katero koli spletno kamero, če želiš, da se vlak sam ustavi na pravih mestih. Brez nje lahko voziš po časovnici.

O programiranju ti ni treba vedeti ničesar.

## Namestitev v 5 korakih

Ti koraki so za Mac. Za računalnik z Windows glej [Na Windows](#na-windows-poskusna-različica).

1. **[Prenesi aplikacijo](https://github.com/simonrek/brick-train-control/archive/refs/heads/main.zip)**. V mapi Downloads (Prenosi) odpri datoteko ZIP in novo mapo premakni tja, kjer jo želiš imeti, na primer v Documents (Dokumenti).
2. **Dvoklikni `Start train.command`** v tej mapi. Prvič macOS sporoči, da datoteke ne more preveriti. Klikni **Done**, odpri **System Settings**, izberi **Privacy & Security**, se pomakni navzdol in klikni **Open Anyway**. To narediš samo enkrat.
3. **Odgovori na dve vprašanji.** Odpre se okno z besedilom, ki se imenuje Terminal. Če ponudi namestitev pomožnega programa *uv*, pritisni **y**. Če Mac vpraša, ali sme Terminal uporabljati Bluetooth, klikni **Allow**. Prvi zagon potrebuje internet in lahko traja nekaj minut.
4. **Počakaj na stran**, ki se odpre v brskalniku. Če se ne, pojdi na http://localhost:8017.
5. **Pritisni zeleni gumb** na vlaku. Ko na strani piše **Povezan**, lahko voziš.

Naslednjič samo dvoklikni `Start train.command` in pritisni zeleni gumb na vlaku. Takrat deluje tudi brez interneta.

Med igro naj okno Terminala ostane odprto. Za konec ga klikni in pritisni **Control-C**: vlaka zavreta in aplikacija se zapre.

## Na Windows (poskusna različica)

Stran in vse, kar zna, je enako kot na Macu. Preizkuse na Windows opravi z navideznim vlakom, kako gre s pravim, pa mi še nihče ni povedal. **Lahko si prvi:** ostani ob vlaku in [mi piši, kako je šlo](https://github.com/simonrek/brick-train-control/issues/new), tudi če je vse delovalo.

1. **[Prenesi aplikacijo](https://github.com/simonrek/brick-train-control/archive/refs/heads/main.zip)**. V mapi Prenosi (Downloads) z desno tipko klikni datoteko ZIP in izberi **Extract All** (Ekstrahiraj vse). Nova mapa naj ne bo v OneDrivu; lahko ostane kar v Prenosih.
2. **Vklopi Bluetooth** v nastavitvah Windows. Vlaka tam ne dodajaj, aplikacija ga najde sama.
3. **Dvoklikni `Start train.bat`** v novi mapi. Windows končnico *.bat* morda skrije: to je datoteka vrste *Windows Batch File*. Če se v modrem oknu izpiše, da je Windows zaščitil računalnik, klikni **More info** (Več informacij) in nato **Run anyway** (Vseeno zaženi).
4. **Pritisni y**, če ponudi namestitev pomožnega programa *uv*. Prvi zagon potrebuje internet in lahko traja nekaj minut. Nato se v brskalniku odpre stran. Če se ne, pojdi na http://127.0.0.1:8017.
5. **Pritisni zeleni gumb** na vlaku. Ko na strani piše **Povezan**, lahko voziš.

Med igro naj okno z besedilom ostane odprto. Za konec ga zapri: vlaka zavreta in aplikacija se zapre.

Ko mi pišeš, dodaj, kateri Windows in kateri računalnik imaš, ali se je vlak povezal, peljal, zavrl in ali so se slišali zvoki, ter kopiraj zadnje vrstice iz okna z besedilom.

## Naj ti pomaga umetna inteligenca

Bi rad, da te kdo vodi? Kopiraj to besedilo v pomočnika UI, na primer Claude, in vodil te bo korak za korakom:

```text
Pomagaj mi namestiti "Brick train control", brezplačno aplikacijo, ki z Maca ali računalnika z Windows vodi vlake iz kock:
https://github.com/simonrek/brick-train-control

Nisem tehnična oseba, zato prosim:
- Najprej preberi README.sl.md na tej strani. Če ga ne moreš odpreti, me prosi, naj ga prilepim sem.
- Vprašaj me, kateri računalnik in kateri vlak imam ter ali imam spletno kamero.
- Daj mi en majhen korak naenkrat, s preprostimi besedami, in počakaj, da povem, da je uspelo.
- Če lahko na mojem računalniku kaj narediš sam, povej, kaj želiš narediti, in počakaj na moj da.
- Datoteko za zagon naj dvokliknem jaz: "Start train.command" na Macu,
  "Start train.bat" na Windows. Če jo zaženeš ti, je Bluetooth lahko blokiran.
- Ne spreminjaj programske opreme v vlaku. Ne izklapljaj zaščite mojega računalnika,
  dovoli samo to eno datoteko za zagon.
- Če gre kaj narobe, me vprašaj, kaj piše v oknu z besedilom in na strani.

Končava, ko na strani piše "Povezan" in je moj vlak opravil prvo vožnjo.
```

## Prva samodejna vožnja

1. Izberi **Samodejno** in vklopi kamero.
2. Povleci rumeno progo čez svojo ali pritisni **Poišči jo z vožnjo**, da jo pokaže vlak.
3. Klikni progo tam, kjer naj se nekaj zgodi, in izberi, kaj. Če se želiš igrati zraven, dodaj signal kjer koli na sliki.
4. Če imaš dva vlaka, vsakemu izberi barvo.
5. Pritisni **Zaženi**.

**Kako deluje ta aplikacija** v meniju desno zgoraj so kratka navodila za vse, ki ostanejo odprta, medtem ko preizkušaš. Razlago dobiš tudi, če z miško greš na gumb ali na **?**.

Ostani v bližini vlakov: to je ljubiteljski projekt in izgubljena povezava ali zakrita kamera ga lahko še vedno preseneti. **Ustavi** vlaka postopoma ustavi, drugi pritisk zavre takoj, zeleni gumb na vlaku pa deluje vedno.

## Če kaj ne deluje

| Kaj vidiš | Kaj narediš |
| --- | --- |
| macOS noče odpreti datoteke | System Settings, Privacy & Security, pomakni se navzdol, **Open Anyway**. Gumb je tam približno eno uro po tem, ko datoteko poskusiš odpreti. |
| Windows ne odpre datoteke ali se okno takoj zapre | Z desno tipko klikni datoteko ZIP, izberi **Properties** (Lastnosti), označi **Unblock** (Odblokiraj), klikni **OK** in jo ekstrahiraj znova. |
| Stran se ne odpre | Poglej, ali je okno z besedilom še odprto. Če ni, znova dvoklikni datoteko za zagon. Nato pojdi na http://localhost:8017. |
| Vlak se ne poveže | Znova pritisni njegov zeleni gumb in ostani blizu. Zapri aplikacijo za vlak na telefonu ali tablici, ker se vlak pogovarja samo z enim naenkrat. Preveri baterije. |
| Vlaka še vedno ni | Mac: System Settings, Privacy & Security, Bluetooth: vklopi **Terminal** in znova zaženi aplikacijo. Windows: preveri, ali je Bluetooth vklopljen. Če je vlak tam na seznamu naprav Bluetooth, ga odstrani. |
| Ni slike kamere | Dovoli kamero, ko brskalnik vpraša. Mac: poglej tudi System Settings, Privacy & Security, Camera: tvoj brskalnik mora biti vklopljen. Windows: Settings, Privacy & security, Camera. |
| Kamera zgreši vlak | **Občutljivost** te točke premakni v desno ali točko povečaj. |

Še vedno ne gre? [Piši mi](https://github.com/simonrek/brick-train-control/issues/new), kaj vidiš, ali uporabi zgornje besedilo za UI.

## Kaj zna

- **Vlak ostane, kot je.** Deluje s programsko opremo, ki je že v vlaku, in brez senzorjev na progi.
- **Samodejno.** Na sliki kamere položi rumeno črto čez svojo progo in nanjo postavi točke: ustavi, upočasni, pospeši, predvajaj zvok, prižgi luč. Vlak se odzove, ko ga kamera vidi na točki, zato tovor, baterije in dolžina proge niso pomembni. Točka lahko deluje vsakič ali samo vsak drugi ali tretji mimohod.
- **Roke in kocke kot signali.** Na sliki klikni katero koli mesto, na progi ali ob njej. Dokler je tam tvoja roka ali rdeča kocka, vlaki stojijo; dokler je tam zelena, vozijo brez postankov. Ko jo umakneš, se vožnja nadaljuje. Signal lahko velja povsod ali samo za eno točko, na primer za postajo.
- **Vsaka točka po svoje.** Vsaka točka in vsak signal ima svojo velikost, občutljivost in to, kar išče: gibanje, eno barvo ali oboje.
- **Dva vlaka.** Kamera ju loči po barvi. Na skupni progi vlak počaka, da je pot pred njim prosta.
- **Ročno.** Nimaš kamere? Vožnjo sestavi na časovnici, s hišicami STOP in cestnimi prehodi na progi. Ravna se po časih kroga, ki jih izmeriš.
- **Pravi zvoki vlakov**, ki jih predvaja računalnik: piščali, troblje in zvonovi ter parna lokomotiva, težki dizel, mali dizel, električni vlak ali tramvaj, ki sledijo hitrosti.
- **Sneg** pozimi in božični način z lučkami in glasbo.
- **Tvoje postavitve.** Vse, kar določa vožnjo, shrani pod imenom in odpri kdaj drugič. Najdeš jih v meniju desno zgoraj.
- **Moja proga.** Preštej tirnice in dobiš dolžino, hitrost v km/h in kako hiter bi bil pravi vlak v tem merilu (1 : 38).
- **Za vse otroke.** Večje besedilo in barve, ki jih loči tudi barvno slepo oko.
- **Slovensko in angleško.** Jezik izbereš v meniju.
- **Zasebno.** Vse teče na tvojem računalniku. Slike kamere se nikoli ne shranijo in ne pošljejo.

![Ročno: vožnja na časovnici](docs/manual-sl.png)

## Zgradba

Narejeno in uporabljano na macOS z brskalnikom Chrome. Opis datotek, dodajanje jezikov in podobni projekti so v [angleškem opisu](README.md#how-it-is-built).

## Licenca

Aplikacija je brezplačna in odprtokodna, za vse: uporabljaj, spreminjaj in deli. Pogoje določa licenca [MIT](LICENSE). Posnetki v mapi `sounds/` ohranijo svoje licence (javna last, CC0, CC BY 3.0 in CC BY 4.0); glej [vire](CREDITS.md).

To je delo ljubitelja, narejeno za igro. Noben izdelovalec igrač ga ni naredil, ga ne sponzorira in ne podpira.
