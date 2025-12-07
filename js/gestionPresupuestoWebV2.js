
import {
    listarGastos,
    anyadirGasto,
    borrarGasto,
    calcularTotalGastos,
    sobrescribirGastos,
} from './gestionPresupuesto.js';

const BASE_URL = "http://localhost:3000"; //url donde escucha la api
let USUARIO_ACTUAL = "usuario1";

const NOMBRE_CLAVE="mi_gestor_gastos"; //nombre clave para localstorage

document.getElementById('form-usuario').addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = e.target.usuario.value.trim();
    if (!nombre) return;
    USUARIO_ACTUAL = nombre;
    cargarGastosDeApi();
})

document.getElementById('guardar-gastos').addEventListener('click', () => {
    const lista = listarGastos(); 
    localStorage.setItem(NOMBRE_CLAVE, JSON.stringify(lista)); //guarda el listado de gastos y convierte la lista a textoJSON 
    alert('Gastos guardados en localStorage');
});

document.getElementById('recuperar-gastos').addEventListener('click', () => {
    const datos = localStorage.getItem(NOMBRE_CLAVE);
    if (!datos){
        alert('No hay gastos guardados.');
        return;
    }

    const arrayGastos = JSON.parse(datos); //convierte el textoJSON a un array de objetos
    sobrescribirGastos(arrayGastos); // sustituimos la lista por este array
    pintarTotal();
    pintarListado();
    alert('Gastos recuperados desde localStorage');
});

const templateGasto = document.createElement('template');
templateGasto.innerHTML = `
    <style>
        div{ margin-bottom:4px;}
        button{ margin-left:8px; }
    </style>
    <div class="capa_descripcion"></div>
    <div class="capa_valor"></div>
    <div class="capa_fecha"></div>
    <div class="capa_etiquetas"></div>

    <button class="btn_borrar" type="button"> borrar </button>
    <button class="btn_editar" type="button"> editar </button>

    <form class="form_editar" style="display:none;">
        <label> Descripcion: <input name="descripcion"></label>
        <label> Valor: <input name="valor" type="number" step="0.01"> €</label>
        <button type="submit"> Enviar </button>
        <button type="button" class="cancelar"> Cancelar </button>
        </form>
    `;

class MiGasto extends HTMLElement {
    set gasto(obj){
        this._gasto = obj;

        if (this.$desc){ //Si los elementos del shadowDOM existen, pinta los datos.
            this._pintar();
        }
        
    }

    connectedCallback(){
        const shadow = this.attachShadow({mode: 'open'}); //Shadow DOM para este componente, encapsula su conntenido
        shadow.appendChild(templateGasto.content.cloneNode(true));// clonaa el contenido del template dentro del shadow root

        this.$desc = shadow.querySelector('.capa_descripcion');
        this.$valor = shadow.querySelector('.capa_valor');
        this.$fecha = shadow.querySelector('.capa_fecha');
        this.$btnBorrar = shadow.querySelector('.btn_borrar');
        this.$btnEditar = shadow.querySelector('.btn_editar');
        this.$form = shadow.querySelector('.form_editar');
        this.$etiquetas = shadow.querySelector('.capa_etiquetas');

        this.$inputDesc = this.$form.descripcion;
        this.$inputValor = this.$form.valor;  //inputs del fomrulario de edicion

        this.$btnBorrar.addEventListener('click', async (e) => {
            e.preventDefault();
            const ok = confirm("Estas seguro de borrar este gasto?");
            if (!ok) return;
            console.log("Voy a borrar id:", this._gasto.id, "URL:",
            `${BASE_URL}/${USUARIO_ACTUAL}/${this._gasto.id}`);

            try {
                //Peticion delete a la API
                const resp = await fetch(`${BASE_URL}/${USUARIO_ACTUAL}/${this._gasto.id}`,{
                    method: "DELETE"
                });

                console.log("Respuesta DELETE status:", resp.status);

                if (!resp.ok){
                    alert("Error al borrar el gasto en la API");
                    return;
                }

                await cargarGastosDeApi();
            
            } catch (err) {
                console.error("Fallo al borrar en la API:", err);
                alert("No se ha podido conectar con la API al borrar");
            }

        });

        this.$btnEditar.addEventListener('click', () => {
            this.$form.style.display = this.$form.style.display === 'none' ? 'block' : 'none'; //toggle display
            this.$inputDesc.value = this._gasto.descripcion; //actualiamos
            this.$inputValor.value = this._gasto.valor;
        });

        this.$form.addEventListener('submit', async (e) => { //Evento al enviar el formulario de edicion
            e.preventDefault(); //leemos los valores nuevos del formulario
            const nuevaDescripcion = this.$inputDesc.value;
            const nuevoValor= parseFloat(this.$inputValor.value);

            const gastoActualizado = {
                descripcion: nuevaDescripcion,
                valor: nuevoValor,
                fecha: this._gasto.fecha,
                etiquetas: this._gasto.etiquetas //mantenemos fecha y etiquetas
            };

            try { //hacemos la peticion PUT  a la API
                const resp = await fetch(`${BASE_URL}/${USUARIO_ACTUAL}/${this._gasto.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(gastoActualizado)
                });

                if (!resp.ok){
                    alert("Error al actualizar el gasto en la API");
                    return;
                }
                await cargarGastosDeApi();
                this.$form.style.display = 'none';
            }catch (err){
                console.error("Fallo al actualizar en la API:", err);
                alert("No se ha podido conectar con la API al editar");
            }

        });

        this.$form.querySelector('.cancelar').addEventListener('click', () => {
            this.$form.style.display = 'none';
        });
        
        if (this._gasto) this._pintar(); //Si el gasto ya estaba asignado antes de conectarse, pinta los datos., pinramos los datos
    }

    _pintar(){
        if (!this.$desc) return;
        this.$desc.textContent = "Gasto 1: "+ this._gasto.descripcion + ".";
        this.$valor.textContent = "Valor: " + this._gasto.valor + " €.";
        this.$fecha.textContent = "Fecha: " + new Date(this._gasto.fecha).toLocaleString();
        this.$etiquetas.textContent = this._gasto.etiquetas && this._gasto.etiquetas.length
            ? 'Etiquetas: ' + this._gasto.etiquetas.join(', ')
            : 'Sin etiquetas'; 
    }
}

customElements.define('mi-gasto', MiGasto); //registramos el componente 


//copy del web1
const $total = document.getElementById('total');
const $formulario = document.getElementById('formulario');
const $listado = document.getElementById('listado');

function pintarTotal(){
    const total= calcularTotalGastos();
    $total.textContent = `Total: ${total}`; 
}

function construirFormulario(){
    const form = document.createElement('form');
    form.setAttribute('aria-label', 'Crear Gasto');

    const labelNombre = document.createElement('label');
    labelNombre.textContent = 'Nombre: ';
    const inputNombre = document.createElement('input');
    inputNombre.type = 'text';
    inputNombre.name = 'name';
    inputNombre.required = 'true';

    const labelCantidad = document.createElement('label');
    labelCantidad.textContent = 'Cantidad: ';
    const inputCantidad = document.createElement('input');
    inputCantidad.type = 'number';
    inputCantidad.name = 'cantidad';
    inputCantidad.step = '0.01';
    inputCantidad.required = true;

    const labelEtiquetas = document.createElement('label');
    labelEtiquetas.textContent = 'Etiquetas (separadas por coma): ';
    const inputEtiquetas = document.createElement('input');
    inputEtiquetas.type = 'text';
    inputEtiquetas.name = 'etiquetas';

    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.textContent = 'Añadir gasto';

    const div = document.createElement('div'); //agrupamos todo en div
    div.appendChild(labelNombre);
    div.appendChild(inputNombre);
    div.appendChild(document.createTextNode(' '));
    div.appendChild(labelCantidad);
    div.appendChild(inputCantidad);
    div.appendChild(document.createTextNode(' '));
    div.appendChild(labelEtiquetas);
    div.appendChild(inputEtiquetas);
    div.appendChild(document.createTextNode(' '));
    div.appendChild(btn);

    form.appendChild(div); //añadimos div al formulario

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nombre = inputNombre.value.trim();
        const cantidad = parseFloat(inputCantidad.value);
        if (!nombre || Number.isNaN(cantidad)) return;

        const etiquetasStr = inputEtiquetas.value || ""; 
        const etiquetas = etiquetasStr //coge la cadena de etiquetas, las separamos por comas, quitamos espacios y eliminamos las vacias con .filter(Boolean)
            .split(',')
            .map(et => et.trim())
            .filter(Boolean);

        const nuevoGasto = { //GASTO QUE VAMOS A ENVIAR AL SERVIDOR
            descripcion: nombre,
            valor: cantidad,
            fecha: Date.now(),
            etiquetas: etiquetas
        };

        try{
            //enviamos el gasto a la API
            const resp = await fetch(`${BASE_URL}/${USUARIO_ACTUAL}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(nuevoGasto)
            });

            if (!resp.ok){
                alert("Error al gaurdar el gasto en la API");
                return;
            }

            await cargarGastosDeApi(); //Volvemos a cargar la lista desde la API para verlos actualizados
            form.reset(); //limpiamos formulario
            inputNombre.focus();
        }catch (err) {
        console.error("Fallo al mandar el gasto a la API:", err);
        alert("No se ha podido conectar con la API al crear el gasto");
        }
    });
    $formulario.replaceChildren(form);

}
//fin copy web1

function pintarListado(){
    const lista = listarGastos();
    $listado.innerHTML = ''; //Vaciamos el listado antes de pintar

    lista.forEach(g => {
        const item = document.createElement('mi-gasto');//creamos el componente <mi-gasto>
        item.gasto = g;                          //le asignamos el objeto gasto (setter)
        $listado.appendChild(item);             //lo añadimos al DOM en mi contenedor listado   
    });
}

async function cargarGastosDeApi() {
    try { //Pedimos al servidor la lista de gastos de USUARIO_ACTUAL
        const resp = await fetch(`${BASE_URL}/${USUARIO_ACTUAL}`);
        if (!resp.ok){
            alert("Error al cargar gastos desde la API");
            return;
        }

        const datos = await resp.json(); //Convertimos la respuesta JSON en un array de objetos gasto
        sobrescribirGastos(datos);//remplazamos la lista local
        pintarTotal(); //repintamos con estos datos
        pintarListado();
    } catch (err){
        console.error("Fallo al conectar con la API:", err);
        alert("No se ha podido conectar con la API");
    }
}


construirFormulario();
cargarGastosDeApi();