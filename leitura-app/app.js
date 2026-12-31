(() => {
    'use strict';

    const cfg = window.LEITURA;
    const tela = document.getElementById('tela');
    const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const semana = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
    let plano, datas, pedidoDeInstalacao = null;

    /* ---------- dados guardados no aparelho ---------- */
    const ler = (chave, padrao) => {
        try { return JSON.parse(localStorage.getItem('leitura.' + chave)) ?? padrao; } catch { return padrao; }
    };
    const gravar = (chave, valor) => {
        try { localStorage.setItem('leitura.' + chave, JSON.stringify(valor)); } catch { /* navegação privada */ }
    };
    let lidos = ler('lidos', {}); // { "2027-01-01": [0, 2] } = colunas já lidas
    const foiLido = (data, i) => (lidos[data] || []).includes(i);
    const marcar = (data, i, sim) => {
        lidos = ler('lidos', {}); // outra aba pode ter marcado algo
        const dia = new Set(lidos[data] || []);
        sim ? dia.add(i) : dia.delete(i);
        lidos[data] = [...dia].sort();
        gravar('lidos', lidos);
        mostrarProgresso();
    };

    /* ---------- utilidades ---------- */
    // Cria elementos sem innerHTML: el('a', { href: '#' }, 'texto', outroElemento)
    const el = (tag, attrs = {}, ...filhos) => {
        const no = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (k.startsWith('on')) no.addEventListener(k.slice(2), v);
            else if (v === true) no.setAttribute(k, '');
            else if (v !== false && v != null) no.setAttribute(k, v);
        }
        no.append(...filhos.flat().filter((f) => f != null && f !== false));
        return no;
    };
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const paraData = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
    const somar = (s, n) => { const d = paraData(s); d.setDate(d.getDate() + n); return iso(d); };
    const hoje = () => iso(new Date());
    const inicio = () => `${plano.ano}-01-01`;
    const fim = () => `${plano.ano}-12-31`;
    const limitar = (s) => (s < inicio() ? inicio() : s > fim() ? fim() : s);

    const descrever = (refs) => {
        const [livro, primeiro, versos] = refs[0].split('.');
        const ultimo = refs[refs.length - 1].split('.')[1];
        const nome = livro === 'PSA' && refs.length === 1 ? 'Salmo' : plano.livros[livro];
        return `${nome} ${primeiro}${versos ? ':' + versos.replace('-', '–') : ''}${ultimo !== primeiro ? '–' + ultimo : ''}`;
    };
    const NOVO = 'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
    const secao = (refs) => {
        const livro = refs[0].split('.')[0];
        return NOVO.includes(livro) ? 'Novo Testamento' : 'Antigo Testamento';
    };
    const tamanho = (refs) => (refs.length > 1 ? `${refs.length} capítulos` : refs[0].split('.')[2] ? 'Trecho do capítulo' : '1 capítulo');

    /* ---------- progresso ---------- */
    const total = () => datas.reduce((n, d) => n + plano.dias[d].length, 0);
    const totalLido = () => datas.reduce((n, d) => n + plano.dias[d].filter((_, i) => foiLido(d, i)).length, 0);
    const mostrarProgresso = () => {
        const feitas = totalLido();
        const pct = feitas === total() ? 100 : Math.floor(feitas / total() * 100);
        const no = document.getElementById('progresso');
        no.style.setProperty('--pct', feitas / total() * 100);
        no.querySelector('span').textContent = `${feitas} de ${total()} leituras no ano (${pct}%)`;
    };
    const atrasadas = () => datas.filter((d) => d < hoje()).flatMap((d) => plano.dias[d].map((_, i) => [d, i])).filter(([d, i]) => !foiLido(d, i));

    /* ---------- tela: dia ---------- */
    const lidasNoDia = (d) => (plano.dias[d] || []).filter((_, i) => foiLido(d, i)).length;
    const completo = (d) => Boolean(plano.dias[d]) && lidasNoDia(d) === plano.dias[d].length;
    const porExtenso = (s) => `${paraData(s).getDate()} de ${meses[paraData(s).getMonth()].toLowerCase()}`;

    // Semana de domingo a sábado: situa o dia e permite pular para outro.
    const faixaDaSemana = (data) => {
        const domingo = somar(data, -paraData(data).getDay());
        return el('ol', { class: 'semana', 'aria-label': 'Dias desta semana' }, Array.from({ length: 7 }, (_, n) => {
            const d = somar(domingo, n);
            const fora = d < inicio() || d > fim();
            const classes = [d === data && 'atual', d === hoje() && 'hoje', completo(d) && 'feito', !plano.dias[d] && 'livre'].filter(Boolean).join(' ');
            const conteudo = [el('small', {}, semana[n].slice(0, 3)), el('b', {}, String(paraData(d).getDate()))];
            return el('li', {}, fora ? el('span', { class: 'fora' }, ...conteudo) : el('a', {
                href: '#/dia/' + d, class: classes || null, 'aria-current': d === data ? 'date' : null,
                'aria-label': `${semana[n]}, ${porExtenso(d)}${completo(d) ? ', lido' : ''}`,
            }, ...conteudo));
        }));
    };

    const telaDia = (data) => {
        data = limitar(data);
        const d = paraData(data);
        const leituras = plano.dias[data];
        const partes = [];

        if (hoje() > fim()) partes.push(el('p', { class: 'aviso' }, `O plano de ${plano.ano} terminou. Você ainda pode concluir as leituras que faltam.`));

        partes.push(el('div', { class: 'dia' },
            data > inicio() ? el('a', { class: 'seta', href: '#/dia/' + somar(data, -1), 'aria-label': 'Dia anterior' }, '‹') : el('span'),
            el('h2', {}, el('small', {}, data === hoje() ? 'Hoje, ' + semana[d.getDay()] : semana[d.getDay()]), porExtenso(data)),
            data < fim() ? el('a', { class: 'seta', href: '#/dia/' + somar(data, 1), 'aria-label': 'Próximo dia' }, '›') : el('span')),
        faixaDaSemana(data));

        if (leituras) {
            const estado = el('p', { class: 'estado', role: 'status' });
            const acao = el('button', { type: 'button', class: 'botao cheio largo', onclick: () => {
                leituras.forEach((_, i) => marcar(data, i, true));
                for (const caixa of document.querySelectorAll('.leituras input')) caixa.checked = true;
                atualizar();
                atualizarSemana();
            } }, 'Marcar o dia como lido');
            const atualizar = () => {
                const lidas = lidasNoDia(data);
                const tudo = lidas === leituras.length;
                estado.textContent = tudo ? 'Leitura do dia concluída.' : `${lidas} de ${leituras.length} leituras feitas`;
                estado.classList.toggle('concluido', tudo);
                acao.hidden = tudo;
            };
            partes.push(el('ul', { class: 'leituras' }, leituras.map((refs, i) =>
                el('li', {}, el('label', {},
                    el('span', { class: 'secao' }, secao(refs)),
                    el('strong', {}, descrever(refs)),
                    el('span', { class: 'tamanho' }, tamanho(refs)),
                    el('span', { class: 'marca-lida' },
                        el('input', { type: 'checkbox', checked: foiLido(data, i), onchange: (e) => { marcar(data, i, e.target.checked); atualizar(); atualizarSemana(); } }),
                        el('span', { class: 'quando-nao', 'aria-hidden': 'true' }, 'Marcar como lido'),
                        el('span', { class: 'quando-sim', 'aria-hidden': 'true' }, 'Lido')))))), estado, acao);
            atualizar();
        } else {
            partes.push(el('div', { class: 'cartao domingo' },
                el('h3', {}, 'Domingo, dia do Senhor'),
                el('p', {}, 'Não há leitura marcada. Aproveite o dia para cultuar com a sua igreja.')));
        }

        function atualizarSemana() {
            document.querySelector('.semana a.atual')?.classList.toggle('feito', completo(data));
        }

        const pendentes = atrasadas();
        if (pendentes.length) {
            partes.push(el('p', { class: 'atraso' }, pendentes.length === 1 ? '1 leitura de dias anteriores ficou para trás. ' : `${pendentes.length} leituras de dias anteriores ficaram para trás. `,
                el('a', { href: '#/dia/' + pendentes[0][0] }, 'Retomar de onde parei')));
        }
        if (data !== limitar(hoje())) partes.push(el('p', { class: 'centro' }, el('a', { href: '#/hoje' }, hoje() < inicio() ? 'Ir para o primeiro dia' : 'Voltar para hoje')));
        return partes;
    };

    /* ---------- tela: plano do ano (um mês por vez) ---------- */
    let mesVisto = null;
    const telaPlano = () => {
        mesVisto ??= paraData(limitar(hoje())).getMonth();
        const tela = el('div');
        const desenhar = (foco) => {
            const dias = datas.filter((d) => paraData(d).getMonth() === mesVisto);
            const trocar = (n) => () => { mesVisto += n; desenhar(n); };
            const seta = (n, texto, rotulo) => el('button', { type: 'button', class: 'seta', 'aria-label': rotulo, disabled: mesVisto + n < 0 || mesVisto + n > 11, onclick: trocar(n) }, texto);
            const primeiro = `${plano.ano}-${String(mesVisto + 1).padStart(2, '0')}-01`;
            const tamanho = new Date(plano.ano, mesVisto + 1, 0).getDate();
            tela.replaceChildren(
                el('div', { class: 'dia' }, seta(-1, '‹', 'Mês anterior'),
                    el('h2', { 'aria-live': 'polite' }, el('small', {}, `${dias.filter(completo).length} de ${dias.length} dias lidos`), meses[mesVisto]),
                    seta(1, '›', 'Próximo mês')),
                el('div', { class: 'calendario' },
                    semana.map((s) => el('small', { 'aria-hidden': 'true' }, s.slice(0, 3))),
                    Array.from({ length: paraData(primeiro).getDay() }, () => el('span')),
                    Array.from({ length: tamanho }, (_, n) => {
                        const d = somar(primeiro, n);
                        if (!plano.dias[d]) return el('span', { class: 'livre' }, String(n + 1));
                        const lidas = lidasNoDia(d);
                        const classes = [completo(d) ? 'feito' : lidas ? 'parcial' : d < hoje() && 'atrasado', d === hoje() && 'hoje'].filter(Boolean).join(' ');
                        return el('a', { href: '#/dia/' + d, class: classes || null, 'aria-label': `${porExtenso(d)}: ${plano.dias[d].map(descrever).join(', ')}. ${lidas} de ${plano.dias[d].length} lidas` }, String(n + 1));
                    })),
                el('ul', { class: 'legenda' }, ['feito Lido', 'parcial Em parte', 'atrasado Atrasado', 'hoje Hoje'].map((t) => {
                    const [c, ...r] = t.split(' ');
                    return el('li', {}, el('i', { class: c }), r.join(' '));
                })));
            if (foco) tela.querySelectorAll('.dia button')[foco < 0 ? 0 : 1].focus();
        };
        desenhar();
        return [tela];
    };

    const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

    /* ---------- tela: sobre ---------- */
    const telaSobre = () => {
        return [
            el('h2', {}, 'Orientações para a leitura'),
            document.getElementById('apresentacao').content.cloneNode(true),
            !instalado() && el('section', { class: 'cartao' }, el('h3', {}, 'Instalar no celular'),
                el('p', {}, 'Coloque o app na tela inicial, ao lado dos outros aplicativos.'),
                el('div', { class: 'linha' },
                    pedidoDeInstalacao && el('button', { type: 'button', class: 'botao cheio', onclick: async () => {
                        pedidoDeInstalacao.prompt();
                        await pedidoDeInstalacao.userChoice;
                        pedidoDeInstalacao = null;
                        navegar();
                    } }, 'Instalar agora'),
                    el('a', { class: 'botao', href: cfg.instalar }, 'Ver o passo a passo'))),
            el('p', { class: 'credito' }, 'Suas marcações ficam guardadas só neste aparelho.'),
        ].filter(Boolean);
    };

    /* ---------- navegação ---------- */
    const navegar = () => {
        const [, rota, a] = location.hash.split('/');
        const data = /^\d{4}-\d{2}-\d{2}$/.test(a || '') ? a : hoje();
        const aba = { plano: 'plano', sobre: 'sobre' }[rota] || 'dia';
        const conteudo = rota === 'plano' ? telaPlano() : rota === 'sobre' ? telaSobre() : telaDia(data);
        tela.replaceChildren(...conteudo);
        for (const link of document.querySelectorAll('.abas a')) {
            link.dataset.aba === aba ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
        }
        scrollTo(0, 0);
    };

    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoDeInstalacao = e; if (plano && location.hash === '#/sobre') navegar(); });

    const iniciar = async () => {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register(cfg.sw, { scope: cfg.app }).catch(() => {});
        }
        try {
            plano = await (await fetch(cfg.plano)).json();
        } catch {
            tela.replaceChildren(el('p', { class: 'vazio' }, 'Não foi possível carregar o plano. Confira a internet e abra de novo.'));
            return;
        }
        datas = Object.keys(plano.dias);
        mostrarProgresso();
        addEventListener('hashchange', navegar);
        navegar();

        // Virada do dia com o app aberto: atualiza o "hoje" e o mês do plano.
        let diaAberto = hoje();
        const virarDia = (voltando) => {
            if (document.hidden || diaAberto === hoje()) return;
            diaAberto = hoje();
            mesVisto = null;
            // Quem volta ao app cai na leitura de hoje; com a tela aberta, um dia escolhido não é trocado.
            voltando && location.hash.startsWith('#/dia/') ? (location.hash = '#/hoje') : navegar();
        };
        document.addEventListener('visibilitychange', () => virarDia(true));
        setInterval(() => virarDia(false), 30000);
    };
    iniciar();
})();
