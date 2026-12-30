import React, { useEffect, useRef } from 'react';
import { Sparkles, Zap } from 'lucide-react';
import { GameDatabase, Team } from '../../types/game';
import { LiveMatchState } from '../../engine/matchEngine';
import { PLAYER_AVATAR_ASSETS } from '../../data/assetManifest';

interface Pitch2DCanvasProps {
  match: LiveMatchState;
  homeTeam: Team;
  awayTeam: Team;
  db: GameDatabase;
}

interface SmoothVisualState {
  fixtureId: string;
  resetCounter: number;
  players: Record<string, { x: number; y: number }>;
  ball: { x: number; y: number; z: number };
  ballTrail: Array<{ x: number; y: number }>;
}

export const Pitch2DCanvas: React.FC<Pitch2DCanvasProps> = ({
  match,
  homeTeam,
  awayTeam,
  db,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const latestPropsRef = useRef({ match, homeTeam, awayTeam, db });
  latestPropsRef.current = { match, homeTeam, awayTeam, db };

  const smoothRef = useRef<SmoothVisualState>({
    fixtureId: match.fixtureId,
    resetCounter: match.resetCounter,
    players: {},
    ball: { x: match.ball.x, y: match.ball.y, z: match.ball.z || 0 },
    ballTrail: [],
  });

  useEffect(() => {
    let rafId = 0;

    const drawFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      const { match: curMatch, homeTeam: hTeam, awayTeam: aTeam, db: curDb } = latestPropsRef.current;
      const smooth = smoothRef.current;

      // Instant snap on new match or kickoff/goal reset so players don't warp across pitch
      const mustSnap =
        smooth.fixtureId !== curMatch.fixtureId ||
        smooth.resetCounter !== curMatch.resetCounter;

      if (mustSnap) {
        smooth.fixtureId = curMatch.fixtureId;
        smooth.resetCounter = curMatch.resetCounter;
        smooth.players = {};
        smooth.ball = { x: curMatch.ball.x, y: curMatch.ball.y, z: curMatch.ball.z || 0 };
        smooth.ballTrail = [];
      }

      const lerpAlpha =
        curMatch.status !== 'playing'
          ? 0.35
          : curMatch.speed === 4
          ? 0.45
          : curMatch.speed === 2
          ? 0.32
          : 0.22;

      const activeIds = [...curMatch.homeLineup, ...curMatch.awayLineup];
      for (const pid of activeIds) {
        const lp = curMatch.players[pid];
        if (!lp) continue;
        const prev = smooth.players[pid];
        if (!prev) {
          smooth.players[pid] = { x: lp.x, y: lp.y };
        } else {
          prev.x += (lp.x - prev.x) * lerpAlpha;
          prev.y += (lp.y - prev.y) * lerpAlpha;
        }
      }

      // Smooth ball interpolation (snappier for fast shots & passes)
      const ballAlpha = curMatch.ball.flightType === 'shot' ? 0.55 : Math.min(0.5, lerpAlpha * 1.45);
      smooth.ball.x += (curMatch.ball.x - smooth.ball.x) * ballAlpha;
      smooth.ball.y += (curMatch.ball.y - smooth.ball.y) * ballAlpha;
      smooth.ball.z += ((curMatch.ball.z || 0) - smooth.ball.z) * 0.35;

      if (!curMatch.ball.ownerId && curMatch.ball.flightType !== 'none') {
        smooth.ballTrail.push({ x: smooth.ball.x, y: smooth.ball.y });
        if (smooth.ballTrail.length > (curMatch.ball.flightType === 'shot' ? 12 : 7)) {
          smooth.ballTrail.shift();
        }
      } else if (smooth.ballTrail.length > 0) {
        smooth.ballTrail.shift();
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(600, rect.width);
      const h = Math.max(360, rect.height);

      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1) Retro 3DS vibrant stadium turf stripes
      const stripeCount = 14;
      const stripeW = w / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#126b3a' : '#167c44';
        ctx.fillRect(i * stripeW, 0, stripeW + 1, h);
      }

      // Subtle 3DS tactical tile grid overlay
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const padX = w * 0.042;
      const padY = h * 0.06;
      const fieldW = w - padX * 2;
      const fieldH = h - padY * 2;

      const toX = (pct: number) => padX + (pct / 100) * fieldW;
      const toY = (pct: number) => padY + (pct / 100) * fieldH;

      // 2) Crisp white stadium pitch markings
      ctx.strokeStyle = 'rgba(240,253,244,0.84)';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(padX, padY, fieldW, fieldH);

      // Halfway line & center circle
      ctx.beginPath();
      ctx.moveTo(w / 2, padY);
      ctx.lineTo(w / 2, padY + fieldH);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, fieldH * 0.16, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle golden lightning emblem in center circle
      ctx.fillStyle = 'rgba(250, 204, 21, 0.15)';
      ctx.beginPath();
      ctx.moveTo(w / 2 + 4, h / 2 - 22);
      ctx.lineTo(w / 2 - 12, h / 2 + 2);
      ctx.lineTo(w / 2 - 1, h / 2 + 2);
      ctx.lineTo(w / 2 - 6, h / 2 + 22);
      ctx.lineTo(w / 2 + 12, h / 2 - 2);
      ctx.lineTo(w / 2 + 1, h / 2 - 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Penalty boxes, 6-yard boxes, penalty spots & arcs
      const boxW = fieldW * 0.155;
      const boxH = fieldH * 0.58;
      ctx.strokeRect(padX, h / 2 - boxH / 2, boxW, boxH);
      ctx.strokeRect(padX + fieldW - boxW, h / 2 - boxH / 2, boxW, boxH);

      const smallW = fieldW * 0.055;
      const smallH = fieldH * 0.28;
      ctx.strokeRect(padX, h / 2 - smallH / 2, smallW, smallH);
      ctx.strokeRect(padX + fieldW - smallW, h / 2 - smallH / 2, smallW, smallH);

      // Penalty spots
      const leftPenX = padX + fieldW * 0.105;
      const rightPenX = padX + fieldW * 0.895;
      ctx.beginPath();
      ctx.arc(leftPenX, h / 2, 2.8, 0, Math.PI * 2);
      ctx.arc(rightPenX, h / 2, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Penalty D-arcs
      const arcR = fieldH * 0.135;
      ctx.beginPath();
      ctx.arc(leftPenX, h / 2, arcR, -0.68, 0.68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightPenX, h / 2, arcR, Math.PI - 0.68, Math.PI + 0.68);
      ctx.stroke();

      // Corner arcs
      const cR = 11;
      ctx.beginPath();
      ctx.arc(padX, padY, cR, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(padX + fieldW, padY, cR, Math.PI / 2, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(padX, padY + fieldH, cR, -Math.PI / 2, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(padX + fieldW, padY + fieldH, cR, Math.PI, Math.PI * 1.5);
      ctx.stroke();

      // Goals with net tint
      const goalH = fieldH * 0.21;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.6;
      ctx.fillRect(padX - 11, h / 2 - goalH / 2, 11, goalH);
      ctx.strokeRect(padX - 11, h / 2 - goalH / 2, 11, goalH);
      ctx.fillRect(padX + fieldW, h / 2 - goalH / 2, 11, goalH);
      ctx.strokeRect(padX + fieldW, h / 2 - goalH / 2, 11, goalH);

      // Subtle passing target indicator ring when a pass/cross is in flight
      if (!curMatch.ball.ownerId && curMatch.ball.intendedTargetId) {
        const tgt = smooth.players[curMatch.ball.intendedTargetId];
        if (tgt) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(toX(smooth.ball.x), toY(smooth.ball.y));
          ctx.lineTo(toX(tgt.x), toY(tgt.y));
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3) Draw 22 3DS Glossy Player Tokens (sorted by Y for clean depth overlap)
      const sortedIds = [...activeIds].sort((a, b) => {
        const ya = smooth.players[a]?.y ?? 50;
        const yb = smooth.players[b]?.y ?? 50;
        return ya - yb;
      });

      const nameplatesToDraw: Array<{
        px: number;
        py: number;
        radius: number;
        label: string;
        isOwner: boolean;
      }> = [];

      for (const pid of sortedIds) {
        const lp = curMatch.players[pid];
        const pos = smooth.players[pid];
        const p = curDb.players.find((pl) => pl.id === pid);
        if (!lp || !pos || !p) continue;

        const isHome = lp.teamId === curMatch.homeTeamId;
        const team = isHome ? hTeam : aTeam;
        const px = toX(pos.x);
        const py = toY(pos.y);
        const isOwner = curMatch.ball.ownerId === pid;
        const isReceiver = !curMatch.ball.ownerId && curMatch.ball.intendedTargetId === pid;
        const radius = isOwner ? 13.5 : 11.5;

        // Ground shadow
        ctx.fillStyle = 'rgba(2,8,23,0.45)';
        ctx.beginPath();
        ctx.ellipse(px, py + radius, radius * 0.95, radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ball carrier or receiver 3DS targeting ring
        if (isOwner) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(px, py, radius + 4.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, radius + 7.5, 0, Math.PI * 2);
          ctx.stroke();
        } else if (isReceiver) {
          ctx.strokeStyle = 'rgba(250,204,21,0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, radius + 4, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Glossy 3DS Chapa Token
        ctx.fillStyle = team.primaryColor;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        // Top glossy specular crescent
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(px, py - radius * 0.25, radius * 0.7, Math.PI, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = team.secondaryColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Legible jersey number
        const hex = team.primaryColor.replace('#', '');
        const r = parseInt(hex.substring(0, 2), 16) || 0;
        const g = parseInt(hex.substring(2, 4), 16) || 0;
        const b = parseInt(hex.substring(4, 6), 16) || 0;
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        ctx.fillStyle = luminance > 0.55 ? '#020817' : '#ffffff';
        ctx.font = 'bold 10px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.number), px, py + 0.5);

        // Chunky 3DS PE (green) & PT (cyan) bars
        const barW = 24;
        const peRatio = Math.max(0, Math.min(1, lp.pe / Math.max(1, lp.maxPe)));
        const ptRatio = Math.max(0, Math.min(1, lp.pt / Math.max(1, lp.maxPt)));
        ctx.fillStyle = '#020817';
        ctx.fillRect(px - barW / 2 - 1, py + radius + 3, barW + 2, 6.5);
        ctx.fillStyle = peRatio > 0.35 ? '#4ade80' : '#f43f5e';
        ctx.fillRect(px - barW / 2, py + radius + 4, barW * peRatio, 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px - barW / 2, py + radius + 6.8, barW * ptRatio, 2);

        if (isOwner || isReceiver || lp.slotIndex === 0) {
          nameplatesToDraw.push({
            px,
            py,
            radius,
            label: p.name.split(' ')[0].toUpperCase(),
            isOwner,
          });
        }
      }

      // Draw nameplates on top of tokens (owner drawn last so it's always crystal clear!)
      nameplatesToDraw
        .sort((a, b) => Number(a.isOwner) - Number(b.isOwner))
        .forEach(({ px, py, radius, label, isOwner }) => {
          ctx.font = 'bold 9.5px "Chakra Petch", sans-serif';
          const tw = ctx.measureText(label).width + 10;
          ctx.fillStyle = isOwner ? '#0c2761' : 'rgba(4,13,34,0.84)';
          ctx.fillRect(px - tw / 2, py - radius - 17, tw, 13.5);
          ctx.strokeStyle = isOwner ? '#facc15' : '#38bdf8';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(px - tw / 2, py - radius - 17, tw, 13.5);
          ctx.fillStyle = isOwner ? '#fef08a' : '#e0f2fe';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, px, py - radius - 10);
        });

      // 4) Draw Ball, Altitude Shadow & Glowing Inazuma Comet Trail
      const bx = toX(smooth.ball.x);
      const by = toY(smooth.ball.y);
      const liftPx = smooth.ball.z * 14;
      const ballRadius = 5.8 + smooth.ball.z * 2.4;

      // Tapered comet trail during passes, crosses & shots
      if (smooth.ballTrail.length > 1) {
        const trailCol = curMatch.ball.trailColor || '#facc15';
        const isShot = curMatch.ball.flightType === 'shot';
        for (let i = 1; i < smooth.ballTrail.length; i++) {
          const p0 = smooth.ballTrail[i - 1];
          const p1 = smooth.ballTrail[i];
          const frac = i / smooth.ballTrail.length;
          ctx.strokeStyle = trailCol;
          ctx.globalAlpha = frac * (isShot ? 0.85 : 0.45);
          ctx.lineWidth = (isShot ? 9 : 4.5) * frac;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(toX(p0.x), toY(p0.y) - liftPx * 0.4);
          ctx.lineTo(toX(p1.x), toY(p1.y) - liftPx * 0.4);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Ground shadow under ball (shifts down when airborne)
      ctx.fillStyle = 'rgba(2,8,23,0.42)';
      ctx.beginPath();
      ctx.ellipse(
        bx,
        by + 4,
        ballRadius * (1 + smooth.ball.z * 0.3),
        ballRadius * 0.55,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Ball body lifted by z
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx, by - liftPx, ballRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = curMatch.ball.flightType === 'shot' && curMatch.ball.trailColor ? curMatch.ball.trailColor : '#020817';
      ctx.lineWidth = curMatch.ball.flightType === 'shot' ? 2.4 : 1.8;
      ctx.stroke();

      // Classic soccer pentagon dot
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(bx, by - liftPx, ballRadius * 0.36, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Resolve real anime portrait for the active Hissatsu Cut-In!
  const cutInAttacker = match.activeCutIn
    ? db.players.find((p) => p.name === match.activeCutIn?.attackerName)
    : undefined;
  const cutInPortrait = cutInAttacker
    ? cutInAttacker.customAvatarUrl || PLAYER_AVATAR_ASSETS[cutInAttacker.id]
    : undefined;

  return (
    <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden border-[3px] border-[#38bdf8] shadow-[0_6px_0_#020817,0_0_24px_rgba(56,189,248,0.2)] bg-[#0b4b29]">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Dramatic Nintendo 3DS Anime Hissatsu Cut-In Splash with REAL Character Portrait */}
      {match.activeCutIn && (
        <div
          key={match.activeCutIn.id}
          className="absolute inset-x-4 bottom-4 z-20 pointer-events-none animate-hissatsu"
        >
          <div
            className="rounded-xl border-[3px] px-4 py-3 shadow-[0_6px_0_#020817] backdrop-blur-md flex items-center justify-between gap-4 relative overflow-hidden"
            style={{
              background: `linear-gradient(108deg, rgba(4,13,34,0.96) 0%, ${match.activeCutIn.hissatsu.color}55 62%, rgba(4,13,34,0.95) 100%)`,
              borderColor: match.activeCutIn.hissatsu.color,
            }}
          >
            <div className="flex items-center gap-3.5 relative z-10">
              {cutInPortrait ? (
                <div
                  className="w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 shadow-[0_3px_0_#020817]"
                  style={{ borderColor: match.activeCutIn.hissatsu.color }}
                >
                  <img
                    src={cutInPortrait}
                    alt={match.activeCutIn.attackerName}
                    className="w-full h-full object-cover object-top scale-110"
                  />
                </div>
              ) : (
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center border-2 border-white shrink-0"
                  style={{ backgroundColor: match.activeCutIn.hissatsu.color }}
                >
                  <Zap size={26} className="text-slate-950 fill-slate-950" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-pixel text-[8px] uppercase px-2 py-0.5 rounded bg-yellow-300 text-slate-950">
                    SUPERTÉCNICA · {match.activeCutIn.hissatsu.element}
                  </span>
                  <span className="text-xs font-display font-bold text-sky-100 uppercase">
                    {match.activeCutIn.attackerName}
                    {match.activeCutIn.defenderName ? ` VS ${match.activeCutIn.defenderName}` : ''}
                  </span>
                </div>
                <div className="text-2xl font-display font-black italic tracking-wide text-white n3ds-text-shadow mt-0.5">
                  ⚡ ¡{match.activeCutIn.hissatsu.name.toUpperCase()}!
                </div>
                {match.activeCutIn.counterHissatsu && (
                  <div className="text-xs font-display font-bold text-yellow-200">
                    Duelo contra {match.activeCutIn.counterHissatsu.name} (POD {match.activeCutIn.counterHissatsu.power})
                  </div>
                )}
              </div>
            </div>
            <div className="relative z-10 text-right">
              <div className="text-xs font-display font-black uppercase tracking-wider px-3.5 py-2 rounded-lg bg-[#040d22]/90 border-2 border-yellow-300 text-yellow-300 flex items-center gap-1.5 shadow-[0_3px_0_#020817]">
                <Sparkles size={14} />
                {match.activeCutIn.summary}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Retro 3DS Arcade Goal Banner */}
      {match.goalBanner && (
        <div className="absolute inset-x-0 top-5 z-30 flex justify-center pointer-events-none">
          <div
            className="px-8 py-3 rounded-xl border-[3px] border-yellow-300 bg-gradient-to-b from-[#0f295e] to-[#040d22] shadow-[0_6px_0_#020817] text-center"
            style={{ boxShadow: `0 6px 0 #020817, 0 0 36px ${match.goalBanner.color}99` }}
          >
            <div className="font-pixel text-2xl text-yellow-300 n3ds-text-shadow">
              ⚡ ¡GOOOOOL! ⚡
            </div>
            <div className="text-sm font-display font-black uppercase text-white mt-1.5">
              {match.goalBanner.scorerName} · {match.goalBanner.teamName}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
