# CodeAtlas

Explore a arquitetura de um repositório local em um único HTML. O mapa abre offline, inclusive em outro computador.

[Baixe a demonstração do Orbit](https://github.com/allyxzs/codeatlas/raw/refs/heads/main/docs/orbit.html) e abra o arquivo no navegador. Se o GitHub exibir o código, use **Download raw file**.

![Do mapa do Orbit até as dependências de pricing.ts](media/tour.gif)

## Experimente

1. Na vista **Architecture**, cada ilha representa uma pasta e cada prédio representa um arquivo. A altura combina linhas, funções e conexões locais.
2. Selecione a ilha **services** e clique em **View dependencies**. À esquerda aparecem os arquivos que importam o arquivo selecionado. À direita ficam suas dependências locais.
3. Pressione **/**, procure por `postOrder` e selecione a função. Siga `checkout()` e depois `scheduleReceipt()` para encontrar o envio do recibo.
4. Arraste o fundo para mover o mapa. Use a roda do mouse ou os botões para ampliar. Pressione **0** para reenquadrar.

![Busca por postOrder e navegação entre chamadas](media/trace.gif)

## Gere seu mapa

Instale Rust estável, um compilador C e Node.js 22 ou superior com npm. No Windows, use as ferramentas de compilação C++ do MSVC.

```sh
git clone https://github.com/allyxzs/codeatlas.git
cd codeatlas
npm ci
npm run build
cargo build --release --locked
```

No Windows, ajuste o caminho do projeto no PowerShell.

```powershell
.\target\release\codeatlas.exe "C:\Projetos\meu-app" -o mapa.atlas.html
```

No Linux e macOS, use o executável sem extensão.

```sh
./target/release/codeatlas ../meu-app -o mapa.atlas.html
```

Abra `mapa.atlas.html` no navegador. Para atualizar o mapa, repita o comando com `--force`. Para obter os dados, use **Export JSON** ou troque a extensão da saída por `.json`.

## Alcance da primeira versão

O analisador reconhece TypeScript, JavaScript, Rust e Python. Os demais arquivos entram no inventário. O grafo estima chamadas a partir do código e pode omitir ou confundir referências dinâmicas, métodos e apelidos de importação. A ordem real da execução depende do programa em funcionamento.

O mapa mostra até 25 pastas e 16 arquivos por pasta. Use a busca para localizar os demais. O painel lateral lista todas as relações resolvidas, mesmo quando o grafo mostra apenas as sete primeiras de cada lado.

Revise o HTML ou JSON antes de compartilhá-lo. Ele contém caminhos relativos, nomes de funções, linhas de declaração e conexões do projeto.

[Voltar ao README](../README.md)
