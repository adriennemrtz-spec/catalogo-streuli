let archivoFotografico = [];

// Cargar el archivo CSV exportado desde Excel
fetch('catalogo.csv')
    .then(response => {
        if (!response.ok) {
            throw new Error("No se pudo cargar el archivo catalogo.csv");
        }
        return response.text();
    })
    .then(textoCSV => {
        archivoFotografico = parsearCSVInteligente(textoCSV);
        mostrarEventos(archivoFotografico);
    })
    .catch(error => {
        console.error("Error al cargar los datos:", error);
        document.getElementById("contenedorResultados").innerHTML = 
            '<p class="sin-resultados">Asegúrate de haber guardado el archivo <strong>catalogo.csv</strong> en la misma carpeta del proyecto.</p>';
    });

// Analizador de CSV que detecta la fila de encabezados
function parsearCSVInteligente(texto) {
    const lineas = texto.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    if (lineas.length === 0) return [];

    let filaEncabezados = -1;
    let separador = ';';

    for (let i = 0; i < lineas.length; i++) {
        const lineaLimpia = lineas[i].toLowerCase();
        if (lineaLimpia.includes('carpeta') || lineaLimpia.includes('titulo') || lineaLimpia.includes('obra')) {
            filaEncabezados = i;
            separador = lineas[i].includes(';') ? ';' : ',';
            break;
        }
    }

    if (filaEncabezados === -1) return [];

    const limpiarCelda = (celda) => celda ? celda.trim().replace(/^"/, '').replace(/"$/, '').trim() : "";
    const encabezados = lineas[filaEncabezados].split(separador).map(limpiarCelda);

    const resultados = [];

    for (let i = filaEncabezados + 1; i < lineas.length; i++) {
        if (!lineas[i].trim()) continue;

        const valores = lineas[i].split(separador).map(limpiarCelda);
        if (valores.every(v => v === "")) continue;

        const registro = {};

        encabezados.forEach((enc, index) => {
            const val = valores[index] || "";
            const claveLimpia = enc.toLowerCase().replace(/[^a-z0-9]/g, '');
            registro[claveLimpia] = val;
            registro[index] = val;
        });

        resultados.push(registro);
    }

    return resultados;
}

// Función para remover acentos/tildes y normalizar texto
function normalizarTexto(texto) {
    if (!texto) return "";
    return texto
        .toString()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""); // Quita tildes
}

// Algoritmo de distancia Levenshtein (Mide similitud entre dos palabras)
function esSimilar(palabraBuscada, textoBase) {
    const textoNorm = normalizarTexto(textoBase);
    const busquedaNorm = normalizarTexto(palabraBuscada);

    // 1. Si la palabra está contenida de forma exacta, es una coincidencia directa
    if (textoNorm.includes(busquedaNorm)) return true;

    // Si la palabra buscada es muy corta (menos de 4 letras), pedimos coincidencia exacta
    if (busquedaNorm.length < 4) return false;

    // 2. Comparación palabra por palabra para tolerancia a fallos ortográficos
    const palabrasEnTexto = textoNorm.split(/\s+/);

    return palabrasEnTexto.some(palabra => {
        if (Math.abs(palabra.length - busquedaNorm.length) > 2) return false;

        let errores = 0;
        const minLen = Math.min(palabra.length, busquedaNorm.length);

        for (let i = 0; i < minLen; i++) {
            if (palabra[i] !== busquedaNorm[i]) errores++;
        }

        errores += Math.abs(palabra.length - busquedaNorm.length);

        // Permitimos hasta 2 letras de diferencia para palabras medianas/largas
        return errores <= 2;
    });
}

// Mostrar eventos en pantalla
function mostrarEventos(lista) {
    const contenedor = document.getElementById("contenedorResultados");
    const contador = document.getElementById("contadorResultados");
    
    contenedor.innerHTML = "";
    contador.innerText = `Eventos encontrados: ${lista.length}`;

    if (lista.length === 0) {
        contenedor.innerHTML = '<p class="sin-resultados">No se encontraron registros que coincidan con la búsqueda.</p>';
        return;
    }

    lista.forEach(item => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "tarjeta-evento";

        const titulo = item["tituloobra"] || item["obra"] || item[1] || "Sin título";
        const anoVal = item["año"] || item["ano"] || item[9];
        const ano = anoVal ? `(${anoVal})` : "";
        
        const eventoVal = item["evento"] || item[2];
        const eventoInfo = (eventoVal && eventoVal !== titulo) ? `<span class="etiqueta">${eventoVal}</span>` : "";
        
        const paisVal = item["paisciudad"] || item["pais"] || item[6];
        const ubicacion = paisVal ? `<span class="etiqueta">${paisVal}</span>` : "";
        
        const actores = item["actoresartistas"] || item[3] || "No especificado";
        const grupo = item["grupocompañia"] || item["grupocompania"] || item[4] || "No especificado";
        const director = item["director"] || item[5] || "No especificado";
        const productor = item["productor"] || item[7] || "No especificado";
        const teatro = item["lugarteatrosala"] || item[8] || "No especificado";
        const carpeta = item["carpeta"] || item[0] || "Sin código";
        const notaVal = item["nota"] || item[10];
        const nota = notaVal ? `<div class="nota"><strong>Nota:</strong> ${notaVal}</div>` : "";

        tarjeta.innerHTML = `
            <h3>${titulo} ${ano}</h3>
            <div>
                ${eventoInfo}
                ${ubicacion}
            </div>
            <div class="detalles">
                <strong>Compañía / Grupo:</strong> ${grupo}<br>
                <strong>Lugar / Teatro / Sala:</strong> ${teatro}<br>
                <strong>Director:</strong> ${director} | <strong>Productor:</strong> ${productor}<br>
                <strong>Actores / Artistas:</strong> ${actores}
            </div>
            ${nota}
            <div class="codigo-carpeta">
                <strong>Ubicación física (Carpeta):</strong> ${carpeta}
            </div>
        `;

        contenedor.appendChild(tarjeta);
    });
}

// Filtro de búsqueda flexible e inteligente
function buscarEventos() {
    const textoBuscado = document.getElementById("inputBuscador").value.trim();

    if (!textoBuscado) {
        mostrarEventos(archivoFotografico);
        return;
    }

    const filtrados = archivoFotografico.filter(item => {
        return Object.values(item).some(valor => 
            esSimilar(textoBuscado, valor)
        );
    });

    mostrarEventos(filtrados);
}