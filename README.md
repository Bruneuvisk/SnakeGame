# 🐍 Snake Game (Electron + JavaScript)

Um jogo da cobrinha clássico recriado em **JavaScript puro** e empacotado como um **aplicativo desktop** usando **Electron**.  
Conta com:
- 🎨 **Skins**: Clássico e Neon  
- 🔊 **Efeitos sonoros** integrados (WebAudio API)  
- 🚀 **Modo Sem Fim** — o tabuleiro cresce a cada nível  
- 💾 **Recorde salvo** no armazenamento local  
- ⚙️ Totalmente **offline**, sem dependências externas  

---

## 📦 Estrutura do Projeto
snake-js-electron/
│
├── main.js # Processo principal do Electron
├── preload.js # Ponte segura para o renderer
├── renderer.js # Lógica do jogo (frontend)
├── index.html # Interface do jogo
├── styles.css # Estilo da interface
├── package.json # Configuração do projeto
└── assets/
└── icon.png # Ícone opcional do app

▶️ Executar o aplicativo (modo desenvolvimento)
npm run dev


ou

npm start


Isso abrirá uma janela com o jogo da cobrinha!

🧱 Empacotar (gerar instalador)

Use o comando:

npm run package


Isso criará um executável na pasta dist/ para Windows, Linux ou macOS
(dependendo do seu sistema operacional).

🎮 Controles
Ação	Tecla
Mover	Setas ou WASD
Pausar / Retomar	Espaço ou P
Reiniciar	R
Ativar "Sem Fim"	Toggle no menu
Trocar Skin	Clássico / Neon
Volume	Controle deslizante
💡 Recursos Técnicos

Electron para empacotamento de apps de desktop

Canvas 2D API para renderização da cobrinha

WebAudio API para efeitos sonoros leves

LocalStorage para salvar recordes

Design responsivo com CSS puro

🧑‍💻 Autor

Feito com ❤️ por Bruno Henrique