# Cómo publicar Scientific Mindfulness

Las dos apps salen de la misma web (`apps/web`) y llevan todo adentro. Los números de versión están en `apps/app/package.json`; el número de build sube solo en cada envío.

- Id de la app: `com.vajrakula.mindfulness`. **No se puede cambiar después del primer envío.** Si quieres otro, es ahora.
- Nombre en las tiendas: `Scientific Mindfulness`. Nombre bajo el ícono: `Mindfulness`.

## Antes de la primera vez

1. **Política de privacidad.** Las dos tiendas piden una dirección web pública. El texto está en `store/privacy.html`: cambia `CONTACT_EMAIL` (aparece dos veces) y súbelo a un sitio tuyo.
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
- **Android, la primera vez:** desmarca *Subir a Google Play*, descarga `android-aab` al pie de la ejecución y súbelo a mano en Prueba interna. Desde la segunda vez se sube solo.
- Si la cuenta de Play es **personal y creada después del 13 de noviembre de 2023**, Google exige una prueba cerrada con al menos 12 personas durante 14 días seguidos antes de publicar ([regla de Google](https://support.google.com/googleplay/android-developer/answer/14151465)).

## Cuando una app ya esté en la tienda

La página principal (`index.html`, en https://dingirfecho.github.io/mindfulness/) muestra los botones de Google Play y App Store como "próximamente". Para activarlos, pega la dirección de cada tienda en `STORES`, dentro de ese archivo.

## Qué poner en las fichas

| Campo | Dónde está |
|---|---|
| Textos en los seis idiomas | `store/texts/` |
| Capturas de iPhone (6,9"), iPad (13") y Android | `store/screenshots/<idioma>/` |
| Ícono y banner de Google Play | `store/play-icon-512.png`, `store/play-banner-1024x500.png` |

Respuestas para los formularios, según lo que hace la app:

- Datos: no recoge ni comparte ninguno.
- Publicidad, compras y cuenta de usuario: no tiene.
- Contenido: sin violencia, sexo, apuestas ni drogas. El diario es privado, no hay contenido público de usuarios.
- Categoría: Salud y bienestar (Health & Fitness).
- Declaración de salud de Google Play: relajación y manejo del estrés. No es un dispositivo médico.

## Probar sin las tiendas

Cada pull request compila las dos apps (**Compilar**, en Actions). Al pie de la ejecución queda `mindfulness-prueba-android`, un `.apk` que se instala directo en un teléfono Android.

En la Mac, con Node 24, Xcode y Android Studio:

    cd apps/app
    npm install
    npm run ios       # o: npm run android
