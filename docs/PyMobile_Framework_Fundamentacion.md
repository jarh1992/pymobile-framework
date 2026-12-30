# PyMobile Framework

## Visión, requisitos y propuesta de arquitectura

**Documento de fundamentación del proyecto**\
**Fecha:** 29 de diciembre de 2026\
**Estado:** Propuesta inicial de arquitectura

------------------------------------------------------------------------

## 1. Propósito

Desarrollar un framework de código abierto o reutilizable, basado
principalmente en Python, que permita crear aplicaciones móviles
híbridas para **Android e iOS** usando interfaces web (HTML, CSS,
JavaScript y Bootstrap), pero que se compilen e instalen como
aplicaciones móviles autónomas.

El objetivo no es crear aplicaciones que sean simples envolturas de
páginas web alojadas en Internet. Las aplicaciones generadas deben poder
funcionar localmente, sin depender de un servidor externo ni de una
conexión a Internet para sus funciones esenciales.

Nombre provisional: **PyMobile Framework**. El nombre puede cambiarse
posteriormente.

## 2. Principios fundamentales

1.  **Multiplataforma:** generar aplicaciones para Android e iOS desde
    una base de código compartida en la mayor medida posible.
2.  **Python como lenguaje principal:** la lógica de negocio y los
    servicios de aplicación deben poder desarrollarse en Python.
3.  **Interfaz web local:** utilizar HTML, CSS y JavaScript, con soporte
    para Bootstrap.
4.  **Compilación e instalación:** producir paquetes instalables
    (APK/AAB para Android y el flujo de compilación correspondiente para
    iOS).
5.  **Funcionamiento sin conexión:** las funciones esenciales deben
    funcionar sin Internet.
6.  **Autonomía:** no exigir un servidor, hosting o backend externo para
    que una aplicación básica funcione.
7.  **Integración nativa:** permitir el acceso controlado a capacidades
    del dispositivo, como cámara, archivos, ubicación y notificaciones.
8.  **Conectividad opcional:** permitir integrar APIs y servicios
    remotos cuando la aplicación lo requiera, sin hacerlos obligatorios.
9.  **Modularidad:** que los desarrolladores incorporen únicamente los
    módulos que necesiten.
10. **Mantenibilidad:** ofrecer una estructura consistente,
    documentación, pruebas y herramientas de desarrollo.

## 3. Arquitectura conceptual

La aplicación instalada debe contener los recursos necesarios para
operar localmente:

``` text
Aplicación compilada (APK / aplicación iOS)
│
├── Contenedor móvil / WebView
│   ├── HTML local
│   ├── CSS local
│   ├── JavaScript local
│   └── Bootstrap local
│
├── Puente entre la interfaz y Python
│
├── Runtime Python integrado
│   ├── Lógica de negocio
│   ├── Servicios internos
│   ├── Autenticación local
│   └── Acceso a datos
│
├── Almacenamiento local
│   ├── SQLite
│   └── Archivos y preferencias
│
└── Adaptadores de funciones nativas
    ├── Cámara
    ├── Ubicación
    ├── Archivos
    └── Notificaciones locales
```

Los servicios remotos ---por ejemplo, una API alojada en Internet---
serán integraciones opcionales y estarán separados de los servicios
locales.

## 4. Tecnologías consideradas

  -----------------------------------------------------------------------
  Área                    Tecnología o            Función
                          alternativa             
  ----------------------- ----------------------- -----------------------
  Interfaz móvil          WebView                 Mostrar la interfaz web
                                                  local

  UI                      HTML, CSS y JavaScript  Construcción de
                                                  pantallas

  Componentes visuales    Bootstrap 5             Diseño adaptable y
                                                  componentes

  Contenedor móvil        Capacitor u otra        Integración y
                          solución compatible     compilación móvil

  Lógica local            Python                  Reglas y servicios de
                                                  la aplicación

  Runtime Python          Debe evaluarse por      Ejecutar Python dentro
                          plataforma              de la app

  Persistencia            SQLite                  Base de datos local

  Backend de desarrollo   Django                  Herramientas y
  opcional                                        servicios durante
                                                  desarrollo o para
                                                  despliegues conectados

  API opcional            Django REST Framework   Exponer o consumir
                                                  servicios REST

  Notificaciones remotas  Firebase Cloud          Push cuando haya
                          Messaging / APNs, según conectividad y
                          plataforma              configuración de
                                                  servicio

  Android                 Android SDK y           Generación y firma de
                          herramientas de         paquetes
                          compilación             

  iOS                     Xcode y herramientas de Compilación, firma y
                          Apple                   distribución
  -----------------------------------------------------------------------

### 4.1. Aclaración sobre Django

Django **no debe ser un requisito de ejecución de las aplicaciones
móviles autónomas**. Django es un framework web de servidor; no se debe
asumir que puede ejecutarse dentro de la aplicación móvil como si fuera
una biblioteca Python ordinaria.

Puede utilizarse para:

-   Desarrollar un backend remoto opcional.
-   Crear servicios REST.
-   Gestionar usuarios y sincronización cuando exista conectividad.
-   Proporcionar herramientas administrativas para soluciones
    conectadas.

La aplicación móvil debe poder operar sin Django ni un servidor externo.
Para ello, PyMobile necesita un runtime Python integrado y una
arquitectura local.

### 4.2. Aclaración sobre PyWebView

PyWebView fue la primera opción considerada, pero no debe asumirse como
la base móvil definitiva. Su idoneidad y soporte real en Android e iOS
deben verificarse antes de adoptarlo. Capacitor es una alternativa para
el contenedor WebView y los plugins nativos, pero **no ejecuta por sí
solo código Python**.

La arquitectura debe resolver explícitamente el puente entre JavaScript
y el runtime Python. No basta con cargar una página web dentro de una
WebView.

## 5. Módulos previstos

### 5.1. `core`

-   Configuración general.
-   Ciclo de vida de la aplicación.
-   Gestión de módulos y dependencias.
-   Registro de servicios.
-   Manejo centralizado de errores y eventos.

### 5.2. `ui`

-   Carga de HTML local.
-   Integración con Bootstrap.
-   Plantillas y componentes reutilizables.
-   Diseño adaptable a distintos tamaños de pantalla.
-   Comunicación entre la interfaz JavaScript y Python.

### 5.3. `runtime`

-   Inicialización del runtime Python integrado.
-   Ejecución de lógica Python local.
-   Gestión de tareas y ciclo de vida.
-   Puente seguro entre la WebView y Python.

### 5.4. `authentication`

-   Registro e inicio de sesión local.
-   Cierre de sesión.
-   Gestión de perfiles y roles.
-   Almacenamiento seguro de credenciales o verificadores.
-   Protección de sesiones y datos locales.

La autenticación local permite controlar el acceso en el dispositivo,
pero no equivale por sí sola a verificar una identidad en un servidor.
La sincronización o autenticación centralizada, si se necesita, será un
módulo remoto opcional.

### 5.5. `database`

-   SQLite integrado.
-   Creación y migración de esquemas.
-   Consultas y transacciones.
-   Repositorios y modelos.
-   Copias de seguridad y exportación cuando la plataforma lo permita.

### 5.6. `api`

-   Cliente HTTP para consumir APIs externas.
-   Gestión de errores, tiempos de espera y reintentos.
-   Serialización JSON.
-   Autenticación para servicios remotos.
-   Cola de operaciones pendientes y sincronización cuando vuelva la
    conectividad.

### 5.7. `notifications`

-   Notificaciones locales programadas.
-   Gestión de permisos.
-   Integración opcional con notificaciones push.
-   Configuración específica de Android e iOS.

Las notificaciones push normalmente dependen de servicios de plataforma
y conectividad; las notificaciones locales deben poder funcionar sin
Internet.

### 5.8. `device`

-   Cámara.
-   Ubicación/GPS.
-   Sistema de archivos y selección de documentos.
-   Información y capacidades del dispositivo.
-   Permisos y restricciones de privacidad.

Cada capacidad debe implementarse mediante adaptadores por plataforma y
solicitar permisos cuando corresponda.

### 5.9. `build`

-   Configuración de compilación.
-   Preparación de recursos web.
-   Integración del runtime Python.
-   Generación de proyectos Android e iOS.
-   Firma y empaquetado.
-   Perfiles de desarrollo y producción.

La compilación iOS requiere herramientas de Apple, normalmente Xcode en
macOS, y los certificados/perfiles correspondientes. No debe prometerse
una compilación iOS local desde cualquier sistema operativo.

### 5.10. `cli`

Interfaz de línea de comandos para facilitar el uso del framework.
Comandos previstos:

``` bash
pymobile create mi_app
pymobile run android
pymobile run ios
pymobile build android
pymobile build ios
pymobile test
```

Los nombres y opciones definitivos se establecerán durante la
implementación.

## 6. Requisitos de funcionamiento offline

Una aplicación generada con PyMobile debe poder abrirse y ejecutar sus
funciones esenciales sin conexión.

  ------------------------------------------------------------------------
  Funcionalidad                         Sin Internet Observaciones
  --------------------- ---------------------------- ---------------------
  Interfaz y navegación                           Sí Recursos empaquetados
  local                                              en la aplicación

  Bootstrap y estilos                             Sí Archivos incluidos
                                                     localmente; no
                                                     depender de CDN

  Lógica de negocio                               Sí Runtime integrado
  Python                                             

  SQLite                                          Sí Base de datos local

  Autenticación local                             Sí Validación en el
                                                     dispositivo

  Cámara                            Sí, con permisos Depende del hardware
                                                     y permisos

  Archivos locales                  Sí, con permisos Sujeto a las reglas
                                                     de cada sistema

  Ubicación                             Parcialmente GPS puede funcionar
                                                     sin Internet;
                                                     disponibilidad y
                                                     precisión varían

  Notificaciones                                  Sí Sujeto a permisos y
  locales                                            políticas del sistema

  APIs externas                                   No Requieren
                                                     conectividad y
                                                     servicio disponible

  Sincronización remota            No en ese momento Puede encolarse para
                                                     más tarde

  Notificaciones push                Generalmente no Dependen de
                                                     conectividad e
                                                     infraestructura push
  ------------------------------------------------------------------------

El framework debe facilitar un enfoque **offline-first**: guardar
primero los datos localmente, marcar cambios pendientes y sincronizarlos
cuando vuelva la conexión, si la aplicación incorpora esa función.

## 7. Seguridad

-   No almacenar contraseñas en texto plano.
-   Usar mecanismos de hash de contraseñas adecuados para autenticación
    local.
-   Guardar tokens y secretos mediante almacenamiento seguro del sistema
    operativo cuando sea posible.
-   No incluir claves privadas o secretos de servidor dentro del paquete
    móvil.
-   Validar los datos recibidos desde JavaScript antes de procesarlos en
    Python.
-   Restringir el puente JavaScript-Python a métodos explícitamente
    autorizados.
-   Aplicar controles de permisos y manejo seguro de archivos.
-   Proteger las comunicaciones remotas mediante HTTPS.
-   Considerar cifrado de datos locales cuando el riesgo y los
    requisitos de la aplicación lo justifiquen.

## 8. Requisitos de desarrollo y calidad

El framework deberá incluir:

-   Estructura de proyecto reproducible.
-   Documentación de instalación y uso.
-   Ejemplos funcionales.
-   Pruebas unitarias para módulos Python.
-   Pruebas de integración del puente JavaScript-Python.
-   Pruebas en dispositivos o emuladores Android e iOS.
-   Verificación del funcionamiento en modo avión.
-   Registro de errores y diagnóstico.
-   Gestión clara de dependencias y versiones.
-   Automatización de tareas de desarrollo y compilación cuando sea
    viable.

## 9. Estructura de proyecto propuesta

Ejemplo conceptual de una aplicación creada con el framework:

``` text
mi_app/
├── app.py
├── pymobile.toml
├── requirements.txt
├── backend/
│   ├── __init__.py
│   ├── services/
│   └── models/
├── web/
│   ├── index.html
│   ├── assets/
│   │   ├── css/
│   │   ├── js/
│   │   └── bootstrap/
│   └── pages/
├── data/
│   └── (datos locales en tiempo de ejecución)
├── tests/
├── android/
└── ios/
```

La estructura definitiva dependerá de cómo se integre el runtime Python
y de los requisitos de cada plataforma.

## 10. Plan de implementación

### Fase 1 --- Prueba de viabilidad técnica

-   Seleccionar y probar el runtime Python para Android e iOS.
-   Seleccionar el contenedor WebView.
-   Construir un puente JavaScript-Python mínimo.
-   Comprobar que una app compilada funciona sin Internet.
-   Confirmar el flujo real de compilación para ambas plataformas.

**Criterio de salida:** una aplicación mínima instalada en Android y una
prueba equivalente en iOS pueden mostrar una interfaz local y ejecutar
una función Python local sin servidor externo.

### Fase 2 --- Núcleo del framework

-   Crear la estructura base.
-   Implementar configuración, ciclo de vida y registro de módulos.
-   Incorporar la CLI inicial.
-   Definir el contrato del puente entre JavaScript y Python.

### Fase 3 --- Interfaz y persistencia

-   Integrar Bootstrap localmente.
-   Implementar SQLite.
-   Crear componentes y plantillas reutilizables.
-   Añadir gestión de archivos locales.

### Fase 4 --- Autenticación y seguridad

-   Implementar autenticación local.
-   Gestionar sesiones y perfiles.
-   Incorporar almacenamiento seguro y controles del puente.

### Fase 5 --- Capacidades del dispositivo

-   Cámara.
-   Ubicación.
-   Notificaciones locales.
-   Permisos y adaptadores Android/iOS.

### Fase 6 --- Conectividad opcional

-   Cliente REST.
-   Integración opcional con Django REST Framework u otros backends.
-   Sincronización de datos.
-   Notificaciones push.

### Fase 7 --- Compilación, pruebas y documentación

-   Automatizar builds.
-   Probar en dispositivos reales.
-   Verificar funcionamiento offline.
-   Documentar instalación, desarrollo y distribución.

## 11. Decisiones técnicas pendientes

Antes de consolidar la arquitectura, se deben investigar y validar:

1.  Qué runtime Python ofrece la integración más viable y mantenible
    para Android e iOS.
2.  Cómo empaquetar dependencias Python y extensiones nativas para cada
    plataforma.
3.  Qué solución WebView permite un puente seguro y estable con Python.
4.  Cómo se administrará el ciclo de vida del proceso Python en segundo
    plano y al suspender/reanudar la aplicación.
5.  Qué limitaciones impone iOS a procesos locales, almacenamiento y
    ejecución.
6.  Cómo se integrarán los plugins nativos de Capacitor ---si se elige
    Capacitor--- con el runtime Python.
7.  Qué herramientas y entornos se requieren para compilar, firmar y
    distribuir cada plataforma.

Estas decisiones no deben resolverse por suposición. Deben comprobarse
mediante prototipos en dispositivos o emuladores.

## 12. Criterio de éxito del proyecto

PyMobile se considerará viable cuando un desarrollador pueda crear con
sus herramientas una aplicación que:

-   Use Python para su lógica de negocio.
-   Presente una interfaz HTML/CSS/JavaScript con Bootstrap.
-   Se compile e instale en Android y iOS.
-   Ejecute su lógica y persista información localmente.
-   No requiera un servidor externo para sus funciones esenciales.
-   Continúe funcionando sin Internet.
-   Pueda acceder a funciones nativas mediante módulos autorizados.
-   Pueda conectarse opcionalmente a APIs y servicios remotos.

## 13. Principio rector

**PyMobile debe generar aplicaciones móviles autónomas, no páginas web
empaquetadas.**

La WebView será la capa de presentación; Python será el motor de lógica
local; SQLite proporcionará persistencia; y los servicios remotos serán
opcionales. La compatibilidad real con Android e iOS dependerá de
validar primero el runtime Python y el puente nativo en ambas
plataformas.

------------------------------------------------------------------------

# Anexo — Análisis crítico y mejoras propuestas

> Este anexo fue añadido como revisión del planteamiento original. No
> modifica las secciones anteriores; las complementa, señala riesgos y
> propone decisiones más concretas. Donde un punto del documento original
> queda ahora mejor informado, se indica explícitamente.

## 14. Hallazgo que cambia el punto de partida: Python ya corre en móvil de forma oficial

El documento original (secciones 4.2 y 11) trata el runtime Python en
Android/iOS como una incógnita mayor que debe resolverse por prototipos.
Eso sigue siendo buena práctica, pero hoy el punto de partida es mejor de
lo que sugiere el texto:

- **CPython tiene soporte oficial para iOS y Android desde Python 3.13**
  (iOS por [PEP 730](https://peps.python.org/pep-0730/), Android por
  [PEP 738](https://discuss.python.org/t/pep-738-adding-android-as-a-supported-platform/40975)).
  Ambas plataformas son hoy *tier 3* en el árbol oficial de CPython, y
  `pip`/PyPI admiten *wheels* de iOS y Android.
- Esto significa que **no hay que portar Python**: el trabajo real es de
  **empaquetado, puente e integración nativa**, no de hacer que Python
  "exista" en el dispositivo.

**Implicación para el proyecto:** la pregunta ya no es *"¿se puede ejecutar
Python en el móvil?"* (la respuesta es sí), sino *"¿qué mecanismo de
empaquetado y qué puente conviene, dados el tamaño de app, el arranque en
frío, las políticas de tienda y el mantenimiento?"*. El resto de este
anexo se centra en eso.

## 15. Decisión estratégica #1: construir vs. adoptar

El planteamiento original asume que PyMobile será un framework nuevo
construido casi desde cero. Antes de invertir en eso, conviene evaluar
soluciones existentes que ya resuelven buena parte del problema, porque la
diferencia en coste y riesgo es enorme. PyMobile puede terminar siendo una
**capa de conveniencia (plantillas, CLI, convenciones) sobre una de estas
bases**, en lugar de un runtime propio.

### 15.1. Comparativa de enfoques para ejecutar Python en el dispositivo

  ------------------------------------------------------------------------
  Enfoque          Plataformas   Encaja con UI   Notas clave
                                 web (HTML/JS)
  ---------------- ------------- --------------- -------------------------
  **Pyodide /      Android e     Sí, de forma    CPython compilado a
  WASM** (Python   iOS (mismo    natural: Python WebAssembly; corre dentro
  dentro de la     binario WASM) vive dentro de  del motor JS de la
  WebView)                       la propia       WebView. Un mismo
                                 WebView         artefacto sirve a ambas
                                                 plataformas. Requiere
                                                 empaquetar runtime y
                                                 paquetes localmente para
                                                 offline. Solo paquetes
                                                 puros o precompilados a
                                                 WASM. El acceso nativo va
                                                 por el puente JS /
                                                 plugins, no por Python.

  **Chaquopy**     Solo Android  Sí, vía puente  Plugin Gradle maduro.
  (CPython                       Java ↔ WebView  v17 admite Python
  nativo en                                      3.10–3.14. Atención: Play
  Android)                                       exige páginas de 16 KB
                                                 desde el 1-nov-2025, lo
                                                 que obliga a v17 + Python
                                                 3.13+. No cubre iOS.

  **BeeWare /      Android e     Parcial: su UI  Usa el soporte oficial de
  Briefcase**      iOS           nativa es Toga, Python; empaqueta y firma
                                 no HTML. Se     para ambas tiendas. Buena
                                 puede usar solo base de empaquetado aun
                                 su empaquetado  si no se adopta su UI.
                                 + una WebView

  **python-for-    Principalmen- Posible, pero   Base histórica (Kivy).
  android /        te Android (y menos directo   Menos alineado con un
  Kivy**           iOS vía       con UI          enfoque HTML/WebView +
                   kivy-ios)     HTML/Bootstrap  Bootstrap.

  **CPython        Android e     Sí, con puente  Máximo control, máximo
  embebido         iOS           propio          coste: requiere código C
  manual** (JNI /                                vía JNI en Android y
  C)                                             integración Apple en iOS.
                                                 Solo si lo anterior no
                                                 alcanza.
  ------------------------------------------------------------------------

### 15.2. Recomendación: evaluar primero el enfoque Pyodide / WASM

El documento original describe una arquitectura con *tres* piezas difíciles
de coordinar: WebView + un proceso/runtime Python nativo + un puente entre
ambos (secciones 3 y 4.2). El enfoque **Pyodide/WASM colapsa esas tres
piezas en una**, y por eso encaja especialmente bien con los principios ya
declarados (UI web local, multiplataforma, offline):

- Python corre **dentro de la WebView** (como WebAssembly), de modo que
  "la interfaz" y "el motor de lógica" comparten el mismo entorno. No hace
  falta un proceso Python nativo separado ni gestionar su ciclo de vida en
  segundo plano (lo que el documento marcaba como decisión pendiente #4).
- **Un único artefacto** sirve a Android e iOS, reduciendo la divergencia
  entre plataformas.
- El acceso a cámara, GPS, archivos y notificaciones se obtiene por los
  **plugins nativos (p. ej. de Capacitor) a través del puente JS**, que ya
  estaba previsto. Python no necesita hablar directamente con el hardware.
- Existe **precedente real**: ya se han publicado apps en la App Store que
  usan Pyodide como runtime embebido.

**Contrapartidas que deben prototiparse (criterios de descarte):**

1. **Tamaño:** el runtime WASM + biblioteca estándar + paquetes añaden
   decenas de MB al bundle. Hay que medir el tamaño final.
2. **Arranque en frío:** inicializar Pyodide tiene latencia. Debe medirse
   en gama media/baja y, si hace falta, precargarse con pantalla de inicio.
3. **Paquetes:** solo funcionan paquetes Python puros o precompilados a
   WASM. Si la app necesita una dependencia nativa sin build WASM, este
   enfoque no sirve y habría que ir a Chaquopy (Android) + CPython iOS.
4. **Rendimiento de cómputo:** WASM es más lento que CPython nativo para
   cargas intensivas; para lógica de negocio típica suele bastar.

**Enfoque alternativo** (si Pyodide se descarta por lo anterior): CPython
nativo con **Chaquopy en Android** y el **soporte oficial de Python 3.13+
en iOS** (o Briefcase para empaquetar), ambos detrás de un puente JS común.
Es más potente pero duplica la ruta por plataforma.

## 16. Riesgos y temas no cubiertos por el documento original

### 16.1. Políticas de las tiendas (crítico, decidir temprano)

- **Apple, directriz 2.5.2:** una app **no puede descargar ni ejecutar
  código que cambie sus funciones tras la revisión**. Un intérprete y su
  código **empaquetados dentro del binario** se consideran, en general,
  aceptables; el problema aparece cuando se **descarga** código ejecutable.
  Conviene verificar el texto vigente en
  [developer.apple.com](https://developer.apple.com/app-store/review/guidelines/).
- **Consecuencia directa para PyMobile:** toda la lógica Python debe viajar
  **dentro del paquete**. Las actualizaciones "over-the-air" de lógica
  Python (ver 16.2) chocan con esta regla y deben tratarse con cautela.
- **Google Play, páginas de 16 KB:** desde el **1 de noviembre de 2025** se
  exige compatibilidad con páginas de 16 KB; si se usa Chaquopy, obliga a
  **v17 + Python 3.13 o superior**. Debe fijarse como requisito mínimo.

### 16.2. Actualizaciones de la app (OTA) — vacío del documento

El documento no aborda cómo se actualizará una app ya instalada. Es una
decisión de arquitectura, no un detalle:

- Actualizar **assets web** (HTML/CSS/JS) sin pasar por la tienda suele ser
  tolerado; actualizar **código ejecutable** (incluida lógica Python) choca
  con la directriz 2.5.2 de Apple.
- **Recomendación:** diseñar para que la vía normal de actualización sea la
  tienda; cualquier mecanismo OTA debe limitarse a datos/contenido y
  documentarse como riesgo de cumplimiento.

### 16.3. El contrato del puente JS ↔ Python — formalizarlo

La sección 5.3 menciona un "puente seguro", pero conviene elevarlo a
**contrato explícito y versionado**, porque es el punto de fallo central:

- **Asíncrono por defecto:** toda llamada JS→Python debe devolver una
  promesa; nunca bloquear el hilo de UI.
- **Serialización:** definir que solo cruzan datos JSON-serializables, con
  límites de tamaño y validación de esquema en ambos lados.
- **Superficie mínima:** exponer una lista blanca de métodos (ya previsto en
  seguridad) y **versionar el contrato** para evitar romper apps al
  actualizar el framework.
- **Errores:** formato único de error que cruce el puente (código, mensaje,
  detalle), con correlación de peticiones.

### 16.4. Endurecimiento de la WebView (ampliar la sección 7)

- Aplicar una **Content-Security-Policy** estricta que impida cargar
  recursos remotos (coherente con "no depender de CDN").
- Deshabilitar navegación a orígenes externos dentro de la WebView.
- Servir los assets locales por un esquema controlado por la app, no por
  `file://` abierto.
- Fijar el almacenamiento seguro por SO (Keychain en iOS, Keystore en
  Android) para tokens, tal como ya pide el documento.

### 16.5. Temas ausentes que conviene incorporar al alcance

- **Internacionalización (i18n) y accesibilidad (a11y):** la UI web debe
  nacer con soporte de idiomas y etiquetas accesibles; es caro de añadir
  después.
- **Observabilidad offline:** registro de errores y diagnóstico que
  funcionen sin red y se puedan exportar/enviar luego (coherente con
  offline-first); telemetría siempre **opt-in** por privacidad.
- **Versionado de esquema de datos:** migraciones de SQLite con número de
  versión y estrategia de actualización, más allá de "crear y migrar".
- **Rendimiento objetivo:** fijar metas medibles (tamaño de app, tiempo de
  arranque en frío en un dispositivo de gama media) como parte del criterio
  de éxito de la sección 12.

### 16.6. Gobernanza del proyecto (al ser "código abierto o reutilizable")

El documento declara el objetivo de ser abierto pero no fija lo mínimo:

- **Licencia desde el día uno** (p. ej. MIT o Apache-2.0; Apache-2.0 añade
  concesión de patentes). Afecta a cómo otros pueden reutilizarlo.
- **Versionado semántico (SemVer)** del framework y del contrato del puente.
- **Guías de contribución, plantillas de issues/PR y hoja de ruta pública.**
- **Política de compatibilidad** entre versiones del framework y apps
  generadas.

### 16.7. CI/CD móvil (reforzar la sección 8)

- La compilación/firma de **iOS requiere macOS** (runners macOS en el CI,
  p. ej. GitHub Actions); conviene decidirlo pronto porque condiciona coste
  y flujo.
- Pruebas automatizadas en **emuladores/simuladores** para cada PR y, al
  menos periódicamente, en **dispositivos reales** (granja de dispositivos).
- Verificación automatizada del **modo avión** (ya pedida como objetivo) en
  el pipeline, no solo manual.

## 17. Reordenamiento sugerido del plan (Fase 1 como "go / no-go")

El plan original es razonable, pero la Fase 1 debería convertirse en una
**prueba de viabilidad con criterios de descarte explícitos**, decididos
antes de construir el núcleo:

1. Prototipar **una** app con el enfoque recomendado (Pyodide/WASM) que:
   abra offline, ejecute una función Python local, lea un dato de SQLite y
   use **un** plugin nativo (p. ej. cámara) a través del puente.
2. **Medir y anotar:** tamaño final del paquete, tiempo de arranque en frío
   (dispositivo gama media), y comportamiento al suspender/reanudar.
3. **Validar tienda:** confirmar que el empaquetado cumple 2.5.2 (Apple) y
   16 KB (Play) **antes** de invertir en el resto de módulos.
4. Si algún criterio falla (tamaño/arranque/paquetes nativos), repetir con
   el enfoque alternativo (Chaquopy + CPython iOS) **antes** de la Fase 2.

Solo tras superar estos criterios tiene sentido construir el núcleo
(Fase 2) y lo demás, ya con una base técnica probada y no supuesta —
coherente con el principio rector de la sección 13.

### Fuentes de los datos técnicos añadidos

- [PEP 730 — Soporte de iOS en CPython](https://peps.python.org/pep-0730/)
- [PEP 738 — Soporte de Android en CPython](https://discuss.python.org/t/pep-738-adding-android-as-a-supported-platform/40975)
- [Using Python on Android (docs oficiales)](https://docs.python.org/3.15/using/android.html)
- [Pyodide (CPython a WebAssembly)](https://github.com/pyodide/pyodide)
- [PyScript — ejecución offline de Pyodide](https://docs.pyscript.net/2026.1.1/user-guide/offline)
- [App Review Guidelines de Apple (2.5.2)](https://developer.apple.com/app-store/review/guidelines/)
- [BeeWare — estado y hoja de ruta](https://beeware.org/)

------------------------------------------------------------------------

**Fin del documento.**
