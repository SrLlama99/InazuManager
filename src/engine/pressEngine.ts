import {
  CareerState,
  Fixture,
  Player,
  PressConference,
  PressConferenceRecord,
  PressQuestion,
} from '../types/game';
import { clamp, generateId } from './utils';
import { CAREER_START_DATE, formatShortDate } from './calendarEngine';

export function createPresentationPressConference(career: CareerState): PressConference {
  const isNational = career.careerMode === 'national';
  const club = career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const nt = career.managedNationalTeamId
    ? career.international?.teams.find((t) => t.id === career.managedNationalTeamId)
    : null;
  const entityName = isNational && nt ? nt.name : club.name;
  const curDate = career.currentDate || CAREER_START_DATE;

  return {
    id: generateId('press'),
    type: 'presentacion',
    title: `Rueda de Prensa de Presentación · ${entityName}`,
    subtitle: `${career.managerName} comparece ante los medios en su primer día al mando.`,
    date: curDate,
    questions: [
      {
        id: 'q_pres_1',
        journalist: 'Chester Horse Jr.',
        outlet: 'Fútbol Frontier TV',
        question: `¡Bienvenido, ${career.managerName}! ¿Qué objetivo te marcas en esta primera temporada con ${entityName}?`,
        options: [
          {
            id: 'opt_amb',
            text: 'Venimos a ganarlo absolutamente todo. Este equipo nació para levantar trofeos.',
            tone: 'Ambicioso',
            headlineQuote: `"Venimos a ganarlo todo con ${entityName}"`,
            moraleDelta: 3,
            boardDelta: 3,
            fanDelta: 5,
          },
          {
            id: 'opt_dip',
            text: 'Iremos partido a partido con humildad, construyendo una identidad sólida.',
            tone: 'Diplomático',
            headlineQuote: `"Construiremos un ${entityName} sólido partido a partido"`,
            moraleDelta: 2,
            boardDelta: 2,
            fanDelta: 2,
          },
          {
            id: 'opt_mot',
            text: 'Quiero un fútbol espectacular, lleno de Supertécnicas y que haga vibrar a la grada.',
            tone: 'Motivador',
            headlineQuote: `"Haremos vibrar al estadio con nuestras Supertécnicas"`,
            moraleDelta: 4,
            boardDelta: 1,
            fanDelta: 4,
          },
        ],
      },
      {
        id: 'q_pres_2',
        journalist: 'Celia Hills',
        outlet: 'Periódico Deportivo Inazuma',
        question: isNational
          ? '¿En qué criterios te basarás para confeccionar tus convocatorias internacionales?'
          : 'El mercado de verano está abierto. ¿Cómo planeas trabajar con la plantilla actual?',
        options: [
          {
            id: 'opt_trust',
            text: 'Confío plenamente en el talento que ya tenemos. Cada jugador tendrá su oportunidad.',
            tone: 'Protector',
            headlineQuote: `"Confío al 100% en los jugadores que ya están aquí"`,
            moraleDelta: 5,
            boardDelta: 1,
            fanDelta: 2,
          },
          {
            id: 'opt_youth',
            text: 'Apostaremos fuerte por jóvenes promesas, entrenamientos intensos y desarrollo de potencial.',
            tone: 'Motivador',
            headlineQuote: `"El futuro de ${entityName} pasa por las jóvenes promesas"`,
            moraleDelta: 3,
            boardDelta: 3,
            fanDelta: 3,
          },
          {
            id: 'opt_demanding',
            text: 'Aquí nadie tiene el puesto asegurado: jugará quien demuestre hambre en cada entrenamiento.',
            tone: 'Ambicioso',
            headlineQuote: `"Nadie tiene el puesto asegurado en ${entityName}"`,
            moraleDelta: -1,
            boardDelta: 4,
            fanDelta: 2,
          },
        ],
      },
      {
        id: 'q_pres_3',
        journalist: 'Hector Prensa',
        outlet: 'Diario Relámpago',
        question: `Por último, ¿qué mensaje le envías hoy a la afición de ${entityName}?`,
        options: [
          {
            id: 'opt_fans_fire',
            text: 'Que llenen el estadio desde el primer día: vamos a dejarnos el alma en cada balón.',
            tone: 'Motivador',
            headlineQuote: `"Nos dejaremos el alma por esta afición"`,
            moraleDelta: 3,
            boardDelta: 1,
            fanDelta: 6,
          },
          {
            id: 'opt_fans_calm',
            text: 'Les pido unión y apoyo incluso en los momentos duros; juntos seremos imparables.',
            tone: 'Diplomático',
            headlineQuote: `"Con la afición unida seremos imparables"`,
            moraleDelta: 2,
            boardDelta: 2,
            fanDelta: 4,
          },
          {
            id: 'opt_fans_rival',
            text: 'Que se preparen los rivales: ha comenzado una nueva era en el fútbol.',
            tone: 'Ambicioso',
            headlineQuote: `"Que se preparen los rivales: empieza nuestra era"`,
            moraleDelta: 3,
            boardDelta: 0,
            fanDelta: 5,
          },
        ],
      },
    ],
  };
}

export function createPreMatchPressConference(
  career: CareerState,
  fixture: Fixture
): PressConference {
  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const isHome = fixture.homeTeamId === userTeam.id;
  const oppTeam = career.database.teams.find(
    (t) => t.id === (isHome ? fixture.awayTeamId : fixture.homeTeamId)
  );
  const oppName = oppTeam?.name || 'el rival';
  const curDate = career.currentDate || CAREER_START_DATE;

  return {
    id: generateId('press'),
    type: 'prepartido',
    title: `Previa: ${isHome ? userTeam.shortName : oppTeam?.shortName} vs ${isHome ? oppTeam?.shortName : userTeam.shortName}`,
    subtitle: fixture.isFriendly
      ? `Rueda de prensa previa al amistoso ante ${oppName}.`
      : `Rueda de prensa previa a la Jornada ${fixture.round} contra ${oppName}.`,
    date: curDate,
    fixtureId: fixture.id,
    questions: [
      {
        id: 'q_pre_1',
        journalist: 'Chester Horse Jr.',
        outlet: 'Fútbol Frontier TV',
        question: `Míster, hoy os medís a ${oppName} ${isHome ? `en ${userTeam.stadium}` : `como visitantes en ${oppTeam?.stadium}`}. ¿Cómo ves al rival?`,
        options: [
          {
            id: 'opt_pre_conf',
            text: `Respetamos a ${oppName}, pero si jugamos a nuestro nivel somos superiores y vamos a por la victoria.`,
            tone: 'Ambicioso',
            headlineQuote: `"Si jugamos a nuestro nivel somos superiores a ${oppName}"`,
            moraleDelta: 3,
            boardDelta: 1,
            fanDelta: 4,
          },
          {
            id: 'opt_pre_resp',
            text: `${oppName} es un rival muy peligroso con grandes Supertécnicas. Habrá que estar concentrados al máximo.`,
            tone: 'Diplomático',
            headlineQuote: `"Habrá máxima concentración ante un peligroso ${oppName}"`,
            moraleDelta: 1,
            boardDelta: 2,
            fanDelta: 1,
          },
          {
            id: 'opt_pre_mind',
            text: `La presión la tienen ellos. Nosotros salimos sin miedo y a disfrutar del fútbol.`,
            tone: 'Motivador',
            headlineQuote: `"Toda la presión es para ${oppName}; nosotros vamos sin miedo"`,
            moraleDelta: 4,
            boardDelta: 0,
            fanDelta: 3,
          },
        ],
      },
      {
        id: 'q_pre_2',
        journalist: 'Celia Hills',
        outlet: 'Periódico Deportivo Inazuma',
        question: '¿Qué clave táctica puede decidir el encuentro de hoy?',
        options: [
          {
            id: 'opt_tac_atk',
            text: 'Saldremos a presionar arriba y desatar nuestras mejores Supertécnicas desde el primer minuto.',
            tone: 'Motivador',
            headlineQuote: `"Saldremos a por el partido con Supertécnicas desde el minuto 1"`,
            moraleDelta: 3,
            boardDelta: 1,
            fanDelta: 4,
          },
          {
            id: 'opt_tac_def',
            text: 'Mantener la portería a cero y gestionar bien el PE y el PT será decisivo.',
            tone: 'Diplomático',
            headlineQuote: `"La solidez defensiva y la gestión de PT serán la clave"`,
            moraleDelta: 2,
            boardDelta: 2,
            fanDelta: 1,
          },
          {
            id: 'opt_tac_secret',
            text: 'No voy a dar pistas al entrenador rival; lo veréis sobre el terreno de juego.',
            tone: 'Ambicioso',
            headlineQuote: `"No daré pistas a ${oppName}; hablaremos en el campo"`,
            moraleDelta: 1,
            boardDelta: 1,
            fanDelta: 3,
          },
        ],
      },
    ],
  };
}

export function createPostMatchPressConference(
  career: CareerState,
  fixture: Fixture,
  mvpPlayerId?: string
): PressConference {
  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const isHome = fixture.homeTeamId === userTeam.id;
  const oppTeam = career.database.teams.find(
    (t) => t.id === (isHome ? fixture.awayTeamId : fixture.homeTeamId)
  );
  const userGoals = isHome ? fixture.homeGoals : fixture.awayGoals;
  const oppGoals = isHome ? fixture.awayGoals : fixture.homeGoals;
  const outcome: 'win' | 'draw' | 'loss' =
    userGoals > oppGoals ? 'win' : userGoals < oppGoals ? 'loss' : 'draw';

  const mvpPlayer =
    (mvpPlayerId ? career.database.players.find((p) => p.id === mvpPlayerId) : null) ||
    career.database.players
      .filter((p) => p.teamId === userTeam.id && userTeam.lineup.includes(p.id))
      .sort((a, b) => b.seasonStats.goals - a.seasonStats.goals)[0];

  const scoreText = `${fixture.homeGoals}-${fixture.awayGoals}`;
  const oppName = oppTeam?.name || 'el rival';
  const curDate = career.currentDate || CAREER_START_DATE;

  const q1Text =
    outcome === 'win'
      ? `¡Gran victoria (${scoreText}) frente a ${oppName}! ¿Qué destacas de tu equipo hoy?`
      : outcome === 'draw'
      ? `Empate (${scoreText}) frente a ${oppName}. ¿Te deja buen sabor de boca o sabe a poco?`
      : `Derrota dura (${scoreText}) ante ${oppName}. ¿Qué ha fallado sobre el césped?`;

  const q1Options =
    outcome === 'win'
      ? [
          {
            id: 'opt_post_w1',
            text: 'Estoy orgullosísimo del vestuario. Han competido como auténticos campeones.',
            tone: 'Motivador' as const,
            headlineQuote: `"Orgulloso del equipo tras vencer a ${oppName} (${scoreText})"`,
            moraleDelta: 5,
            boardDelta: 2,
            fanDelta: 4,
          },
          {
            id: 'opt_post_w2',
            text: 'Es un gran triunfo, pero no podemos relajarnos: todavía hay detalles que pulir.',
            tone: 'Diplomático' as const,
            headlineQuote: `"Gran victoria, pero seguimos con los pies en el suelo"`,
            moraleDelta: 2,
            boardDelta: 3,
            fanDelta: 2,
          },
          {
            id: 'opt_post_w3',
            text: 'Esto es solo un aviso de lo que somos capaces cuando jugamos al 100%.',
            tone: 'Ambicioso' as const,
            headlineQuote: `"Esto es solo un aviso de lo que viene"`,
            moraleDelta: 3,
            boardDelta: 1,
            fanDelta: 5,
          },
        ]
      : outcome === 'draw'
      ? [
          {
            id: 'opt_post_d1',
            text: 'Sumamos y el equipo lo dio todo hasta el último minuto. Valoramos el esfuerzo.',
            tone: 'Protector' as const,
            headlineQuote: `"Valoro el esfuerzo del equipo en el empate ante ${oppName}"`,
            moraleDelta: 3,
            boardDelta: 1,
            fanDelta: 2,
          },
          {
            id: 'opt_post_d2',
            text: 'Merecimos más y nos faltó pegada arriba. Toca trabajar la definición esta semana.',
            tone: 'Autocrítico' as const,
            headlineQuote: `"Merecimos más ante ${oppName}; toca afinar la puntería"`,
            moraleDelta: -1,
            boardDelta: 2,
            fanDelta: 3,
          },
        ]
      : [
          {
            id: 'opt_post_l1',
            text: 'Asumo toda la responsabilidad como entrenador. Protejo al vestuario y nos levantaremos juntos.',
            tone: 'Protector' as const,
            headlineQuote: `"Asumo toda la responsabilidad; nos levantaremos más fuertes"`,
            moraleDelta: 4,
            boardDelta: -1,
            fanDelta: 3,
          },
          {
            id: 'opt_post_l2',
            text: 'No hemos estado al nivel que exige este escudo. Habrá que reaccionar ya en los entrenamientos.',
            tone: 'Autocrítico' as const,
            headlineQuote: `"No estuvimos a la altura del escudo; toca reaccionar ya"`,
            moraleDelta: -3,
            boardDelta: 3,
            fanDelta: 1,
          },
          {
            id: 'opt_post_l3',
            text: 'El fútbol tiene estos días; seguimos creyendo en nuestro plan y volveremos a ganar.',
            tone: 'Diplomático' as const,
            headlineQuote: `"Seguimos creyendo en nuestro plan pese al tropiezo"`,
            moraleDelta: 1,
            boardDelta: 1,
            fanDelta: 1,
          },
        ];

  const questions: PressQuestion[] = [
    {
      id: 'q_post_1',
      journalist: 'Chester Horse Jr.',
      outlet: 'Fútbol Frontier TV',
      question: q1Text,
      options: q1Options,
    },
  ];

  if (mvpPlayer) {
    questions.push({
      id: 'q_post_2',
      journalist: 'Celia Hills',
      outlet: 'Periódico Deportivo Inazuma',
      question: `¿Cómo valoras el papel de ${mvpPlayer.name} en el partido de hoy?`,
      options: [
        {
          id: 'opt_mvp_praise',
          text: `${mvpPlayer.name} ha estado sensacional; es una pieza clave y un ejemplo para sus compañeros.`,
          tone: 'Motivador',
          headlineQuote: `"${mvpPlayer.name} ha estado sensacional hoy"`,
          moraleDelta: 1,
          boardDelta: 1,
          fanDelta: 3,
          targetPlayerMoraleDelta: 8,
        },
        {
          id: 'opt_mvp_team',
          text: 'Ha trabajado muy bien, pero el mérito siempre es de todo el bloque.',
          tone: 'Diplomático',
          headlineQuote: `"El mérito siempre es de todo el bloque"`,
          moraleDelta: 3,
          boardDelta: 1,
          fanDelta: 1,
          targetPlayerMoraleDelta: 2,
        },
        {
          id: 'opt_mvp_push',
          text: `Sé que ${mvpPlayer.name} todavía puede dar mucho más; le exijo el máximo porque tiene talento de sobra.`,
          tone: 'Ambicioso',
          headlineQuote: `"A ${mvpPlayer.name} le exijo el máximo porque puede dar aún más"`,
          moraleDelta: 0,
          boardDelta: 2,
          fanDelta: 1,
          targetPlayerMoraleDelta: -2,
        },
      ],
    });
  }

  return {
    id: generateId('press'),
    type: 'postpartido',
    title: `Postpartido: ${userTeam.shortName} vs ${oppTeam?.shortName || 'Rival'} (${scoreText})`,
    subtitle: fixture.isFriendly
      ? `Declaraciones tras el partido amistoso frente a ${oppName}.`
      : `Comparecencia tras la Jornada ${fixture.round} frente a ${oppName}.`,
    date: curDate,
    fixtureId: fixture.id,
    targetPlayerId: mvpPlayer?.id,
    questions,
  };
}

export function createSigningPressConference(
  career: CareerState,
  player: Player,
  isLoan = false
): PressConference {
  const userTeam =
    career.database.teams.find((t) => t.id === career.userTeamId) || career.database.teams[0];
  const curDate = career.currentDate || CAREER_START_DATE;

  return {
    id: generateId('press'),
    type: 'fichaje',
    title: `Presentación de ${isLoan ? 'Cesión' : 'Fichaje'}: ${player.name}`,
    subtitle: `Los medios preguntan por la llegada de ${player.name} (${player.position}) a ${userTeam.name}.`,
    date: curDate,
    targetPlayerId: player.id,
    questions: [
      {
        id: 'q_sign_1',
        journalist: 'Celia Hills',
        outlet: 'Periódico Deportivo Inazuma',
        question: `¿Qué va a aportar ${player.name} a ${userTeam.name} esta temporada?`,
        options: [
          {
            id: 'opt_sign_star',
            text: `Viene a marcar diferencias desde el primer día. La afición se va a enamorar de su juego.`,
            tone: 'Motivador',
            headlineQuote: `"${player.name} viene a marcar diferencias desde el primer día"`,
            moraleDelta: 2,
            boardDelta: 2,
            fanDelta: 5,
            targetPlayerMoraleDelta: 9,
          },
          {
            id: 'opt_sign_adapt',
            text: 'Tiene una calidad enorme, pero le daremos tiempo y tranquilidad para adaptarse al equipo.',
            tone: 'Protector',
            headlineQuote: `"Daremos calma y confianza a ${player.name} para adaptarse"`,
            moraleDelta: 2,
            boardDelta: 1,
            fanDelta: 2,
            targetPlayerMoraleDelta: 5,
          },
          {
            id: 'opt_sign_comp',
            text: 'Aumenta la competencia interna; nadie podrá dormirse en los laureles.',
            tone: 'Ambicioso',
            headlineQuote: `"La llegada de ${player.name} dispara la competencia en el 11"`,
            moraleDelta: 0,
            boardDelta: 3,
            fanDelta: 2,
            targetPlayerMoraleDelta: 3,
          },
        ],
      },
    ],
  };
}

export function applyPressConferenceInPlace(
  next: CareerState,
  pressId: string,
  selectedOptionIds: Record<string, string>
): PressConferenceRecord | null {
  const list = next.pendingPressConferences || [];
  const press = list.find((p) => p.id === pressId);
  if (!press) return null;

  let totalMorale = 0;
  let totalBoard = 0;
  let totalFans = 0;
  let targetPlayerMorale = 0;
  let headlineQuote = press.title;

  press.questions.forEach((q, idx) => {
    const chosenId = selectedOptionIds[q.id];
    const opt = q.options.find((o) => o.id === chosenId) || q.options[0];
    if (!opt) return;
    totalMorale += opt.moraleDelta;
    totalBoard += opt.boardDelta;
    totalFans += opt.fanDelta;
    if (opt.targetPlayerMoraleDelta) targetPlayerMorale += opt.targetPlayerMoraleDelta;
    if (idx === 0) headlineQuote = opt.headlineQuote;
  });

  // Apply morale to squad
  if (next.careerMode !== 'national') {
    next.database.players.forEach((p) => {
      if (p.teamId === next.userTeamId) {
        p.morale = clamp(p.morale + totalMorale, 15, 100);
      }
    });
    if (press.targetPlayerId && targetPlayerMorale !== 0) {
      const target = next.database.players.find((p) => p.id === press.targetPlayerId);
      if (target) target.morale = clamp(target.morale + targetPlayerMorale, 15, 100);
    }
    if (next.board) {
      next.board.confidence = clamp(next.board.confidence + totalBoard, 5, 100);
      next.board.fanSupport = clamp(next.board.fanSupport + totalFans, 5, 100);
    }
  }

  const record: PressConferenceRecord = {
    id: generateId('prec'),
    type: press.type,
    title: press.title,
    date: next.currentDate || CAREER_START_DATE,
    headline: `${headlineQuote} — ${next.managerName}`,
    moraleDelta: totalMorale,
    boardDelta: totalBoard,
    fanDelta: totalFans,
  };

  next.pendingPressConferences = list.filter((p) => p.id !== pressId);
  next.pressHistory = [record, ...(next.pressHistory || [])].slice(0, 20);

  const dateLabel = formatShortDate(next.currentDate || CAREER_START_DATE, next.deadlineHour);
  const deltaSummary =
    next.careerMode === 'national'
      ? 'Declaraciones publicadas en la prensa internacional.'
      : `Reacción: Moral vestuario ${totalMorale >= 0 ? `+${totalMorale}` : totalMorale}% · Confianza directiva ${
          totalBoard >= 0 ? `+${totalBoard}` : totalBoard
        }% · Apoyo afición ${totalFans >= 0 ? `+${totalFans}` : totalFans}%.`;

  next.inbox.unshift({
    id: generateId('msg'),
    dateLabel,
    sender: 'Prensa Fútbol Frontier',
    subject: `🎙️ ${headlineQuote}`,
    body: `${press.title}. ${deltaSummary}`,
    category: 'Prensa',
    read: false,
  });

  return record;
}
