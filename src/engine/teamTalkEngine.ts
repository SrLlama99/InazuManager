import { GameDatabase, Player, Position } from '../types/game';
import { LiveMatchState, LivePlayerState } from './matchEngine';
import { clamp, generateId } from './utils';

export type TeamTalkPhase = 'prematch' | 'halftime';
export type TeamTalkScope = 'all' | 'position' | 'individual';
export type TeamTalkTone =
  | 'Apasionado'
  | 'Exigente'
  | 'Calmado'
  | 'Táctico'
  | 'Elogio'
  | 'Bronca';

export type TeamTalkMood = NonNullable<LivePlayerState['talkMood']>;

export interface TeamTalkOption {
  id: string;
  tone: TeamTalkTone;
  label: string;
  speech: string;
  hint: string;
}

export interface PlayerTalkReaction {
  playerId: string;
  playerName: string;
  position: Position;
  mood: TeamTalkMood;
  boostDelta: number;
  ptBonus: number;
  peBonus: number;
}

export const MOOD_META: Record<
  TeamTalkMood,
  { label: string; emoji: string; badgeClass: string }
> = {
  encendido: {
    label: 'Encendido',
    emoji: '🔥',
    badgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400',
  },
  motivado: {
    label: 'Motivado',
    emoji: '⚡',
    badgeClass: 'bg-yellow-400/25 text-yellow-200 border-yellow-400',
  },
  concentrado: {
    label: 'Concentrado',
    emoji: '🎯',
    badgeClass: 'bg-sky-500/25 text-sky-200 border-sky-400',
  },
  indiferente: {
    label: 'Sin reacción',
    emoji: '😐',
    badgeClass: 'bg-slate-600/30 text-slate-300 border-slate-500',
  },
  nervioso: {
    label: 'Nervioso',
    emoji: '😰',
    badgeClass: 'bg-amber-500/25 text-amber-200 border-amber-400',
  },
  molesto: {
    label: 'Molesto',
    emoji: '😠',
    badgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400',
  },
};

export const POSITION_LABELS_ES: Record<Position, string> = {
  PR: 'Portería (PR)',
  DF: 'Defensa (DF)',
  MC: 'Mediocampo (MC)',
  DL: 'Delantera (DL)',
};

export function getTeamTalkOptions(
  phase: TeamTalkPhase,
  scope: TeamTalkScope,
  scoreDiff: number, // userGoals - oppGoals
  positionTarget?: Position,
  playerTarget?: Player
): TeamTalkOption[] {
  const targetLabel =
    scope === 'individual' && playerTarget
      ? playerTarget.name
      : scope === 'position' && positionTarget
      ? POSITION_LABELS_ES[positionTarget]
      : 'todo el vestuario';

  if (phase === 'prematch') {
    if (scope === 'position' && positionTarget) {
      const posLines: Record<Position, { passion: string; tactical: string; demand: string }> = {
        PR: {
          passion: 'Hoy eres nuestro muro bajo palos. ¡Demuestra que nadie puede batirte!',
          tactical: 'Asegura el bloque defensivo, mide tus salidas y gestiona bien tus PT en las paradas.',
          demand: 'Necesito una actuación impecable hoy: cero errores en el área.',
        },
        DF: {
          passion: '¡Cerrad cada espacio y dejad el alma en cada entrada por este escudo!',
          tactical: 'Mantened la línea junta, basculad con orden y cortad sus pases al hueco.',
          demand: 'Hoy quiero una defensa infranqueable; no concedáis ni un metro al rival.',
        },
        MC: {
          passion: '¡El partido se gana en el centro del campo! Dominad el ritmo y encended al equipo.',
          tactical: 'Ofreced siempre líneas de pase limpias y conectad con las bandas y los delanteros.',
          demand: 'Os exijo controlar la posesión y no perder balones comprometidos.',
        },
        DL: {
          passion: '¡Salid con hambre de gol! Desatad vuestras Supertécnicas en cuanto veáis puerta.',
          tactical: 'Tirad desmarques constantes entre los centrales y buscad los espacios al primer toque.',
          demand: 'Hoy tenéis que marcar diferencias arriba; no perdonéis las ocasiones.',
        },
      };
      const lines = posLines[positionTarget];
      return [
        {
          id: 'pre_pos_passion',
          tone: 'Apasionado',
          label: 'Encender la línea',
          speech: lines.passion,
          hint: 'Alto impulso ofensivo y +PT extra si conecta con su moral.',
        },
        {
          id: 'pre_pos_tactical',
          tone: 'Táctico',
          label: 'Consigna táctica',
          speech: lines.tactical,
          hint: 'Efecto muy seguro y estable (Concentración).',
        },
        {
          id: 'pre_pos_demand',
          tone: 'Exigente',
          label: 'Máxima exigencia',
          speech: lines.demand,
          hint: 'Gran plus a jugadores seguros, riesgo de nervios en moral baja.',
        },
        {
          id: 'pre_pos_calm',
          tone: 'Calmado',
          label: 'Quitar presión',
          speech: `Jugad sin miedo, ${targetLabel}: confío plenamente en vuestro talento.`,
          hint: 'Calma a jugadores tensos y garantiza rendimiento constante.',
        },
      ];
    }

    if (scope === 'individual' && playerTarget) {
      return [
        {
          id: 'pre_ind_star',
          tone: 'Apasionado',
          label: 'Confianza total',
          speech: `${playerTarget.name}, hoy es tu partido. Confío en que vas a marcar diferencias.`,
          hint: 'Gran impulso de motivación y +PT.',
        },
        {
          id: 'pre_ind_calm',
          tone: 'Calmado',
          label: 'Sin presión',
          speech: `Sal a disfrutar, ${playerTarget.name}. No te presiones y confía en tu fútbol.`,
          hint: 'Ideal para jóvenes o jugadores con moral baja.',
        },
        {
          id: 'pre_ind_demand',
          tone: 'Exigente',
          label: 'Pedir un paso adelante',
          speech: `${playerTarget.name}, sé lo que vales y hoy necesito tu mejor versión desde el minuto 1.`,
          hint: 'Puede encender a estrellas, pero poner nervioso si tiene poca moral.',
        },
        {
          id: 'pre_ind_tactical',
          tone: 'Táctico',
          label: 'Rol clave en el plan',
          speech: `Concéntrate en tu zona y apoya a tus compañeros, ${playerTarget.name}; eres vital en el esquema.`,
          hint: 'Bonificación segura de concentración.',
        },
      ];
    }

    return [
      {
        id: 'pre_all_passion',
        tone: 'Apasionado',
        label: '¡A por ellos por el escudo!',
        speech: '¡Escuchadme todos! Salid al césped con orgullo, dejadlo todo y demostrad qué es el auténtico fútbol Inazuma!',
        hint: 'Muy efectivo para encender al vestuario (+rendimiento y +PT).',
      },
      {
        id: 'pre_all_demand',
        tone: 'Exigente',
        label: 'Exigir la victoria',
        speech: 'Somos superiores y hoy solo nos vale ganar. Quiero intensidad máxima desde el pitido inicial.',
        hint: 'Gran empuje si la moral está alta; riesgo de presión en jugadores inseguros.',
      },
      {
        id: 'pre_all_tactical',
        tone: 'Táctico',
        label: 'Disciplina y plan de partido',
        speech: 'Cabeza fría: respetad las posiciones, moved rápido el balón y aprovechad vuestras Supertécnicas en el momento justo.',
        hint: 'Mejora estable y sin riesgos para toda la plantilla.',
      },
      {
        id: 'pre_all_calm',
        tone: 'Calmado',
        label: 'Quitar presión al grupo',
        speech: 'Salid a disfrutar del fútbol sin nervios. Confío en cada uno de vosotros pase lo que pase.',
        hint: 'Ayuda especialmente si el equipo llega tocado de moral.',
      },
    ];
  }

  // HALFTIME TALKS (adapted to live scoreDiff!)
  if (scoreDiff > 0) {
    return [
      {
        id: 'ht_win_praise',
        tone: 'Elogio',
        label: 'Elogiar la gran 1ª parte',
        speech: `¡Fantástica primera parte, ${targetLabel}! Estoy orgulloso de vosotros; seguid jugando así y el partido es nuestro.`,
        hint: 'Sube la motivación y mantiene el impulso ganador.',
      },
      {
        id: 'ht_win_focus',
        tone: 'Táctico',
        label: 'No confiarse ni un segundo',
        speech: 'Vamos ganando, pero todavía quedan minutos duros. Nada de relajarse: concentración máxima y control del partido.',
        hint: 'Excelente concentración y +PE táctico para cerrar el marcador.',
      },
      {
        id: 'ht_win_demand',
        tone: 'Exigente',
        label: 'Ir a sentenciar con más goles',
        speech: 'No me conformo con esta ventaja: salid a por otro gol y sentenciad el encuentro cuanto antes.',
        hint: 'Alto techo ofensivo, aunque puede molestar a jugadores cansados.',
      },
    ];
  }

  if (scoreDiff === 0) {
    return [
      {
        id: 'ht_draw_passion',
        tone: 'Apasionado',
        label: '¡El partido es nuestro!',
        speech: `¡Vamos, ${targetLabel}! Estamos compitiendo muy bien; un empujón más en esta segunda parte y nos llevamos la victoria.`,
        hint: 'Dispara la motivación y el empuje ofensivo.',
      },
      {
        id: 'ht_draw_tactical',
        tone: 'Táctico',
        label: 'Ajustar el juego y paciencia',
        speech: 'El empate es justo por ahora. Mantened la calma, afinad los pases y esperad el hueco para golpear.',
        hint: 'Bonificación segura de concentración sin riesgos.',
      },
      {
        id: 'ht_draw_demand',
        tone: 'Exigente',
        label: 'Pedir mucho más carácter',
        speech: 'Podemos hacerlo bastante mejor que esto. Quiero ver mucha más garra y determinación tras el descanso.',
        hint: 'Despierta a jugadores con nota baja; arriesgado con los que ya brillan.',
      },
    ];
  }

  // Losing at halftime (scoreDiff < 0)
  return [
    {
      id: 'ht_lose_passion',
      tone: 'Apasionado',
      label: '¡Espíritu de remontada!',
      speech: `¡Arriba esas cabezas, ${targetLabel}! ¡Todavía podemos darle la vuelta al marcador si luchamos juntos hasta el último segundo!`,
      hint: 'Muy potente para levantar el ánimo y recuperar +PT/+PE.',
    },
    {
      id: 'ht_lose_hairdryer',
      tone: 'Bronca',
      label: 'Sacudida / Bronca en el vestuario',
      speech: '¡Esta primera parte es inaceptable! Os estáis dejando pasar por encima: salid ahí fuera y demostrad vuestro orgullo YA.',
      hint: 'Alto riesgo/recompensa: puede encender furiosamente al equipo o molestar a algunos.',
    },
    {
      id: 'ht_lose_calm',
      tone: 'Calmado',
      label: 'Calma y confianza',
      speech: 'No pasa nada, seguimos vivos en el partido. Jugad con tranquilidad, corregid los fallos y llegará el empate.',
      hint: 'Quita los nervios y estabiliza a los jugadores más tocados.',
    },
  ];
}

export function applyTeamTalkToMatch(
  prev: LiveMatchState,
  db: GameDatabase,
  userTeamId: string,
  phase: TeamTalkPhase,
  scope: TeamTalkScope,
  option: TeamTalkOption,
  positionTarget?: Position,
  individualPlayerId?: string
): { nextState: LiveMatchState; reactions: PlayerTalkReaction[] } {
  const next = structuredClone(prev);
  const isHome = userTeamId === next.homeTeamId;
  const userLineup = isHome ? next.homeLineup : next.awayLineup;
  const userGoals = isHome ? next.homeGoals : next.awayGoals;
  const oppGoals = isHome ? next.awayGoals : next.homeGoals;
  const scoreDiff = userGoals - oppGoals;

  const targetIds = userLineup.filter((pid) => {
    if (scope === 'all') return true;
    if (scope === 'individual') return pid === individualPlayerId;
    if (scope === 'position' && positionTarget) {
      const p = db.players.find((pl) => pl.id === pid);
      return p?.position === positionTarget;
    }
    return false;
  });

  // Scope precision multiplier: individual & position talks hit more personally!
  const scopeBonus = scope === 'individual' ? 0.03 : scope === 'position' ? 0.015 : 0;
  const reactions: PlayerTalkReaction[] = [];

  for (const pid of targetIds) {
    const lp = next.players[pid];
    const p = db.players.find((pl) => pl.id === pid);
    if (!lp || !p) continue;

    const morale = p.morale;
    const rating = lp.rating;
    const roll = Math.random();

    let mood: TeamTalkMood = 'concentrado';
    let delta = 0.05;
    let ptBonus = 0;
    let peBonus = 0;

    if (option.tone === 'Apasionado') {
      if (morale >= 65 || roll < 0.58) {
        mood = roll < 0.5 ? 'encendido' : 'motivado';
        delta = mood === 'encendido' ? 0.11 : 0.08;
        ptBonus = mood === 'encendido' ? 8 : 4;
        peBonus = phase === 'halftime' ? 6 : 0;
      } else {
        mood = 'concentrado';
        delta = 0.04;
      }
    } else if (option.tone === 'Táctico') {
      mood = roll < 0.25 ? 'motivado' : 'concentrado';
      delta = mood === 'motivado' ? 0.08 : 0.06;
      peBonus = phase === 'halftime' ? 5 : 0;
    } else if (option.tone === 'Calmado') {
      if (morale < 65 || scoreDiff < 0 || roll < 0.65) {
        mood = roll < 0.45 ? 'motivado' : 'concentrado';
        delta = 0.065;
        ptBonus = 3;
      } else {
        mood = 'indiferente';
        delta = 0.015;
      }
    } else if (option.tone === 'Elogio') {
      if (rating >= 6.4 || scoreDiff > 0) {
        mood = roll < 0.52 ? 'encendido' : 'motivado';
        delta = mood === 'encendido' ? 0.10 : 0.075;
        ptBonus = 5;
      } else {
        mood = 'concentrado';
        delta = 0.04;
      }
    } else if (option.tone === 'Exigente') {
      if ((phase === 'halftime' && rating < 6.4) || morale >= 74) {
        mood = roll < 0.55 ? 'encendido' : 'motivado';
        delta = mood === 'encendido' ? 0.12 : 0.08;
        ptBonus = 6;
      } else if (morale < 58 && roll < 0.55) {
        mood = 'nervioso';
        delta = -0.05;
      } else {
        mood = 'concentrado';
        delta = 0.04;
      }
    } else if (option.tone === 'Bronca') {
      if (scoreDiff < 0 && (rating < 6.6 || morale >= 65) && roll < 0.68) {
        mood = 'encendido';
        delta = 0.13;
        ptBonus = 10;
        peBonus = 8;
      } else if (roll < 0.65) {
        mood = 'molesto';
        delta = -0.07;
      } else {
        mood = 'nervioso';
        delta = -0.04;
      }
    }

    const finalDelta = delta > 0 ? delta + scopeBonus : delta;
    lp.talkBoost = clamp(Number(((lp.talkBoost || 0) + finalDelta).toFixed(3)), -0.1, 0.16);
    lp.talkMood = mood;
    if (ptBonus > 0) lp.pt = Math.min(lp.maxPt, lp.pt + ptBonus);
    if (peBonus > 0) lp.pe = Math.min(lp.maxPe, lp.pe + peBonus);

    reactions.push({
      playerId: p.id,
      playerName: p.name,
      position: p.position,
      mood,
      boostDelta: finalDelta,
      ptBonus,
      peBonus,
    });
  }

  if (phase === 'prematch') next.preMatchTalkDone = true;
  if (phase === 'halftime') next.halfTimeTalkDone = true;

  const positiveCount = reactions.filter((r) => r.boostDelta >= 0.04).length;
  const scopeDesc =
    scope === 'all'
      ? 'todo el vestuario'
      : scope === 'position' && positionTarget
      ? POSITION_LABELS_ES[positionTarget]
      : reactions[0]?.playerName || 'un jugador';

  next.events.unshift({
    id: generateId('ev'),
    minute: Math.floor(next.minute),
    type: 'kickoff',
    teamId: userTeamId,
    text: `🗣️ Charla (${phase === 'prematch' ? 'Prepartido' : 'Descanso'} · ${option.tone}) a ${scopeDesc}: ${positiveCount}/${reactions.length} jugadores respondieron positivamente.`,
  });

  return { nextState: next, reactions };
}
