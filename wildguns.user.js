// ==UserScript==
// @name         Bot Construtor - Wild Guns
// @namespace    http://tampermonkey.net/
// @version      2.1
// @description  Robô autônomo com fila customizada para o WG
// @author       Sniper Dev
// @match        *://*.wildguns.gameforge.com/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_xmlhttpRequest
// @run-at       document-end
// ==/UserScript==

(function() {
    'use strict';

    console.log("🔥 Bot Wild Guns V2 ativado!");

    // --- GERENCIADOR DE FILA ---
    function getFila() {
        return JSON.parse(GM_getValue("wg_fila", "[]"));
    }

    function setFila(fila) {
        GM_setValue("wg_fila", JSON.stringify(fila));
        atualizarPainelFila();
    }

    function addToFila(fId, bId, name) {
         let fila = getFila();
         fila.push({id: fId, buildId: bId, name: name});
         setFila(fila);
    }

    function atualizarPainelFila() {
         let u = document.getElementById("wg-fila-lista");
         if(!u) return;
         let fila = getFila();
         u.innerHTML = "";
         if(fila.length === 0) {
             u.innerHTML = "<li style='color:#7f8c8d'>Nenhuma construção agendada.</li>";
         } else {
             fila.forEach((item, index) => {
                 u.innerHTML += "<li style='margin-bottom:3px;'><b>" + (index+1) + ".</b> " + item.name + "</li>";
             });
         }
    }

    // --- LÓGICA DO ROBÔ ---
    function setAtivo(val) {
        GM_setValue("wg_bot_ativo", val);
    }
    function isAtivo() {
        return GM_getValue("wg_bot_ativo", false);
    }

    function toggleBot() {
        let btn = document.getElementById("wg-btn-espiar");
        if(isAtivo()) {
             setAtivo(false);
             btn.dataset.ativo = "false";
             btn.innerText = "🚀 Ligar Auto-Builder";
             btn.style.backgroundColor = "#27ae60";
             document.getElementById("wg-bot-status").innerText = "Parado.";
             return;
        }
        setAtivo(true);
        btn.dataset.ativo = "true";
        btn.innerText = "🛑 Parar Auto-Builder";
        btn.style.backgroundColor = "#c0392b";
        loopConstrutor();
    }

    // Variável para medir tempo na espera ociosa e recarregar a tela para atualizar recursos
    let idleWaitLoops = 0;

    function loopConstrutor() {
        let btn = document.getElementById("wg-btn-espiar");
        if(!isAtivo()) {
             document.getElementById("wg-bot-status").innerText = "Parado.";
             return; 
        }

        let fila = getFila();
        if(fila.length === 0) {
             document.getElementById("wg-bot-status").innerText = "Fila vazia. Ocioso...";
             setTimeout(loopConstrutor, 10000);
             return;
        }

        let countSpan = document.getElementById("buildCount");
        let countRaw = countSpan ? countSpan.innerText : "0";
        let countText = countRaw.replace(/[^0-9]/g, "");
        if (countText === "") countText = "0";

        if (countText !== "0") {
             document.getElementById("wg-bot-status").innerText = "Aguardando " + countText + " slot(s) acabar...";
             idleWaitLoops++;
             if(idleWaitLoops > 12) { 
                  window.location.reload();
                  return;
             }
             setTimeout(loopConstrutor, 30000);
             return;
        }
        idleWaitLoops = 0;

        let alvo = fila[0];
        document.getElementById("wg-bot-status").innerText = "Acionando Engrenagens p/ " + (alvo.name ? alvo.name.split(" ")[0] : "Construção") + "...";

        // Chama a Lightbox nativa do jogo sem prepender a pasta oculta, pois a API interna já faz isso!
        if (typeof unsafeWindow !== 'undefined' && unsafeWindow.loadContentLightbox) {
             unsafeWindow.loadContentLightbox('lb_main.php?action=build&field_build=' + alvo.id, false);
        } else if (typeof window.loadContentLightbox !== 'undefined') {
             window.loadContentLightbox('lb_main.php?action=build&field_build=' + alvo.id, false);
        } else {
             // Fallback
             document.getElementById("wg-bot-status").innerText = "Erro: Função Load perdida.";
             window.location.href = "user.php?action=home&open_lightbox=" + alvo.id;
             return;
        }

        document.getElementById("wg-bot-status").innerText = "Aguardando Pintura da Tela...";

        // Espera de 3 segundos para o AJAX interno da GameForge pintar o HTML da Lightbox na tela
        setTimeout(() => {
            let lb = document.getElementById("lightbox");
            if(!lb || lb.style.display === "none") {
                 document.getElementById("wg-bot-status").innerText = "Pop-up falhou. Zzzz";
                 setTimeout(loopConstrutor, 15000);
                 return;
            }

            let btnSubmit = null;
            let formCerta = null;

            // Busca as forms do HTML real que o navegador renderizou
            let forms = lb.querySelectorAll('form');
            forms.forEach(f => {
                let fInp = f.querySelector('input[name="field_construct"]');
                let bInp = f.querySelector('input[name="build_construct"]');
                if(fInp && bInp && fInp.value == alvo.id && bInp.value == alvo.buildId) {
                     formCerta = f;
                     let submitNode = f.querySelector('input[type="submit"]:not([name="tearBuilding"])');
                     if(submitNode && submitNode.value) btnSubmit = submitNode;
                }
            });

            if(btnSubmit) {
                 document.getElementById("wg-bot-status").innerText = "Bingo! Botão clicado!";
                 btnSubmit.click(); // CLICK NATIVO
                 fila.shift();
                 setFila(fila);
                 setTimeout(() => window.location.reload(), 2500);
            } else {
                 if(!formCerta) {
                      document.getElementById("wg-bot-status").innerText = "Form não vista (Bloqueado). Sleep 60s";
                 } else {
                      document.getElementById("wg-bot-status").innerText = "Sem Recursos... Sleep 60s";
                 }
                 
                 // Fecha a lightbox suavemente
                 let btnClose = document.querySelector("#lbClose a");
                 if(btnClose) btnClose.click();
                 else if (document.getElementById("overlay")) document.getElementById("overlay").click();
                 
                 setTimeout(loopConstrutor, 60000);
            }
        }, 3000);
    }

    // --- UI FLUTUANTE ---
    function criarPainel() {
        if (document.getElementById("wg-bot-painel")) return;

        let painel = document.createElement("div");
        painel.id = "wg-bot-painel";
        painel.innerHTML = `
            <div style="background:#2c3e50; color:white; padding:10px; border-bottom:2px solid #e74c3c;">
                <strong>🔥 WG Auto-Builder</strong>
                <button id="wg-btn-limpar-fila" style="float:right; background:#c0392b; color:white; border:none; padding:2px 5px; border-radius:3px; cursor:pointer;" title="Limpar Fila Externa">🗑️ Limpar</button>
            </div>
            <div style="padding:15px; font-size:12px;">
                <p>Status: <span id="wg-bot-status" style="color:#2ecc71; font-weight:bold;">Aguardando Início</span></p>
                <div style="margin-top:10px; font-size:11px; color:#bdc3c7; border-top:1px solid #34495e; padding-top:5px;">
                    <strong>Fila Atual de Obras:</strong>
                    <ul id="wg-fila-lista" style="list-style:none; padding:0; margin:5px 0; color:#e0e0e0;"></ul>
                </div>
            </div>
            <button id="wg-btn-espiar" data-ativo="false" style="width:100%; padding:10px; background:#27ae60; color:white; border:none; cursor:pointer; font-weight:bold; font-size:12px;">🚀 Ligar Auto-Builder</button>
        `;
        painel.style.cssText = `
            position: fixed;
            top: 20px;
            left: 20px;
            width: 250px;
            background: rgba(30, 40, 50, 0.95);
            color: #ecf0f1;
            z-index: 2147483647;
            border: 2px solid #34495e;
            border-radius: 8px;
            font-family: Arial, sans-serif;
            box-shadow: 0 4px 15px rgba(0,0,0,0.5);
            overflow: hidden;
        `;
        document.body.appendChild(painel);

        let btn = document.getElementById("wg-btn-espiar");
        if(isAtivo()) {
             btn.dataset.ativo = "true";
             btn.innerText = "🛑 Parar Auto-Builder";
             btn.style.backgroundColor = "#c0392b";
             setTimeout(loopConstrutor, 2000); // Retoma o trabalho
        }

        btn.addEventListener("click", toggleBot);
        document.getElementById("wg-btn-limpar-fila").addEventListener("click", () => {
             setFila([]);
        });
        
        atualizarPainelFila();

        // MOTOR INJETOR DA LIGHTBOX: Cria o botão dentro da tela preta!
        setInterval(() => {
            let lb = document.getElementById("lightbox");
            if(!lb || lb.style.display === "none" || !lb.querySelector("form")) return;

            let forms = lb.querySelectorAll("form");
            forms.forEach(form => {
                let fHidden = form.querySelector('input[name="field_construct"]');
                let bHidden = form.querySelector('input[name="build_construct"]');
                
                if(fHidden && bHidden && !form.querySelector(".wg-btn-add-fila")) {
                     let fId = fHidden.value;
                     let bId = bHidden.value;
                     
                     // Extrai o nome do prédio. Na tela normal fica na class lbAction active, mas em slots vazios fica na th
                     let thName = form.querySelector('th') ? form.querySelector('th').innerText.trim() : null;
                     let titleEl = document.querySelector(".lbAction.active"); 
                     let fName = thName ? thName : (titleEl ? titleEl.innerText : ("Campo ID " + fId));
                     
                     let btnAdd = document.createElement("button");
                     btnAdd.className = "wg-btn-add-fila";
                     btnAdd.innerText = "➕ ADICIONAR NA FILA: " + fName.toUpperCase();
                     btnAdd.style.cssText = "display:block; width:100%; margin-top:20px; padding:15px; background-color:#3498db; color:white; border:2px solid #2980b9; border-radius:5px; font-weight:bold; font-size: 14px; cursor:pointer;";
                     btnAdd.onclick = (e) => {
                         e.preventDefault();
                         addToFila(fId, bId, fName);
                         btnAdd.style.backgroundColor = "#27ae60";
                         btnAdd.style.borderColor = "#2ecc71";
                         btnAdd.innerText = "✅ ADICIONADO NA FILA!";
                     };
                     form.appendChild(btnAdd);
                }
            });
        }, 500);
    }

    criarPainel();
})();
