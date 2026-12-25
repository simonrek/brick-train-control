# Brick train control

Zaženi svoja vlaka iz kock, pozabi nanju in ju samo glej, ali pa posezi vmes z roko, ko te zgodba potrebuje. Enega ali dva vlaka vodiš s strani na svojem Macu. Progo lahko opazuje navadna spletna kamera, zato se vlaka sama ustavita na postaji, počakata drug drugega in zapiskata tam, kjer želiš.

[English](README.md)

![Samodejno: proga s točkami, kot jo vidi kamera](docs/automatic-sl.png)

*Posneto z navideznima vlakoma in narisano sliko kamere.*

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

## Kaj potrebuješ

- Mac z Bluetoothom.
- Vlak z enoto Bluetooth z dvema priključkoma (številka 88009) in njenim motorjem za vlak (88011). Luči (88005) niso obvezne.
- [uv](https://docs.astral.sh/uv/getting-started/installation/), ki sam namesti edino potrebno knjižnico za Python ([bleak](https://github.com/hbldh/bleak), za Bluetooth).
- Za samodejno vožnjo: spletno kamero, ki vidi vsaj del proge.

Narejeno in uporabljano na macOS z brskalnikom Chrome. Na Windows in Linuxu še ne deluje, ker za zvok in budnost računalnika uporablja programe, ki jih ima samo Mac.

## Zagon

1. Prenesi datoteke:

   ```bash
   git clone https://github.com/simonrek/brick-train-control.git
   ```

2. V tej mapi dvoklikni **Start train.command**. Stran se odpre na http://localhost:8017. macOS prvič vpraša, ali sme Terminal uporabljati Bluetooth: dovoli mu.
3. Na vsakem vlaku pritisni zeleni gumb. Prvi, ki se sploh kdaj poveže, postane vlak 1 in to tudi ostane.
4. Za konec v oknu Terminala pritisni Ctrl-C. Vlaka zavreta in program se konča.

Če namesto tega preneseš ZIP, macOS morda ne bo hotel odpreti datoteke. Dovoli jo v System Settings, Privacy & Security.

## Prva samodejna vožnja

1. Izberi **Samodejno** in vklopi kamero.
2. Povleci rumeno progo čez svojo ali pritisni **Poišči jo z vožnjo**, da jo pokaže vlak.
3. Klikni progo tam, kjer naj se nekaj zgodi, in izberi, kaj. Če se želiš igrati zraven, dodaj signal kjer koli na sliki.
4. Če imaš dva vlaka, vsakemu izberi barvo.
5. Pritisni **Zaženi**.

**Kako deluje ta aplikacija** v meniju desno zgoraj so kratka navodila za vse, ki ostanejo odprta, medtem ko preizkušaš. Razlago dobiš tudi, če z miško greš na gumb ali na **?**.

Ostani v bližini vlakov: to je ljubiteljski projekt in izgubljena povezava ali zakrita kamera ga lahko še vedno preseneti. **Ustavi** vlaka postopoma ustavi, drugi pritisk zavre takoj, zeleni gumb na vlaku pa deluje vedno.

## Zgradba

Opis datotek, dodajanje jezikov in podobni projekti so v [angleškem opisu](README.md#how-it-is-built).

## Licenca

Aplikacija je brezplačna in odprtokodna, za vse: uporabljaj, spreminjaj in deli. Pogoje določa licenca [MIT](LICENSE). Posnetki v mapi `sounds/` ohranijo svoje licence (CC0, CC BY 3.0 in CC BY 4.0); glej [vire](CREDITS.md).

To je delo ljubitelja, narejeno za igro. Noben izdelovalec igrač ga ni naredil, ga ne sponzorira in ne podpira.
