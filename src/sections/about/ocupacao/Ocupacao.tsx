import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ComponentType } from 'react';
import type { AreaOcupacao } from '~/content';
import { useT } from '~/i18n/useLanguage';
import { ateParar, estadoCard, fioAte, type Ritmo } from './estado';
import { CLAWD, NOITE } from './gerado';
import { Claude } from './icones/Claude';
import { NoiteEstrelada } from './icones/NoiteEstrelada';
import type { IconeProps } from './icones/Planta';
import { Planta } from './icones/Planta';
import { Requisicao } from './icones/Requisicao';
import styles from './Ocupacao.module.css';

const ICONES: Record<AreaOcupacao['key'], ComponentType<IconeProps>> = {
  software: Planta,
  design: NoiteEstrelada,
  fullstack: Requisicao,
  ia: Claude,
};

/**
 * O ritmo de cada ícone, para ele parar no fim do ciclo em curso, e não no meio:
 * a Planta se monta em 1,5s e os pacotes se revezam a cada 3,2s; a Noite se desenha
 * em `NOITE.total` e as estrelas piscam a cada 1,8s; a Requisição e o Claude são
 * laços do começo ao fim.
 */
const RITMOS: Record<AreaOcupacao['key'], Ritmo> = {
  software: { inicio: 1.5, ciclo: 3.2 },
  design: { inicio: NOITE.total, ciclo: 1.8 },
  fullstack: { inicio: 0, ciclo: 2.4 },
  ia: { inicio: 0, ciclo: CLAWD.total },
};

/** Todo título em duas linhas, quebrando na primeira palavra; o espaço fica para o leitor de tela. */
function duasLinhas(titulo: string) {
  const i = titulo.indexOf(' ');
  if (i < 0) return titulo;
  return (
    <>
      {titulo.slice(0, i)}{' '}
      <span className={styles.linha2}>{titulo.slice(i + 1)}</span>
    </>
  );
}

/** Quanto, no máximo, o ícone continua depois que o card fecha (segundos). */
const LIMITE_SAIDA = 4;

const COM_MOUSE = '(hover: hover)';
const assinarMouse = (aviso: () => void) => {
  const mq = matchMedia(COM_MOUSE);
  mq.addEventListener('change', aviso);
  return () => mq.removeEventListener('change', aviso);
};

/**
 * A ocupação, no topo do relatório: as quatro áreas numa linha, ligadas por um
 * fio. Apontar, focar ou clicar uma área abre a descrição embaixo, anima o ícone
 * e acende o fio do começo até ela. É a frase "de ponta a ponta" desenhada.
 *
 * Fora de cena (`ativo` falso) tudo pausa: um card fixado deixaria os laços dos
 * ícones rodando, e a pausa geral de `.bloco` perde para os `animation` deles.
 */
export function Ocupacao({ ativo }: { ativo: boolean }) {
  const t = useT();
  const { ocupacao, reservado } = t.sobre;
  const temMouse = useSyncExternalStore(assinarMouse, () => matchMedia(COM_MOUSE).matches, () => true);
  const [fixos, setFixos] = useState<ReadonlySet<AreaOcupacao['key']>>(() => new Set());
  const [apontado, setApontado] = useState<AreaOcupacao['key'] | null>(null);
  const [focado, setFocado] = useState<AreaOcupacao['key'] | null>(null);

  const abertos = ocupacao.areas.map((a) =>
    estadoCard({ fixo: fixos.has(a.key), apontado: apontado === a.key, focoVisivel: focado === a.key, temMouse }),
  );
  const ate = fioAte(abertos);
  const alternar = (key: AreaOcupacao['key']) =>
    setFixos((antes) => {
      const depois = new Set(antes);
      if (!depois.delete(key)) depois.add(key);
      return depois;
    });

  return (
    <div
      className={styles.esteira}
      data-algum={ate >= 0 || undefined}
      data-pausado={!ativo || undefined}
      style={{ '--ate': Math.max(ate, 0) / Math.max(ocupacao.areas.length - 1, 1) } as CSSProperties}
    >
      <ol className={styles.lista} aria-label={ocupacao.titulo}>
      {ocupacao.areas.map((area, i) => (
        <Card
          key={area.key}
          area={area}
          numero={String(i + 1).padStart(2, '0')}
          aberto={abertos[i]}
          aceso={i <= ate}
          fioSegue={i < ate}
          reservado={reservado}
          aoApontar={(dentro) => setApontado(dentro ? area.key : null)}
          aoFocar={(visivel) => setFocado(visivel ? area.key : null)}
          aoClicar={() => alternar(area.key)}
        />
      ))}
      </ol>
      {/* o fio do desktop: uma linha só, com o ponto que corre de ponta a ponta */}
      <div className={styles.fio} aria-hidden="true">
        <span className={styles.corre} />
      </div>
    </div>
  );
}

interface CardProps {
  area: AreaOcupacao;
  numero: string;
  aberto: boolean;
  /** o losango deste card está aceso (ele ou um depois dele está aberto) */
  aceso: boolean;
  /** o trecho do fio que sai deste card está aceso (celular) */
  fioSegue: boolean;
  reservado: string;
  aoApontar: (dentro: boolean) => void;
  aoFocar: (visivel: boolean) => void;
  aoClicar: () => void;
}

function Card({ area, numero, aberto, aceso, fioSegue, reservado, aoApontar, aoFocar, aoClicar }: CardProps) {
  const id = useId();
  const Icone = ICONES[area.key];
  // o ícone acende junto com o card, mas ao fechar termina o ciclo em curso antes de parar
  const [vivo, setVivo] = useState(false);
  if (aberto && !vivo) setVivo(true);
  const desde = useRef(0);

  useEffect(() => {
    if (vivo) desde.current = performance.now();
  }, [vivo]);

  useEffect(() => {
    if (aberto || !vivo) return;
    const decorrido = (performance.now() - desde.current) / 1000;
    const espera = Math.min(ateParar(decorrido, RITMOS[area.key]), LIMITE_SAIDA);
    const prazo = setTimeout(() => setVivo(false), espera * 1000);
    return () => clearTimeout(prazo);
  }, [aberto, vivo, area.key]);

  return (
    <li
      className={styles.card}
      data-aberto={aberto || undefined}
      data-aceso={aceso || undefined}
      data-fio-segue={fioSegue || undefined}
      onPointerEnter={() => aoApontar(true)}
      onPointerLeave={() => aoApontar(false)}
    >
      <button
        type="button"
        className={styles.botao}
        aria-expanded={aberto}
        aria-controls={id}
        onClick={aoClicar}
        onFocus={(e) => aoFocar(e.currentTarget.matches(':focus-visible'))}
        onBlur={() => aoFocar(false)}
      >
        <span className={styles.icone}>
          <Icone vivo={vivo} />
        </span>
        <span className={styles.no} aria-hidden="true" />
        <span className={styles.num} aria-hidden="true">
          {numero}
        </span>
        <span className={styles.titulo}>{duasLinhas(area.titulo)}</span>
      </button>
      <div id={id} className={styles.desc} inert={!aberto || undefined}>
        <div>
          {area.descricao ? (
            <p className={styles.texto}>{area.descricao}</p>
          ) : (
            <p className={`${styles.texto} ${styles.reservado}`}>{reservado}</p>
          )}
        </div>
      </div>
    </li>
  );
}
