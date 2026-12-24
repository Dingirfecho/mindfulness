# Cómo publicar Scientific Mindfulness

Las dos apps salen de la misma web (`apps/web`) y llevan todo adentro. Los números de versión están en `apps/app/package.json`; el número de build sube solo en cada envío.

- Id de la app: `com.vajrakula.mindfulness`. **No se puede cambiar después del primer envío.** Si quieres otro, es ahora.
- Nombre en las tiendas: `Scientific Mindfulness`. Nombre bajo el ícono: `Sci Mindful` en iPhone (Apple rechaza `Mindfulness` porque ya está tomado) y `Mindfulness` en Android.

## Antes de la primera vez

1. **Política de privacidad.** Ya está publicada: https://mindfulness.vajrakula.com/store/privacy.html. También está enlazada dentro de la app.
2. **Crear la app en cada tienda.**
   - App Store Connect: Apps, botón +, con el id de arriba. Si el id no aparece en la lista, regístralo antes en developer.apple.com, en Identifiers.
   - Play Console: Crear app.
3. **Cargar las claves en este repositorio**, desde la Mac y en la carpeta del repo. Las de Apple y la cuenta de servicio de Google pueden ser las mismas que usas para 108 Pujas, pero GitHub las guarda por repositorio y hay que cargarlas otra vez.

   | Secret | Cómo |
   |---|---|
   | `APPLE_APP_STORE`, `APPLE_KEY_ID`, `APPLE_ISSUER_ID`, `APPLE_TEAM_ID` | `bash scripts/cargar-claves-apple.sh AuthKey_XXXX.p8` |
   | `ANDROID_KEYSTORE`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` | `bash scripts/crear-clave-android.sh`, una sola vez |
   | `GOOGLE_PLAY_STORE` | a mano, en Settings, Secrets and variables, Actions. La cuenta de servicio necesita permiso sobre esta app en Play Console |

## Enviar una versión

En GitHub: Actions, **Publicar apps**, Run workflow.

- **iPhone:** llega a TestFlight. Pruébala ahí y después envíala a revisión desde App Store Connect.
- **Si las Mac de GitHub se demoran:** en tu Mac, con Xcode, `bash scripts/enviar-iphone.sh ~/Downloads/AuthKey_XXXX.p8` compila, firma y sube a TestFlight. La clave de API necesita rol Admin para firmar. Con rol App Manager solo puede subir: en ese caso firma con el certificado de `~/Developer/claves-apple-distribucion`.
- **Android, la primera vez:** desmarca *Subir a Google Play*, descarga `android-aab` al pie de la ejecución y súbelo a mano en Prueba interna. Desde la segunda vez se sube solo.
- Si la cuenta de Play es **personal y creada después del 13 de noviembre de 2023**, Google exige una prueba cerrada con al menos 12 personas durante 14 días seguidos antes de publicar ([regla de Google](https://support.google.com/googleplay/android-developer/answer/14151465)).

## Cuando una app ya esté en la tienda

La página principal (`index.html`, en https://mindfulness.vajrakula.com/) muestra los botones de Google Play y App Store como "próximamente". Para activarlos, pega la dirección de cada tienda en `STORES`, dentro de ese archivo.

## Qué poner en las fichas

| Campo | Dónde está |
|---|---|
| Textos en los seis idiomas | `store/texts/` |
| Capturas de iPhone (6,9"), iPad (13") y Android | `store/screenshots/<idioma>/` |
| Ícono y banner de Google Play | `store/play-icon-512.png`, `store/play-banner-1024x500.png` |

Todas las respuestas de los formularios, campo por campo, están en `store/FICHAS.md`.

## Probar sin las tiendas

Cada pull request compila las dos apps (**Compilar**, en Actions). Al pie de la ejecución queda `mindfulness-prueba-android`, un `.apk` que se instala directo en un teléfono Android.

En la Mac, con Node 24, Xcode y Android Studio:

    cd apps/app
    npm install
    npm run ios       # o: npm run android
