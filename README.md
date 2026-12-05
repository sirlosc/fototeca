# Fototeca

**di Antonio Fulciniti**

Fototeca è un archivio per le foto e i video che hai sul PC. Tutto resta sul tuo computer: niente cloud, niente account.

- Trova e raggruppa i **volti**, così dai un nome alle persone una volta sola
- Riconosce gli **animali** (cane, gatto, cavallo…)
- **Cerca le foto per descrizione** ("tramonto al mare", "torta di compleanno")
- Trova **doppioni** e **raffiche**, mostra le foto su una **mappa**
- Ordina gli originali in **cartelle per persona e per anno**
- Importa dalla **scheda della fotocamera**
- Condivide su **WhatsApp**

## Installazione (Windows)

1. Vai su [Releases](https://github.com/sirlosc/fototeca/releases/latest) e scarica `Fototeca-Setup-x.y.z.exe`.
2. Aprilo. Windows può mostrare "PC protetto da Windows": premi **Ulteriori informazioni** → **Esegui comunque** (l'installer non è firmato digitalmente).
3. Al primo avvio indica le cartelle delle foto e premi **Scansiona**.

Gli aggiornamenti arrivano da soli: Fototeca li scarica in sottofondo e ti chiede di riavviare.

## Per chi sviluppa

```
npm install
npm start          # apre Fototeca in prova
```

Per pubblicare una nuova versione: aumenta `version` in `package.json`, poi crea il tag corrispondente (es. `v1.0.1`) e fai push. GitHub Actions costruisce l'installer e lo pubblica nelle Releases.

## Licenza

Fototeca è software libero: GNU Affero General Public License v3.0 o successiva (vedi `LICENSE`).

I modelli inclusi hanno le loro licenze:

| Componente | Uso | Licenza |
|---|---|---|
| InsightFace SCRFD + ArcFace | volti | **solo uso non commerciale** |
| Ultralytics YOLOv8 / YOLOv8-cls | animali | AGPL-3.0 |
| OpenAI CLIP ViT-B/32 | ricerca per descrizione | MIT |
| CLIP multilingue (sentence-transformers) | testo in italiano | Apache-2.0 |
| ONNX Runtime Web | esecuzione dei modelli | MIT |
| GeoNames | nomi dei luoghi | CC BY 4.0 |
| Electron | app per Windows | MIT |

Per via dei modelli InsightFace, Fototeca nel suo insieme non va usata a scopo commerciale.
