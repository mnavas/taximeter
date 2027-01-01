"""The English of the public pages. site/build.py looks every Spanish text up here and stops if one is missing."""


def iso(d):
    return "-".join(reversed(d.split("/")))


PAIRS = {
    # Every page
    "Principal": "Main", "Taxímetro": "Taximeter", "Medir un viaje": "Measure a ride", "Tarifas": "Fares", "Cooperativas": "Companies",
    "Los valores son una referencia. El único cobro válido es el del taxímetro autorizado del taxi o la tarifa oficial de tu ciudad.": "These amounts are a reference. The only valid charge is the one on the taxi's authorised meter or your city's official fare.",
    "Tarifas y fuentes": "Fares and sources", "Código abierto (MIT)": "Open source (MIT)", "Privacidad de la app": "App privacy", "Escríbeme": "Write to me",
    # The calculator
    "Ciudad": "City", "Horario": "Hours", "Distancia": "Distance", "Tiempo detenido o en tráfico lento": "Time stopped or in slow traffic", "Medir un viaje de verdad": "Measure a real ride",
    "Fuente de 2025 o 2026": "Source from 2025 or 2026", "carrera mínima de día": "minimum fare by day", "carrera mínima": "minimum fare",
    # Home
    "¿Cuánto cuesta el taxi? Tarifas y taxímetro para comprobar tu viaje": "How much is a taxi? Fares and a meter to check your ride",
    "Calcula cuánto debería costar tu viaje en taxi con la tarifa de tu ciudad y su fuente, o mídelo con el GPS del teléfono. Gratis y sin instalar nada.": "Work out what your taxi ride should cost with your city's fare and its source, or measure it with your phone's GPS. Free, nothing to install.",
    "¿Cuánto debería": "How much should your taxi", "costar": "cost", "tu taxi?": "?",
    "Calcula el viaje con la tarifa de tu ciudad, o mídelo con el GPS de tu teléfono y compara lo que te cobran.": "Work out the ride with your city's fare, or measure it with your phone's GPS and compare it with what you're charged.",
    "Ver tarifas": "See the fares",
    "Tarifas por ciudad, con su fuente": "Fares by city, with their source",
    "Cada tarifa enlaza al documento o la noticia de donde sale y dice cuándo se revisó. Si no la pudimos confirmar, también lo dice.": "Each fare links to the document or news story it comes from and says when it was checked. If we couldn't confirm it, it says so too.",
    "Mide tu viaje": "Measure your ride",
    "Abre la página al subir y toca Empezar. Al llegar, compara lo que te cobraron con la referencia.": "Open the page when you get in and tap Start. When you arrive, compare what you were charged with the reference.",
    "1. Elige tu ciudad": "1. Choose your city",
    "Usa la hora de la ciudad para aplicar la tarifa de día o de noche. Si tu ciudad no está, escribe la tarifa.": "It uses the city's time to apply the day or night fare. If your city isn't there, type the fare.",
    "2. Deja la pantalla encendida": "2. Keep the screen on",
    "El navegador deja de medir si la apagas. La página la mantiene encendida cuando el teléfono lo permite.": "The browser stops measuring if you turn it off. The page keeps it on when the phone allows it.",
    "3. Compara": "3. Compare",
    "Escribe lo que te cobraron. Si hay diferencia, pregunta primero: puede ser un recargo o un precio acordado.": "Type what you were charged. If it's different, ask first: it may be a surcharge or an agreed price.",
    "Tu ubicación no sale del teléfono.": "Your location never leaves the phone.",
    "No hay cuentas, anuncios ni registro de viajes.": "There are no accounts, ads or records of your rides.",
    "Apps para Android": "Apps for Android", "Para conductores": "For drivers", "Para pasajeros": "For passengers",
    "Mide cada carrera con la tarifa de tu ciudad, anota tus gastos y tus kilómetros, y te dice cuánto te queda al final del mes. Funciona sin internet y sin pertenecer a ninguna central. No reemplaza al taxímetro homologado; lo acompaña.": "Measures each ride with your city's fare, keeps your expenses and kilometres, and tells you what you keep at the end of the month. It works without internet and without belonging to a company. It doesn't replace the approved meter; it goes alongside it.",
    "Descargar app de conductores": "Download the driver app",
    "Pide un taxi a tu cooperativa y recibe la placa, el nombre y un código para subir al taxi correcto. Solo sirve si tu cooperativa usa este sistema: escaneas su QR. Para medir un viaje no la necesitas.": "Request a taxi from your company and get the plate, the driver's name and a code to get into the right taxi. It only works if your company uses this system: you scan its QR. You don't need it to measure a ride.",
    "Descargar app de pasajeros": "Download the passenger app",
    "En español e inglés, gratis. Abre el archivo en tu teléfono y, si Android lo pide, permite instalar apps desde tu navegador. Android 7 o más nuevo. No están en Google Play ni para iPhone.": "In English and Spanish, free. Open the file on your phone and, if Android asks, allow installing apps from your browser. Android 7 or newer. They aren't on Google Play or for iPhone.",
    "Para cooperativas y empresas": "For taxi companies",
    "Un panel propio con mapa en vivo, pedidos, carreras y reportes por conductor. Sin comisión por carrera.": "Your own dashboard with a live map, requests, rides and reports by driver. No commission per ride.",
    "Ver el sistema para cooperativas": "See the system for companies",
    # Measure a ride
    "Medir un viaje en taxi con el GPS": "Measure a taxi ride with GPS",
    "Mide la distancia y la espera de tu viaje y compara el cobro con la tarifa de tu ciudad. Tu ubicación no sale del teléfono.": "Measure the distance and waiting of your ride and compare the charge with your city's fare. Your location never leaves the phone.",
    "Tarifa": "Fare", "Buscar mi ciudad con el GPS": "Find my city with GPS", "Arranque o banderazo": "Starting fare", "Cada kilómetro": "Each kilometre", "Cada minuto de espera": "Each minute of waiting", "Carrera mínima": "Minimum fare",
    "Empezar": "Start", "Deja la pantalla encendida durante el viaje. Tu ubicación no sale de este teléfono.": "Keep the screen on during the ride. Your location never leaves this phone.",
    "Tus viajes en este teléfono": "Your rides on this phone", "Borrar todos": "Delete all", "espera": "waiting", "tiempo": "time",
    "Este teléfono no deja mantener la pantalla encendida. Tócala de vez en cuando: si se apaga, la medición se detiene.": "This phone doesn't allow keeping the screen on. Touch it now and then: if it turns off, measuring stops.",
    "Terminar viaje": "End ride", "Es una referencia. Vale lo que marca el taxímetro autorizado.": "This is a reference. What counts is the authorised meter.",
    "Referencia del viaje": "Reference for the ride", "¿Cuánto te cobraron?": "How much were you charged?", "Escribe el valor": "Type the amount", "Compartir": "Share", "Medir otro viaje": "Measure another ride",
    "Para medir un viaje hace falta JavaScript.": "Measuring a ride needs JavaScript.",
    # Companies
    "Sistema para cooperativas y empresas de taxis, sin comisión por carrera": "A system for taxi companies, with no commission per ride",
    "Mapa en vivo, pedidos, taxímetro con tus tarifas y reportes por conductor, en tu propio servidor. Código abierto y sin comisión por carrera.": "Live map, requests, a meter with your fares and reports by driver, on your own server. Open source, with no commission per ride.",
    "Tu cooperativa, con su": "Your company, with its", "propia central": "own dispatch office",
    "Mapa en vivo, pedidos y cuentas por conductor. Los datos quedan en tu servidor y nadie se lleva una parte de cada carrera.": "Live map, requests and accounts by driver. The data stays on your server and nobody takes a cut of each ride.",
    "Pedir una demostración": "Ask for a demo", "Lo que ve la cooperativa": "What the company sees",
    "Pantallas reales del panel, con datos inventados.": "Real screens of the dashboard, with invented data.",
    "Reportes: total, efectivo, sin pagar y kilómetros, con una tabla por conductor": "Reports: total, cash, unpaid and kilometres, with a table by driver",
    "Cuánto cobró cada conductor y cada taxi, en los días que elijas. Se descarga para Excel.": "What each driver and each taxi took in, on the days you choose. Downloads for Excel.",
    "Mapa con tres taxis y su estado": "Map with three taxis and their status", "Qué taxis están libres, en carrera o sin señal.": "Which taxis are free, on a ride or without signal.",
    "Resumen del día con las carreras": "Summary of the day with its rides", "Las carreras de hoy, a medida que terminan.": "Today's rides, as they end.",
    "Cómo funciona una carrera": "How a ride works", "1. El pasajero pide": "1. The passenger requests",
    "Escanea el QR de tu cooperativa. Con la app pide el taxi; sin ella, ve tu número para llamar. Nunca ve el mapa de tus unidades.": "They scan your company's QR. With the app they request the taxi; without it, they see your number to call. They never see the map of your taxis.",
    "2. Un conductor acepta": "2. A driver accepts",
    "Dice en cuántos minutos llega. El pasajero recibe placa, nombre, auto y un código para confirmar que subió al taxi correcto.": "They say how many minutes they'll take. The passenger gets the plate, name, car and a code to confirm they got into the right taxi.",
    "3. La carrera se mide": "3. The ride is measured", "Con las tarifas que tú pones. Sigue midiendo sin internet y se envía cuando vuelve la señal.": "With the fares you set. It keeps measuring without internet and is sent when the signal comes back.",
    "4. Queda registrada": "4. It's recorded",
    "Efectivo, QR o sin pagar, con distancia, espera y ruta. El dinero va directo al conductor o a la cooperativa: Taximeter no lo toca.": "Cash, QR or unpaid, with distance, waiting and route. The money goes straight to the driver or the company: Taximeter never touches it.",
    "Lo que conviene saber antes": "Worth knowing first", "No reemplaza al taxímetro homologado": "It doesn't replace the approved meter",
    "En Ecuador ese equipo es obligatorio y su valor es el que se cobra. Este sistema despacha, registra y da una referencia.": "In Ecuador that device is compulsory and its amount is the one charged. This system dispatches, records and gives a reference.",
    "y": "and", "Las apps se descargan aquí": "Download the apps here", "App de conductores": "Driver app", "app de pasajeros": "passenger app", ", para Android. No están en Google Play.": ", for Android. They aren't on Google Play.",
    "Es un proyecto pequeño": "It's a small project", "Lo hace una persona. Busco pocas cooperativas para empezar y acompañarlas bien.": "One person makes it. I'm looking for a few companies to start with and look after well.",
    "Cuánto cuesta": "What it costs", "El servidor es gratis": "The server is free",
    "y de código abierto (MIT): lo puedes instalar por tu cuenta. Si prefieres que lo instale y lo cuide, escríbeme con el número de taxis y la ciudad. Nunca se cobra comisión por carrera.": "and open source (MIT): you can install it yourself. If you'd rather I install it and look after it, write to me with the number of taxis and the city. There's never a commission per ride.",
    "Instalarlo por mi cuenta": "Install it myself", "Instálalo en Windows, Mac o Linux": "Install it on Windows, Mac or Linux", "Es gratis. Elige tu computadora.": "It's free. Choose your computer.",
    "Instala": "Install", "y ábrelo una vez.": "and open it once.", "Descargar para Windows": "Download for Windows", "Haz clic derecho en el archivo, elige": "Right-click the file, choose", "Extraer todo": "Extract All",
    "y deja la carpeta donde se pueda quedar.": "and leave the folder somewhere it can stay.", "En la carpeta, haz doble clic en": "In the folder, double-click",
    "y responde sus preguntas. Si Windows dice que protegió tu PC, elige": "and answer its questions. If Windows says it protected your PC, choose", "Más información": "More info", "y luego": "and then", "Ejecutar de todas formas": "Run anyway",
    "Abre": "Open", "(pulsa ⌘ Espacio y escribe su nombre), pega esto y pulsa Intro:": "(press ⌘ Space and type its name), paste this and press Enter:", "Copiado": "Copied", "Copiar": "Copy",
    "En una terminal (ofrece instalar Docker):": "In a terminal (it offers to install Docker):",
    "Así lo pruebas en una computadora de la oficina, con los teléfonos en la misma red WiFi. Para el trabajo diario, los taxis necesitan una dirección en internet: lo explica la": "This is how you try it on an office computer, with the phones on the same WiFi. For daily work the taxis need an address on the internet: see the",
    "guía de instalación (en inglés)": "installation guide", "Después, en Windows:": "Afterwards, on Windows:", "abre la carpeta, haz clic en su barra de direcciones, escribe": "open the folder, click its address bar, type",
    "y pulsa Intro. En la ventana que se abre, escribe": "and press Enter. In the window that opens, type", "para iniciar (te muestra la dirección que debes abrir),": "to start it (it shows the address to open),", "para detener o": "to stop it or",
    "para actualizar. Si reinicias la computadora, basta con abrir Docker Desktop: el servidor vuelve solo, salvo que lo hayas detenido.": "to update it. If you restart the computer, opening Docker Desktop is enough: the server comes back by itself, unless you had stopped it.",
    "Guía rápida para la central": "Quick guide for the dispatch office (in Spanish)", "Documentación completa (en inglés)": "Full documentation",
    # Fares
    "Tarifas de taxi por ciudad, con su fuente": "Taxi fares by city, with their source", "Tarifas de taxi por ciudad": "Taxi fares by city", "¿Falta tu ciudad o cambió una tarifa?": "Is your city missing, or has a fare changed?",
    "Mándame el enlace a la ordenanza, el decreto o la noticia. Sin una fuente no publico la tarifa, porque alguien la va a usar para reclamar un cobro.": "Send me the link to the ordinance, the decree or the news story. Without a source I don't publish a fare, because someone will use it to dispute a charge.",
    "Enviar una tarifa": "Send a fare", "Descargar los datos (JSON)": "Download the data (JSON)",
    "Taxi en": "Taxi in", "Valor": "Amount", "Día": "Day", "Noche": "Night", "Noche o domingo": "Night or Sunday", "Todo el día": "All day", "Arranque": "Starting fare", "Kilómetro": "Kilometre", "Minuto de espera": "Minute of waiting", "Recargo": "Surcharge",
    "Fuente:": "Source:", "Avisar de un error": "Report a mistake", "Tarifa sin confirmar.": "Unconfirmed fare.",
    # Privacy
    "Privacidad de la app Taximeter Conductor": "Privacy of the Taximeter Driver app", "Qué guarda la app Taximeter Conductor, dónde queda y cómo borrarlo.": "What the Taximeter Driver app keeps, where it stays and how to delete it.",
    "Privacidad de la app del conductor": "Privacy of the driver app", "Vigente desde el 31 de diciembre de 2026. Responsable de la app: Mario Navas,": "In force since 31 December 2026. Responsible for the app: Mario Navas,", "por correo": "by email",
    "Si trabajas por tu cuenta": "If you work on your own",
    "Tus carreras, gastos, kilómetros, nombre y placa se guardan solo en tu teléfono. La app no los envía a nadie. No hay cuenta, anuncios ni seguimiento. Para tener las tarifas al día, la app descarga de este sitio un archivo público con las tarifas; es una descarga común, sin datos tuyos ni de tus carreras. Si compartes tu mes, tú eliges a quién.": "Your rides, expenses, kilometres, name and plate are kept only on your phone. The app sends them to nobody. There is no account, no ads and no tracking. To keep the fares up to date, the app downloads a public file with the fares from this site; it's an ordinary download, with no data about you or your rides. If you share your month, you choose with whom.",
    "Si trabajas con una cooperativa o empresa": "If you work with a taxi company",
    "Cuando escaneas su código, la app envía al servidor de esa cooperativa tu ubicación mientras estás en servicio, vas a recoger a alguien o llevas a un pasajero. También envía cada carrera: ruta, distancia, tiempo, valor y forma de pago. Esa cooperativa guarda los datos y decide cuánto tiempo.": "Once you scan its code, the app sends your location to that company's server while you're on duty, going to pick someone up or carrying a passenger. It also sends each ride: route, distance, time, amount and way of paying. That company keeps the data and decides for how long.",
    "Ubicación con la pantalla apagada": "Location with the screen off",
    "La app usa tu ubicación para medir la carrera y tus kilómetros sin pasajero. Empieza cuando tú inicias el turno o la carrera y sigue con la pantalla apagada o con otra app abierta. Mientras lo hace ves una notificación. Se detiene cuando terminas.": "The app uses your location to measure the ride and your kilometres without a passenger. It starts when you start the shift or the ride and goes on with the screen off or another app open. While it does, you see a notification. It stops when you finish.",
    "Cámara y notificaciones": "Camera and notifications",
    "La cámara solo lee el código de tu cooperativa; no guarda fotos. Las notificaciones avisan de pedidos y muestran que el taxímetro sigue en marcha.": "The camera only reads your company's code; it keeps no photos. Notifications tell you about requests and show that the meter is still running.",
    "Cómo borrar tus datos": "How to delete your data",
    "Puedes borrar cada anotación en “Mi cuaderno”. Al borrar los datos de la app en los ajustes de Android se borra todo lo que hay en el teléfono. Si Android hace copias de seguridad en tu cuenta de Google, esa copia se borra desde tu cuenta. Para los datos enviados a una cooperativa, pídeselo a ella.": "You can delete each entry in “My notebook”. Clearing the app's data in Android's settings deletes everything on the phone. If Android makes backups in your Google account, that copy is deleted from your account. For data sent to a company, ask the company.",
}



def place(s):
    for es, en in {"Ciudad de México": "Mexico City", "México": "Mexico"}.items():
        s = s.replace(es, en)
    return s


RULES = [
    (r"De (\d{4}), sin confirmar", r"From \1, not confirmed"),
    (r"Arranque \(incluye (\d+) m\)", r"Starting fare (includes \1 m)"),
    (r"(\d\d:\d\d) a (\d\d:\d\d)", r"\1 to \2"),
    (r"Revisadas el (\S+)\.", lambda m: f"Checked on {iso(m[1])}."),
    (r"\. Revisada el (\S+)\.", lambda m: f". Checked on {iso(m[1])}."),
    (r"Arranque, kilómetro, minuto de espera y carrera mínima de taxi en (.+) y (.+), con enlace a la fuente y fecha de revisión\.", lambda m: f"Starting fare, kilometre, minute of waiting and minimum fare of taxis in {place(m[1])} and {place(m[2])}, with a link to the source and the date it was checked."),
    (r"Tarifa de taxi en (.+): arranque, kilómetro y carrera mínima", lambda m: f"Taxi fare in {place(m[1])}: start, kilometre and minimum"),
    (r"Tarifa de taxi en (.+): carrera mínima (\S+), kilómetro (\S+)\. Con fuente y calculadora\.", lambda m: f"Taxi fare in {place(m[1])}: minimum {m[2]}, kilometre {m[3]}. With its source and a calculator."),
    (r"Un viaje de 5 km con 4 minutos de espera( de día)? cuesta alrededor de (\S+)\. La carrera mínima es de (\S+)\.", lambda m: f"A 5 km ride with 4 minutes of waiting{' by day' if m[1] else ''} costs about {m[2]}. The minimum fare is {m[3]}."),
    (r"Con la tarifa de (\d+), un viaje de 5 km con 4 minutos de espera( de día)? cuesta alrededor de (\S+)\. La carrera mínima es de (\S+)\.", lambda m: f"With the {m[1]} fare, a 5 km ride with 4 minutes of waiting{' by day' if m[2] else ''} costs about {m[3]}. The minimum fare is {m[4]}."),
    (r"Medir un viaje en (.+)", lambda m: f"Measure a ride in {place(m[1])}"),
]
KEEP = {"Apps", "Developer", "5 km", "4 min", "km", "Windows", "Mac", "Linux", "Docker Desktop", "install.bat", "Terminal", "English"}
