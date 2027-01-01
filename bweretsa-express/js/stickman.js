// Bweretsa Express video players & articulated mascot animation engine.
// - Primary Advertising Video: uses the user's uploaded MP4 (videos/bweretsa-ad.mp4)
// - Built-in Mascot Remaster & App Guide: smooth 60fps 2-bone IK skeleton with
//   realistic heel-to-toe walk cycles, swinging arms, blinking eyes, and
//   multi-shape lip-sync movement designed for Chichewa voiceover recording.

const C = {
  navy: '#0B2545',
  navy2: '#13315c',
  orange: '#FF7A00',
  orange2: '#e66d00',
  green: '#1E9E5A',
  bg: '#F4F7FB',
  sky1: '#DCEBFF',
  sky2: '#F8FBFF',
  ink: '#0F1F38',
  inkBack: '#495D7A',
  white: '#FFFFFF',
  yellow: '#FFF1D6',
  muted: '#5B6577',
  road: '#2B3A4E',
  grass: '#51B775',
  grass2: '#3B945B',
  tie: '#D62828',
  suit: '#FFFFFF',
  suitShade: '#E6ECF5',
};

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

// 2-bone inverse kinematics solver.
function solveIK(rx, ry, tx, ty, l1, l2, bendDir = 1) {
  const dx = tx - rx;
  const dy = ty - ry;
  const rawDist = Math.hypot(dx, dy) || 0.0001;
  const maxD = Math.max(0.01, l1 + l2 - 0.5);
  const minD = Math.abs(l1 - l2) + 0.5;
  const d = clamp(rawDist, minD, maxD);
  const baseAngle = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const angle = baseAngle + bendDir * Math.acos(cosA);
  const jx = rx + Math.cos(angle) * l1;
  const jy = ry + Math.sin(angle) * l1;
  const scale = rawDist > maxD ? maxD / rawDist : 1;
  return { jx, jy, ex: rx + dx * scale, ey: ry + dy * scale };
}

function drawLimb(ctx, x0, y0, x1, y1, x2, y2, w, outerColor, fillColor = null) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Outer ink stroke
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Inner suit fill (gives clean white-suit mascot volume!)
  if (fillColor) {
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = Math.max(2, w - 4.4);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCurvedLimb(ctx, x0, y0, x1, y1, x2, y2, w, color) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x1, y1, x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawShoe(ctx, x, y, angle, facing, color = C.white, outline = '#111111') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(facing, 1);
  ctx.fillStyle = color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  // Classic rounded half-dome cartoon shoe matching the reference style
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.quadraticCurveTo(-11, -9, 3, -9);
  ctx.quadraticCurveTo(15, -8, 16, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCartoonHand(ctx, x, y, facing, style = 'open') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.fillStyle = C.white;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  if (style === 'thumbsup') {
    // Expressive cartoon thumbs-up hand with curled fingers
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(-4, -2);
    ctx.quadraticCurveTo(-4, -14, -8, -16);
    ctx.quadraticCurveTo(-12, -18, -11, -11);
    ctx.lineTo(-9, -2);
    ctx.lineTo(8, -2);
    ctx.quadraticCurveTo(13, -2, 13, 3);
    ctx.quadraticCurveTo(13, 8, 8, 8);
    ctx.lineTo(6, 13);
    ctx.quadraticCurveTo(0, 16, -7, 13);
    ctx.quadraticCurveTo(-11, 8, -8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Finger crease lines
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, 3); ctx.lineTo(11, 3);
    ctx.moveTo(1, 8); ctx.lineTo(10, 8);
    ctx.stroke();
  } else if (style === 'point') {
    // Pointing hand toward phone screen icons
    ctx.beginPath();
    ctx.arc(-2, 1, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(2, -4, 15, 6, 3);
    ctx.fill();
    ctx.stroke();
  } else {
    // Clean round oval cartoon hand
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Multi-shape lip-sync mouth renderer.
 * Cycles through realistic visemes (closed, open vowel, wide E/I, round O/U, smile)
 * with moving jaw, teeth & tongue when `speaking` is true.
 */
function drawMouth(ctx, cx, cy, time, mood, speaking, seed = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (speaking) {
    // Rhythmic natural syllable cadence (~5.5 syllables/sec with micro pauses)
    const phrase = Math.sin(time * 2.1 + seed) > -0.65;
    if (!phrase) {
      // Brief breath pause between words
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(0, -1, 5.5, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const v = Math.abs(Math.sin(time * 13.5 + seed * 3) * 0.65 + Math.sin(time * 7.8 + seed) * 0.35);
    const shapeIdx = Math.floor((time * 6.5 + seed) % 4);
    const mw = shapeIdx === 2 ? 5.8 : shapeIdx === 1 ? 8.2 : 7.0;
    const mh = clamp(1.8 + v * 6.2, 2, 7.6);

    // Dark mouth cavity
    ctx.fillStyle = '#3B0F15';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    if (shapeIdx === 2) {
      // Rounded "O / U" vowel
      ctx.ellipse(0, 1.5, mw * 0.72, mh * 0.92, 0, 0, Math.PI * 2);
    } else {
      // Expressive smiling open speech shape ("A / E / I")
      ctx.moveTo(-mw, -1.5);
      ctx.quadraticCurveTo(0, -3, mw, -1.5);
      ctx.quadraticCurveTo(mw * 0.85, mh + 2, 0, mh + 2.5);
      ctx.quadraticCurveTo(-mw * 0.85, mh + 2, -mw, -1.5);
    }
    ctx.closePath();
    ctx.fill();

    // Clip teeth & tongue inside mouth cavity
    ctx.save();
    ctx.clip();
    // Upper teeth
    ctx.fillStyle = C.white;
    ctx.fillRect(-mw, -3.5, mw * 2, 3.8);
    // Moving tongue
    ctx.fillStyle = '#E05A6D';
    ctx.beginPath();
    ctx.ellipse(0, mh + 1.4, mw * 0.65, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp lip outline
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Wide toothy cartoon grin matching the reference character!
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.3;
  if (mood === 'tired' || mood === 'worried') {
    ctx.beginPath();
    ctx.arc(0, 8, 7.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    // Big iconic grinning black mouth with bright white notched teeth
    const smileW = mood === 'excited' ? 19 : 16.5;
    const smileH = mood === 'excited' ? 12.5 : 10.5;
    ctx.fillStyle = '#111111';
    ctx.beginPath();
    ctx.moveTo(-smileW, -3.5);
    ctx.quadraticCurveTo(0, 0.5, smileW, -3.5);
    ctx.quadraticCurveTo(smileW * 0.72, smileH, 0, smileH);
    ctx.quadraticCurveTo(-smileW * 0.72, smileH, -smileW, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.moveTo(-smileW * 0.85, -3);
    ctx.lineTo(smileW * 0.85, -3);
    ctx.lineTo(smileW * 0.65, smileH - 1.5);
    ctx.lineTo(0, smileH - 1);
    ctx.lineTo(-smileW * 0.65, smileH - 1.5);
    ctx.closePath();
    ctx.fill();
    // Classic side tooth notches
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-smileW * 0.78, smileH * 0.35); ctx.lineTo(-smileW * 0.25, smileH * 0.35);
    ctx.moveTo(smileW * 0.25, smileH * 0.35); ctx.lineTo(smileW * 0.78, smileH * 0.35);
    ctx.stroke();
    ctx.restore();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw the Bweretsa Express white-suit mascot (or customer) with realistic
 * heel-to-toe articulated walk cycle, 2-bone IK limbs, blinking eyes, and
 * dynamic lip-sync speech animation.
 */
function drawMascot(ctx, opts) {
  const {
    x,
    y,
    scale = 1,
    facing = 1,
    time = 0,
    walkSpeed = 0,
    walkPhase = 0,
    lean = 0,
    headTilt = 0,
    mood = 'happy',
    role = 'runner', // 'runner' = white suit + red tie + B badge | 'customer' = smart navy/green jacket
    speaking = false,
    speechSeed = 0,
    rightHandTarget = null,
    leftHandTarget = null,
    waveRight = 0,
    waveLeft = 0,
    carryRight = null,
    carryLeft = null,
    thumbsUp = false,
  } = opts;

  const s = scale;
  const thigh = 31;
  const shin = 32;
  const upperArm = 26;
  const foreArm = 26;
  const torsoLen = 48;
  const headRx = 29;
  const headRy = 26;

  // Natural gait dynamics: bounce + slight torso sway + head bob
  const walking = walkSpeed > 0.04;
  const ws = clamp(walkSpeed, 0, 1.25);
  const g = walkPhase;
  const bob = walking ? -Math.abs(Math.cos(g)) * 7.5 * ws + 2 : Math.sin(time * 2.5 + speechSeed) * 1.8;
  const hipX = 0;
  const hipY = -58 + bob;
  const activeLean = lean + (walking ? 0.09 * facing * ws : 0) + (speaking ? Math.sin(time * 4.2 + speechSeed) * 0.025 : 0);
  const shoulderX = hipX + Math.sin(activeLean) * torsoLen;
  const shoulderY = hipY - Math.cos(activeLean) * torsoLen;
  const headBob = speaking ? Math.sin(time * 8.5 + speechSeed) * 0.035 : 0;
  const headX = shoulderX + Math.sin(headTilt + headBob + activeLean * 0.25) * (headRy + 1);
  const headY = shoulderY - Math.cos(headTilt + headBob + activeLean * 0.25) * (headRy + 1);

  // Realistic heel-to-toe gait foot targets & ankle roll
  function footCycle(phase) {
    if (!walking) return { x: phase === 0 ? 18 * facing : -18 * facing, y: -4, angle: 0 };
    const swing = Math.sin(phase);
    const lift = Math.max(0, Math.cos(phase));
    const ankleAngle = (lift > 0.05 ? -0.22 * swing : 0.14 * swing) * facing;
    return {
      x: swing * 27 * ws * facing,
      y: -4 - lift * 17 * ws,
      angle: ankleAngle,
    };
  }
  const lFoot = footCycle(g + Math.PI);
  const rFoot = footCycle(g);

  // Opposite arm/leg counter-swing with classic curved cartoon arms
  const swingAmp = 24 * ws;
  const lShoulderX = shoulderX - 17 * facing;
  const rShoulderX = shoulderX + 17 * facing;
  const armAnchorY = shoulderY + 6;
  let lHand = leftHandTarget || {
    x: lShoulderX + (walking ? Math.sin(g) * swingAmp * facing : -18 * facing),
    y: armAnchorY + (walking ? 34 - Math.max(0, Math.sin(g) * facing) * 14 : 38 + Math.sin(time * 2.2) * 2),
  };
  let rHand = rightHandTarget || {
    x: rShoulderX + (walking ? Math.sin(g + Math.PI) * swingAmp * facing : 22 * facing),
    y: armAnchorY + (walking ? 34 - Math.max(0, Math.sin(g + Math.PI) * facing) * 14 : 36 + Math.cos(time * 2.2) * 2),
  };

  if (waveRight > 0) {
    const wt = {
      x: rShoulderX + facing * (34 + Math.sin(time * 10.5) * 12),
      y: armAnchorY - 26 + Math.cos(time * 10.5) * 4,
    };
    rHand = { x: lerp(rHand.x, wt.x, waveRight), y: lerp(rHand.y, wt.y, waveRight) };
  }
  if (waveLeft > 0) {
    const wt = {
      x: lShoulderX - facing * (28 + Math.sin(time * 9.5 + 1) * 10),
      y: armAnchorY - 22 + Math.cos(time * 9.5 + 1) * 4,
    };
    lHand = { x: lerp(lHand.x, wt.x, waveLeft), y: lerp(lHand.y, wt.y, waveLeft) };
  }
  if (carryLeft === 'basket' || carryLeft === 'bag') {
    lHand = { x: lShoulderX - 18 * facing, y: armAnchorY + 28 };
  }
  if (carryRight === 'basket' || carryRight === 'bag') {
    rHand = { x: rShoulderX + 20 * facing, y: armAnchorY + 28 };
  }
  if (thumbsUp && !rightHandTarget) {
    rHand = { x: rShoulderX + facing * 34, y: armAnchorY - 10 + Math.sin(time * 5) * 3 };
  }
  // Confident hand-on-hip pose when idle & not carrying/waving
  if (!walking && !leftHandTarget && !carryLeft && waveLeft === 0) {
    lHand = { x: lShoulderX - 8 * facing, y: armAnchorY + 34 };
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const ink = '#111111';
  const lLegIK = solveIK(hipX - 12 * facing, hipY, lFoot.x, lFoot.y - 3, thigh, shin, facing);
  const rLegIK = solveIK(hipX + 12 * facing, hipY, rFoot.x, rFoot.y - 3, thigh, shin, facing);
  const lArmIK = solveIK(lShoulderX, armAnchorY, lHand.x, lHand.y, upperArm, foreArm, -facing);
  const rArmIK = solveIK(rShoulderX, armAnchorY, rHand.x, rHand.y, upperArm, foreArm, facing);

  // Back curved thin ink leg & shoe
  drawCurvedLimb(ctx, hipX - 12 * facing, hipY, lLegIK.jx, lLegIK.jy, lLegIK.ex, lLegIK.ey, 3.0, '#2B2B2B');
  drawShoe(ctx, lLegIK.ex, lLegIK.ey + 1, lFoot.angle, facing, C.white, ink);

  // Back curved arm (rubber-hose style!)
  drawCurvedLimb(ctx, lShoulderX, armAnchorY, lArmIK.jx, lArmIK.jy, lArmIK.ex, lArmIK.ey, 2.8, ink);
  drawCartoonHand(ctx, lArmIK.ex, lArmIK.ey, -facing, 'open');
  if (carryLeft === 'basket') drawBasket(ctx, lArmIK.ex, lArmIK.ey + 14);
  if (carryLeft === 'bag') drawGroceryBag(ctx, lArmIK.ex, lArmIK.ey + 16, C.green);

  // Front curved thin ink leg & shoe
  drawCurvedLimb(ctx, hipX + 12 * facing, hipY, rLegIK.jx, rLegIK.jy, rLegIK.ex, rLegIK.ey, 3.2, ink);
  drawShoe(ctx, rLegIK.ex, rLegIK.ey + 1, rFoot.angle, facing, C.white, ink);

  // Classic trapezoid white suit jacket torso with grey side shadow stripe
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(activeLean);
  const tw = 19; // shoulder half-width
  const bw = 24; // bottom hem half-width
  ctx.fillStyle = role === 'runner' ? C.white : '#EEF5FF';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-tw, -torsoLen);
  ctx.lineTo(tw, -torsoLen);
  ctx.lineTo(bw, 2);
  ctx.quadraticCurveTo(0, 8, -bw, 2);
  ctx.closePath();
  ctx.fill();

  // Signature flat grey vertical shadow stripe on the back/right edge
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#B8BEC7';
  if (facing >= 0) {
    ctx.fillRect(bw - 10, -torsoLen - 4, 14, torsoLen + 14);
  } else {
    ctx.fillRect(-bw - 4, -torsoLen - 4, 14, torsoLen + 14);
  }
  ctx.restore();
  ctx.stroke();

  if (role === 'runner') {
    // Shirt V-neck collar & sharp notched suit lapels
    ctx.fillStyle = C.white;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -torsoLen);
    ctx.lineTo(0, -torsoLen + 22);
    ctx.lineTo(11, -torsoLen);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Signature bright red diamond necktie!
    ctx.fillStyle = C.tie;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-3.5, -torsoLen + 1);
    ctx.lineTo(3.5, -torsoLen + 1);
    ctx.lineTo(2, -torsoLen + 6);
    ctx.lineTo(5, -torsoLen + 15);
    ctx.lineTo(0, -torsoLen + 23);
    ctx.lineTo(-5, -torsoLen + 15);
    ctx.lineTo(-2, -torsoLen + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle crisp lapel notch lines & jacket center seam
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-11, -torsoLen + 2); ctx.lineTo(-15, -torsoLen + 14); ctx.lineTo(-9, -torsoLen + 17); ctx.lineTo(0, -torsoLen + 31);
    ctx.moveTo(11, -torsoLen + 2); ctx.lineTo(15, -torsoLen + 14); ctx.lineTo(9, -torsoLen + 17); ctx.lineTo(0, -torsoLen + 31);
    ctx.moveTo(0, -torsoLen + 31); ctx.lineTo(-1, 5);
    ctx.stroke();

    // Tiny clean Bweretsa orange B pin on chest
    ctx.fillStyle = C.navy;
    ctx.beginPath();
    ctx.roundRect(facing >= 0 ? 5 : -14, -torsoLen + 21, 9, 10, 2);
    ctx.fill();
    ctx.fillStyle = C.orange;
    ctx.font = '800 7px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('B', facing >= 0 ? 9.5 : -9.5, -torsoLen + 28.5);
  } else {
    // Customer smart casual collar stripe
    ctx.fillStyle = C.green;
    ctx.fillRect(-16, -torsoLen + 8, 32, 6);
  }
  ctx.restore();

  // Oversized round white head with flat grey rim crescent shadow!
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTilt * 0.55 + headBob);

  // 3 signature sweeping curved hair strands on top
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  [[-4, 1], [1, 3], [6, 5]].forEach(([hx, curl], i) => {
    ctx.beginPath();
    ctx.moveTo(hx, -headRy + 1);
    ctx.quadraticCurveTo(hx + 4 + i * 2, -headRy - 12, hx + 11 + curl, -headRy - 10 + i * 2);
    ctx.stroke();
  });

  // Main head ellipse
  ctx.fillStyle = C.white;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.ellipse(0, 0, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flat grey crescent shadow along the back/right inner rim
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#B8BEC7';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(facing >= 0 ? -4 : 4, 0, headRx, headRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.stroke();

  // Classic solid black oval eyes + periodic blink
  const blink = Math.sin(time * 0.95 + speechSeed * 2.3) > 0.972;
  const ex = 3.2 * facing;
  if (blink) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - 11, -7); ctx.lineTo(ex - 4, -7);
    ctx.moveTo(ex + 4, -7); ctx.lineTo(ex + 11, -7);
    ctx.stroke();
  } else {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(ex - 7.5, -7.5, 3.6, 4.3, 0, 0, Math.PI * 2);
    ctx.ellipse(ex + 7.5, -7.5, 3.6, 4.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle tiny eye shine
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.arc(ex - 6.3, -9.0, 1.1, 0, Math.PI * 2);
    ctx.arc(ex + 8.7, -9.0, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive floating thin curved eyebrows (wink/raised personality!)
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  const browLift = speaking ? Math.sin(time * 6.5 + speechSeed) * 1.8 : 0;
  ctx.beginPath();
  if (mood === 'tired' || mood === 'worried') {
    ctx.moveTo(ex - 12, -16); ctx.lineTo(ex - 4, -14);
    ctx.moveTo(ex + 4, -14); ctx.lineTo(ex + 12, -16);
  } else {
    ctx.moveTo(ex - 12, -14.5 - browLift * 0.6);
    ctx.quadraticCurveTo(ex - 7.5, -18.5 - browLift * 0.6, ex - 3, -15 - browLift * 0.6);
    ctx.moveTo(ex + 3, -16 - browLift);
    ctx.quadraticCurveTo(ex + 8, -21 - browLift, ex + 13, -16 - browLift);
  }
  ctx.stroke();

  // Animated lip-sync mouth / big iconic toothy grin!
  drawMouth(ctx, ex, 8.5, time, mood, speaking, speechSeed);

  ctx.restore();

  // Front curved rubber-hose arm + hand (thumbs-up, pointing, or open!)
  drawCurvedLimb(ctx, rShoulderX, armAnchorY, rArmIK.jx, rArmIK.jy, rArmIK.ex, rArmIK.ey, 2.9, ink);
  const handStyle = thumbsUp ? 'thumbsup' : rightHandTarget ? 'point' : 'open';
  drawCartoonHand(ctx, rArmIK.ex, rArmIK.ey, facing, handStyle);

  if (carryRight === 'basket') drawBasket(ctx, rArmIK.ex + 6 * facing, rArmIK.ey + 12);
  if (carryRight === 'bag') drawGroceryBag(ctx, rArmIK.ex, rArmIK.ey + 16, C.orange);

  ctx.restore();
}

function drawBasket(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  // Goods peeking out
  [[-9, -10, '#FF9800'], [-2, -13, '#F44336'], [6, -11, '#FFB300'], [11, -8, '#4CAF50']].forEach(([gx, gy, gc]) => {
    ctx.fillStyle = gc;
    ctx.beginPath();
    ctx.arc(gx, gy, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  // Woven basket
  ctx.fillStyle = '#D29B59';
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, -7);
  ctx.lineTo(16, -7);
  ctx.lineTo(12, 13);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#9C6C34';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, 0); ctx.lineTo(14, 0);
  ctx.moveTo(-13, 6); ctx.lineTo(13, 6);
  ctx.stroke();
  ctx.restore();
}

function drawGroceryBag(ctx, cx, cy, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = C.navy;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -14, 7, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = C.navy;
  ctx.beginPath();
  ctx.roundRect(-14, -12, 28, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.white;
  ctx.font = '700 13px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', 0, 3);
  ctx.restore();
}

function drawBubble(ctx, x, y, w, h, text, bg = C.white, fg = C.navy) {
  ctx.save();
  ctx.shadowColor = 'rgba(11,37,69,0.14)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = bg;
  ctx.strokeStyle = C.navy;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = fg;
  ctx.font = '700 13.5px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = String(text).split('\n');
  lines.forEach((line, i) => ctx.fillText(line, x, y + (i - (lines.length - 1) / 2) * 18));
  ctx.restore();
}

function drawBackground(ctx, w, h, variant = 'studio', scroll = 0) {
  const floorY = h * 0.82;
  if (variant === 'navy') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.navy);
    g.addColorStop(1, '#183C70');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (variant === 'road') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, C.sky1);
    g.addColorStop(0.7, C.sky2);
    g.addColorStop(1, '#EDF2F8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#CFE8D8';
    ctx.fillRect(0, floorY - 14, w, 14);
    ctx.fillStyle = C.road;
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.fillStyle = '#FFD24D';
    const off = (scroll * 1.4) % 100;
    for (let x = -100 - off; x < w + 100; x += 100) {
      ctx.fillRect(x, floorY + 28, 54, 7);
    }
    return;
  }
  // Crisp minimalist white whiteboard studio canvas with hand-drawn dashed ground line
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, floorY + 4);
  ctx.lineTo(w - 28, floorY + 4);
  ctx.stroke();
  // Subtle hand-drawn ground dashes beneath the line
  for (let i = 0; i < 12; i++) {
    const dx = 60 + i * 66;
    const dy = floorY + 12 + (i % 3) * 4;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + 18 + (i % 2) * 12, dy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawYellowBus(ctx, x, y, wheelRot, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const bounce = Math.sin(wheelRot * 2.2) * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 86, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, bounce);
  ctx.fillStyle = '#F7C631';
  ctx.strokeStyle = C.navy;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-84, -66, 168, 54, [12, 18, 6, 6]);
  ctx.fill();
  ctx.stroke();
  // Windows
  ctx.fillStyle = '#A8D8FF';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(-72 + i * 33, -55, 25, 20, 4);
    ctx.fill();
  }
  ctx.fillStyle = C.navy;
  ctx.font = '800 11px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BWERETSA EXPRESS', 0, -22);
  [-50, 50].forEach((wx) => {
    ctx.save();
    ctx.translate(wx, -10);
    ctx.rotate(wheelRot);
    ctx.fillStyle = '#1E2A3A';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DCE4EE';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.orange;
    ctx.fillRect(-5, -1.5, 10, 3);
    ctx.restore();
  });
  ctx.restore();
}

function drawPhoneFrame(ctx, cx, cy, pw, ph) {
  ctx.save();
  ctx.shadowColor = 'rgba(11,37,69,0.24)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = C.navy;
  ctx.beginPath();
  ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, 24);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#F7F9FC';
  ctx.beginPath();
  ctx.roundRect(cx - pw / 2 + 10, cy - ph / 2 + 20, pw - 20, ph - 40, 16);
  ctx.fill();
  ctx.restore();
  return { sx: cx - pw / 2 + 10, sy: cy - ph / 2 + 20, sw: pw - 20, sh: ph - 40 };
}

function drawAppIconTile(ctx, cx, cy, size, icon, label, active, pulse) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = active ? 1.1 + Math.sin(pulse * 8) * 0.04 : 1;
  ctx.scale(s, s);
  ctx.fillStyle = active ? C.orange : C.white;
  ctx.strokeStyle = active ? C.navy : '#CBD5E1';
  ctx.lineWidth = active ? 3 : 2;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, 12);
  ctx.fill();
  ctx.stroke();
  ctx.font = `${Math.round(size * 0.44)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, 0, -2);
  ctx.font = '700 10px Montserrat, sans-serif';
  ctx.fillStyle = active ? C.navy : C.muted;
  ctx.fillText(label, 0, size / 2 + 11);
  ctx.restore();
}

function wrapCaptionLines(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function drawSubtitleBar(ctx, w, h, text, label, badge) {
  ctx.save();
  ctx.font = '700 11px Montserrat, sans-serif';
  const badgeW = ctx.measureText(badge).width;
  ctx.font = '600 12.5px Montserrat, sans-serif';
  const labelW = ctx.measureText(label).width;
  const pillW = Math.max(180, badgeW + labelW + 40);

  ctx.fillStyle = 'rgba(11,37,69,0.92)';
  ctx.beginPath();
  ctx.roundRect(18, 12, pillW, 29, 15);
  ctx.fill();
  ctx.fillStyle = C.orange;
  ctx.font = '700 11px Montserrat, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, 32, 27);
  ctx.fillStyle = C.white;
  ctx.font = '600 12.5px Montserrat, sans-serif';
  ctx.fillText(label, 32 + badgeW + 10, 27);

  ctx.font = '600 13px Montserrat, sans-serif';
  const lines = wrapCaptionLines(ctx, text, w - 76);
  const lineH = 18;
  const boxH = Math.max(46, lines.length * lineH + 18);
  const boxY = h - boxH - 10;

  ctx.fillStyle = 'rgba(11,37,69,0.95)';
  ctx.beginPath();
  ctx.roundRect(18, boxY, w - 36, boxH, 12);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = boxY + boxH / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((ln, i) => {
    ctx.fillText(ln, w / 2, startY + i * lineH);
  });
  ctx.restore();
}

// Preload real product thumbnails from the user's own compressed photos for the in-video app mockup
const GUIDE_IMGS = {};
function getGuideImg(src) {
  if (typeof Image === 'undefined') return null;
  if (!GUIDE_IMGS[src]) {
    const img = new Image();
    img.src = src;
    GUIDE_IMGS[src] = img;
  }
  const el = GUIDE_IMGS[src];
  return el && el.complete && el.naturalWidth > 0 ? el : null;
}

function drawMockImg(ctx, src, x, y, w, h, fallbackColor = '#DCEBFF', label = '') {
  const img = getGuideImg(src);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.clip();
  if (img) {
    const ir = img.naturalWidth / img.naturalHeight;
    const br = w / h;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (ir > br) { sw = sh * br; sx = (img.naturalWidth - sw) / 2; }
    else { sh = sw / br; sy = (img.naturalHeight - sh) / 2; }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(x, y, w, h);
    if (label) {
      ctx.fillStyle = C.navy;
      ctx.font = '700 9px Montserrat, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w / 2, y + h / 2);
    }
  }
  ctx.restore();
}

function drawTapRing(ctx, x, y, t) {
  const p = (t * 1.6) % 1;
  ctx.save();
  ctx.strokeStyle = `rgba(255,122,0,${(1 - p) * 0.95})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 8 + p * 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = C.orange;
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawRealAppHeader(ctx, scr, cartCount = 0, bellActive = false) {
  ctx.fillStyle = C.navy;
  ctx.fillRect(scr.sx, scr.sy, scr.sw, 34);
  drawMockImg(ctx, 'icons/bweretsa-icon.jpg', scr.sx + 9, scr.sy + 6, 22, 22, C.orange, 'B');
  ctx.fillStyle = C.white;
  ctx.font = '700 11.5px Montserrat, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Bweretsa Express', scr.sx + 36, scr.sy + 17);

  // Cart chip with live badge count
  ctx.fillStyle = cartCount > 0 ? 'rgba(255,122,0,0.22)' : 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(scr.sx + scr.sw - 80, scr.sy + 7, 38, 20, 6);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = '700 10px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🛒', scr.sx + scr.sw - 68, scr.sy + 17.5);
  if (cartCount > 0) {
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    ctx.arc(scr.sx + scr.sw - 51, scr.sy + 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.navy;
    ctx.font = '700 8.5px Montserrat, sans-serif';
    ctx.fillText(String(cartCount), scr.sx + scr.sw - 51, scr.sy + 12.5);
  }

  // Bell & menu
  ctx.fillStyle = bellActive ? C.orange : C.white;
  ctx.font = '700 12px sans-serif';
  ctx.fillText('🔔', scr.sx + scr.sw - 29, scr.sy + 17.5);
  ctx.fillStyle = C.white;
  ctx.fillText('☰', scr.sx + scr.sw - 12, scr.sy + 17.5);
}

function drawRealBottomTabs(ctx, scr, activeTab = 'home', cartCount = 0) {
  const by = scr.sy + scr.sh - 34;
  ctx.fillStyle = C.white;
  ctx.fillRect(scr.sx, by, scr.sw, 34);
  ctx.strokeStyle = '#DCE4EE';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(scr.sx, by);
  ctx.lineTo(scr.sx + scr.sw, by);
  ctx.stroke();

  const tabs = [
    ['home', '⌂', 'Home'],
    ['shop', '🛍', 'Shop'],
    ['cart', '🛒', 'Cart'],
    ['orders', '📦', 'Orders'],
    ['profile', '👤', 'Profile'],
  ];
  const tw = scr.sw / 5;
  tabs.forEach(([k, ic, lbl], i) => {
    const tx = scr.sx + tw * i + tw / 2;
    const isAct = activeTab === k;
    ctx.fillStyle = isAct ? C.orange : C.muted;
    ctx.font = '700 11.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ic, tx, by + 11);
    if (k === 'cart' && cartCount > 0) {
      ctx.fillStyle = C.orange;
      ctx.beginPath();
      ctx.arc(tx + 9, by + 7, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.navy;
      ctx.font = '700 7.5px Montserrat, sans-serif';
      ctx.fillText(String(cartCount), tx + 9, by + 7.5);
    }
    ctx.font = isAct ? '700 7.8px Montserrat, sans-serif' : '600 7.5px Montserrat, sans-serif';
    ctx.fillStyle = isAct ? C.navy : C.muted;
    ctx.fillText(lbl, tx, by + 25);
  });
}

// =========================================================================
// STEP-BY-STEP APP GUIDE ANIMATION (Real App Screens + Custom Orders)
// =========================================================================

export const VIDEOS = {
  tutorial: {
    id: 'tutorial',
    title: 'How Bweretsa Express Works',
    subtitle: 'Complete walkthrough of the app — Home, Shop, Cart, custom orders, Chat with Owner, and Active Orders & Order History.',
    duration: 88,
    scenes: [
      {
        start: 0, end: 12, label: 'Step 1: Home',
        caption: 'After signing in, Home shows your profile, this guide video, Bonya & Fresh Tomatoes, and customer testimonials.',
        voice: 'Step one, Home. After you sign in, Home shows your profile, this guide video, our featured Bonya and Fresh Tomatoes, and customer testimonials.',
      },
      {
        start: 12, end: 24, label: 'Step 2: Shop',
        caption: 'Tap Shop at the bottom to search products, browse all categories, or scroll down to Customize your order.',
        voice: 'Step two, Shop. Tap Shop at the bottom to search any product, browse all categories, or scroll down to customize your order if an item is missing.',
      },
      {
        start: 24, end: 36, label: 'Step 3: Add Items',
        caption: 'Tap "Add to order" on Bonya, Fresh Tomatoes, or any item. Watch the count rise on the Cart tab below.',
        voice: 'Step three. Tap Add to order on Bonya, Fresh Tomatoes, or any item you want. Watch the orange badge count go up on the Cart tab at the bottom.',
      },
      {
        start: 36, end: 49, label: 'Step 4: Cart & Custom Order',
        caption: 'Tap Cart to see My orders (items not sent yet). You can also add any custom order not listed in categories.',
        voice: 'Step four, Cart. Tap Cart at the bottom to see My orders that you have not sent yet. You can also add a custom order right below them.',
      },
      {
        start: 49, end: 62, label: 'Step 5: Send Order',
        caption: 'Still in Cart, enter your delivery location, preferred date, and payment plan, then tap "Send order".',
        voice: 'Step five, send your order. Right inside Cart, enter your delivery location, date, and payment plan, then tap Send order.',
      },
      {
        start: 62, end: 74, label: 'Step 6: Chat with Owner',
        caption: 'Right after sending, tap "Chat with Owner" below your confirmation to message us about that exact order.',
        voice: 'Step six, Chat with Owner. Right after you send your order, tap Chat with Owner below the confirmation to message us about that particular order.',
      },
      {
        start: 74, end: 88, label: 'Step 7: Orders',
        caption: 'Tap Orders for Active orders & Order history. Tap any order to track live steps, message us, and get email alerts.',
        voice: 'Step seven, Orders. Tap Orders at the bottom to see Active orders and Order history. Tap any order to track live progress, send messages, and get email updates even when the app is closed.',
      },
    ],
    draw(ctx, w, h, t) {
      const floorY = h * 0.80;
      drawBackground(ctx, w, h, 'studio', 0);

      const scenes = VIDEOS.tutorial.scenes;
      let sceneIdx = scenes.findIndex((s) => t >= s.start && t < s.end);
      if (sceneIdx === -1) sceneIdx = scenes.length - 1;
      const curScene = scenes[sceneIdx];
      const lt = clamp((t - curScene.start) / Math.max(0.1, curScene.end - curScene.start));

      // Large, clear real-app phone mockup on the right side
      const phoneX = 560;
      const phoneY = 194;
      const scr = drawPhoneFrame(ctx, phoneX, phoneY, 318, 296);

      // Left-side step title card
      const sceneColors = [C.navy, C.orange, '#0F766E', C.navy, C.orange, '#1D4ED8', C.green];
      ctx.save();
      ctx.fillStyle = '#F4F7FB';
      ctx.strokeStyle = sceneColors[sceneIdx];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(28, 54, 336, 92, 14);
      ctx.fill();
      ctx.stroke();

      const titles = [
        ['1. Home & Profile', 'Video, Bonya, Tomatoes & Reviews'],
        ['2. Open Shop', 'Search, categories & custom order'],
        ['3. Add to your Cart', 'Orange count updates on Cart tab'],
        ['4. Cart (My orders)', 'Unsent items + custom request'],
        ['5. Location & Send order', 'Fill details right inside Cart'],
        ['6. Chat with Owner', 'Message us about that order'],
        ['7. Orders & History', 'Active orders, track & email alerts'],
      ];
      ctx.fillStyle = C.navy;
      ctx.font = '700 18px Montserrat, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(titles[sceneIdx][0], 46, 84);
      ctx.fillStyle = C.muted;
      ctx.font = '600 12.5px Montserrat, sans-serif';
      ctx.fillText(titles[sceneIdx][1], 46, 112);
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i < sceneIdx ? C.green : i === sceneIdx ? C.orange : '#CBD5E1';
        ctx.beginPath();
        ctx.arc(52 + i * 20, 134, i === sceneIdx ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const enter = clamp(t / 1.8);
      const mascotX = lerp(95, 215, easeOut(enter));
      let pointTarget = null;
      let mood = 'happy';

      if (sceneIdx === 0) {
        // STEP 1: Home after login (Profile intro + Video + Bonya & Tomato + Testimonials)
        drawRealAppHeader(ctx, scr, 0);
        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#DCE4EE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 42, scr.sw - 24, 34, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 10.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Hello! Welcome back', scr.sx + 20, scr.sy + 55);
        ctx.fillStyle = C.muted;
        ctx.font = '600 8px Montserrat, sans-serif';
        ctx.fillText('Your profile · Open Shop anytime', scr.sx + 20, scr.sy + 67);

        // Mini video card
        ctx.fillStyle = C.navy;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 82, scr.sw - 24, 48, 8);
        ctx.fill();
        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.arc(phoneX, scr.sy + 106, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▶', phoneX + 1, scr.sy + 106.5);
        ctx.fillStyle = C.white;
        ctx.font = '600 7.8px Montserrat, sans-serif';
        ctx.fillText('How it works video', phoneX, scr.sy + 124);

        // Bonya & Tomatoes side by side
        [
          ['products/bonya-fish.jpg', 'Bonya', scr.sx + 12],
          ['products/tomatoes-real.jpg', 'Tomatoes', scr.sx + 152],
        ].forEach(([src, name, bx]) => {
          ctx.fillStyle = C.white;
          ctx.strokeStyle = '#DCE4EE';
          ctx.beginPath();
          ctx.roundRect(bx, scr.sy + 136, 134, 58, 8);
          ctx.fill();
          ctx.stroke();
          drawMockImg(ctx, src, bx + 6, scr.sy + 142, 46, 46, '#FEF3C7', name[0]);
          ctx.fillStyle = C.navy;
          ctx.font = '700 9.5px Montserrat, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(name, bx + 58, scr.sy + 162);
          ctx.fillStyle = C.orange;
          ctx.font = '700 7.8px Montserrat, sans-serif';
          ctx.fillText('Add to order', bx + 58, scr.sy + 177);
        });

        // Testimonials strip
        ctx.fillStyle = '#FFF7ED';
        ctx.strokeStyle = '#FDBA74';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 199, scr.sw - 24, 21, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 8px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ Testimonials & customer photos', phoneX, scr.sy + 209.5);

        drawRealBottomTabs(ctx, scr, 'home', 0);
        const tx = scr.sx + scr.sw * 0.30;
        const ty = scr.sy + scr.sh - 17;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };

      } else if (sceneIdx === 1) {
        // STEP 2: Shop screen — Search bar, Categories, and Custom Order below
        drawRealAppHeader(ctx, scr, 0);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Shop', scr.sx + 12, scr.sy + 48);

        ctx.fillStyle = C.white;
        ctx.strokeStyle = lt > 0.25 ? C.orange : '#CBD5E1';
        ctx.lineWidth = lt > 0.25 ? 2 : 1.5;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 78, 25, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.font = '600 9px Montserrat, sans-serif';
        ctx.fillText(lt > 0.45 ? 'Bonya|' : 'Search all products...', scr.sx + 20, scr.sy + 71);
        ctx.fillStyle = C.navy;
        ctx.beginPath();
        ctx.roundRect(scr.sx + scr.sw - 60, scr.sy + 58, 48, 25, 7);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.textAlign = 'center';
        ctx.fillText('Search', scr.sx + scr.sw - 36, scr.sy + 71);

        const cats = [
          ['products/cat-food.jpg', 'Food items'],
          ['products/cat-agri.jpg', 'Agricultural'],
          ['products/cat-house.jpg', 'House'],
          ['products/cat-audio.jpg', 'Electronics'],
        ];
        cats.forEach(([src, name], i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = scr.sx + 12 + col * 140;
          const cy = scr.sy + 91 + row * 48;
          ctx.fillStyle = C.white;
          ctx.strokeStyle = '#DCE4EE';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(cx, cy, 132, 42, 8);
          ctx.fill();
          ctx.stroke();
          drawMockImg(ctx, src, cx + 5, cy + 5, 32, 32, '#E2E8F0', name[0]);
          ctx.fillStyle = C.navy;
          ctx.font = '700 9px Montserrat, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(name, cx + 43, cy + 21);
        });

        // Customize your order box below categories
        ctx.fillStyle = '#FFF7ED';
        ctx.strokeStyle = C.orange;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 189, scr.sw - 24, 30, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('↓ Scroll down: Customize your order', phoneX, scr.sy + 204);

        drawRealBottomTabs(ctx, scr, 'shop', 0);
        const tapX = lt < 0.45 ? scr.sx + scr.sw - 36 : phoneX;
        const tapY = lt < 0.45 ? scr.sy + 71 : scr.sy + 204;
        drawTapRing(ctx, tapX, tapY, t);
        pointTarget = { x: (tapX - mascotX) / 1.05, y: (tapY - floorY) / 1.05 };

      } else if (sceneIdx === 2) {
        // STEP 3: Add Bonya & Fresh Tomatoes — Cart tab badge counts up!
        const count = lt < 0.35 ? 0 : lt < 0.72 ? 1 : 2;
        drawRealAppHeader(ctx, scr, count);
        ctx.fillStyle = C.navy;
        ctx.font = '700 11.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Tap "Add to order" on items', scr.sx + 12, scr.sy + 48);

        const prods = [
          ['products/bonya-fish.jpg', 'Bonya (Dried Fish)', 'kg · Mitundu', count >= 1],
          ['products/tomatoes-real.jpg', 'Fresh tomatoes', 'kg · Mitundu', count >= 2],
        ];
        prods.forEach(([src, name, meta, added], i) => {
          const iy = scr.sy + 64 + i * 68;
          ctx.fillStyle = C.white;
          ctx.strokeStyle = added ? C.green : '#DCE4EE';
          ctx.lineWidth = added ? 2 : 1;
          ctx.beginPath();
          ctx.roundRect(scr.sx + 12, iy, scr.sw - 24, 58, 9);
          ctx.fill();
          ctx.stroke();
          drawMockImg(ctx, src, scr.sx + 18, iy + 7, 44, 44, '#FEF3C7', name[0]);
          ctx.fillStyle = C.navy;
          ctx.font = '700 10.5px Montserrat, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(name, scr.sx + 69, iy + 22);
          ctx.fillStyle = C.muted;
          ctx.font = '600 8.5px Montserrat, sans-serif';
          ctx.fillText(meta, scr.sx + 69, iy + 38);

          const bx = scr.sx + scr.sw - 96;
          const by = iy + 17;
          ctx.fillStyle = added ? C.green : C.orange;
          ctx.beginPath();
          ctx.roundRect(bx, by, 76, 24, 6);
          ctx.fill();
          ctx.fillStyle = added ? C.white : C.navy;
          ctx.font = '700 8.5px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(added ? 'Added ✓' : 'Add to order', bx + 38, by + 12.5);
        });
        drawRealBottomTabs(ctx, scr, 'shop', count);
        const activeIdx = lt < 0.55 ? 0 : 1;
        const tx = scr.sx + scr.sw - 58;
        const ty = scr.sy + 93 + activeIdx * 68;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };
        if (count === 2) mood = 'excited';

      } else if (sceneIdx === 3) {
        // STEP 4: Cart tab — My orders (unsent) + Add custom order not in categories
        const count = lt > 0.72 ? 3 : 2;
        drawRealAppHeader(ctx, scr, count);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('My orders (Cart)', scr.sx + 12, scr.sy + 48);

        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#DCE4EE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 24, 46, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.fillText('Bonya · 1 kg   &   Fresh tomatoes · 1 kg', scr.sx + 20, scr.sy + 76);
        ctx.fillStyle = C.muted;
        ctx.font = '600 8px Montserrat, sans-serif';
        ctx.fillText('Not sent yet · Adjust qty with - or +', scr.sx + 20, scr.sy + 92);

        ctx.fillStyle = C.white;
        ctx.strokeStyle = C.orange;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 112, scr.sw - 24, 102, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9px Montserrat, sans-serif';
        ctx.fillText('Add order not included in categories', scr.sx + 20, scr.sy + 127);

        const typedName = 'Green maize'.slice(0, Math.floor(clamp((lt - 0.12) / 0.4) * 11));
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 20, scr.sy + 138, scr.sw - 40, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '600 9.5px Montserrat, sans-serif';
        ctx.fillText(typedName || 'Type any item...', scr.sx + 28, scr.sy + 150);

        ctx.fillStyle = lt > 0.72 ? C.green : C.navy;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 20, scr.sy + 172, scr.sw - 40, 28, 6);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lt > 0.72 ? '✓ Added to My orders!' : 'Add to my order', phoneX, scr.sy + 186);

        drawRealBottomTabs(ctx, scr, 'cart', count);
        const tx = lt < 0.2 ? phoneX : phoneX;
        const ty = lt < 0.2 ? scr.sy + scr.sh - 17 : scr.sy + 186;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };
        if (lt > 0.72) mood = 'excited';

      } else if (sceneIdx === 4) {
        // STEP 5: Delivery location & Send order right inside Cart
        drawRealAppHeader(ctx, scr, 3);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Delivery details & send', scr.sx + 12, scr.sy + 48);

        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#DCE4EE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 24, 114, 9);
        ctx.fill();
        ctx.stroke();

        const lines = [
          ['Delivery place', 'Bunda Hostel Block C'],
          ['Preferred date', 'Saturday'],
          ['Payment plan', 'Cash / Airtel / Mpamba'],
          ['Pricing', 'Discussed in chat'],
        ];
        lines.forEach(([k, v], i) => {
          const ly = scr.sy + 76 + i * 25;
          ctx.fillStyle = C.muted;
          ctx.font = '600 8.5px Montserrat, sans-serif';
          ctx.fillText(k, scr.sx + 22, ly);
          ctx.fillStyle = i === 3 ? C.green : C.navy;
          ctx.font = '700 9.5px Montserrat, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(v, scr.sx + scr.sw - 22, ly);
          ctx.textAlign = 'left';
        });

        const sent = lt > 0.58;
        ctx.fillStyle = sent ? C.green : C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 182, scr.sw - 24, 34, 9);
        ctx.fill();
        ctx.fillStyle = sent ? C.white : C.navy;
        ctx.font = '700 11px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sent ? '✓ Order sent!' : 'Send order', phoneX, scr.sy + 199);

        drawRealBottomTabs(ctx, scr, 'cart', sent ? 0 : 3);
        drawTapRing(ctx, phoneX, scr.sy + 199, t);
        pointTarget = { x: (phoneX - mascotX) / 1.05, y: (scr.sy + 199 - floorY) / 1.05 };
        if (sent) mood = 'excited';

      } else if (sceneIdx === 5) {
        // STEP 6: Chat with Owner button right after sending & live chat
        drawRealAppHeader(ctx, scr, 0);
        ctx.fillStyle = C.navy;
        ctx.font = '700 11.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Order sent · Chat with Owner', scr.sx + 12, scr.sy + 48);

        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 24, 24, 7);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💬 Chat with Owner (this order)', phoneX, scr.sy + 70);

        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 88, scr.sw - 24, 94, 9);
        ctx.fill();

        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 92, scr.sy + 96, 186, 32, 9);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.textAlign = 'left';
        ctx.font = '600 8.8px Montserrat, sans-serif';
        ctx.fillText('Hi! Please confirm my Bonya', scr.sx + 102, scr.sy + 109);
        ctx.fillText('and Tomatoes order.', scr.sx + 102, scr.sy + 120);

        if (lt > 0.35) {
          ctx.fillStyle = C.white;
          ctx.strokeStyle = '#DCE4EE';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(scr.sx + 20, scr.sy + 135, 200, 38, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.navy;
          ctx.font = '700 8.2px Montserrat, sans-serif';
          ctx.fillText('Bweretsa Express', scr.sx + 30, scr.sy + 147);
          ctx.font = '600 8.6px Montserrat, sans-serif';
          ctx.fillText('Confirmed! Ready for Saturday.', scr.sx + 30, scr.sy + 161);
          mood = 'excited';
        }

        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 188, scr.sw - 78, 26, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.font = '600 8.8px Montserrat, sans-serif';
        ctx.fillText('Type a message...', scr.sx + 20, scr.sy + 201);

        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + scr.sw - 60, scr.sy + 188, 48, 26, 7);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Send', scr.sx + scr.sw - 36, scr.sy + 201);

        drawRealBottomTabs(ctx, scr, 'cart', 0);
        const tx = lt < 0.35 ? phoneX : scr.sx + scr.sw - 36;
        const ty = lt < 0.35 ? scr.sy + 70 : scr.sy + 201;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };

      } else {
        // STEP 7: Orders tab — Active orders & Order history + Track & Email updates
        const step = Math.min(3, Math.floor(lt * 4));
        drawRealAppHeader(ctx, scr, 0, true);
        ctx.fillStyle = C.navy;
        ctx.font = '700 11.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Orders · Active & History', scr.sx + 12, scr.sy + 48);

        ['Pending', 'Bought', 'In Transit', 'Delivered'].forEach((n, i) => {
          const sx = scr.sx + 44 + i * 70;
          const sy = scr.sy + 80;
          if (i < 3) {
            ctx.strokeStyle = i < step ? C.green : '#CBD5E1';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx + 12, sy);
            ctx.lineTo(sx + 58, sy);
            ctx.stroke();
          }
          ctx.fillStyle = i < step ? C.green : i === step ? C.orange : '#E2E8F0';
          ctx.beginPath();
          ctx.arc(sx, sy, 11.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = i < step ? C.white : C.navy;
          ctx.font = '700 9px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(i < step ? '✓' : String(i + 1), sx, sy + 1);
          ctx.fillStyle = i <= step ? C.navy : C.muted;
          ctx.font = i === step ? '700 8px Montserrat, sans-serif' : '600 7.8px Montserrat, sans-serif';
          ctx.fillText(n, sx, sy + 20);
        });

        // Two compact pills: Active orders / Order history
        ctx.fillStyle = '#ECFDF5';
        ctx.strokeStyle = C.green;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 114, 134, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 8.5px Montserrat, sans-serif';
        ctx.fillText('Active orders (1)', scr.sx + 79, scr.sy + 126);

        ctx.fillStyle = '#F1F5F9';
        ctx.strokeStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 152, scr.sy + 114, 134, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.muted;
        ctx.fillText('Order history', scr.sx + 219, scr.sy + 126);

        // Incoming Email Notification card
        const mailMsgs = [
          'Order received! Tap to open chat.',
          'Items bought at Mitundu Market!',
          'In Transit: heading to Bunda!',
          'Delivered! Saved in Order history.',
        ];
        ctx.fillStyle = '#0B2545';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 146, scr.sw - 24, 62, 10);
        ctx.fill();
        ctx.fillStyle = C.orange;
        ctx.font = '700 8.6px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('✉ EMAIL UPDATE (even when closed)', scr.sx + 22, scr.sy + 163);
        ctx.fillStyle = C.white;
        ctx.font = '700 10px Montserrat, sans-serif';
        ctx.fillText('Bweretsa Express', scr.sx + 22, scr.sy + 180);
        ctx.font = '600 9px Montserrat, sans-serif';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(mailMsgs[step], scr.sx + 22, scr.sy + 196);

        drawRealBottomTabs(ctx, scr, 'orders', 0);
        if (step >= 2) mood = 'excited';
      }

      drawMascot(ctx, {
        x: mascotX,
        y: floorY,
        scale: 1.02,
        facing: 1,
        time: t,
        walkSpeed: enter < 0.98 ? 0.9 : 0,
        walkPhase: t * 6.8,
        mood,
        role: 'runner',
        speaking: true,
        speechSeed: 0.9,
        rightHandTarget: t > 82 ? null : pointTarget,
        waveRight: t > 82 ? 1 : 0,
        waveLeft: t > 82 ? 0.6 : 0,
      });
    },
  },
};

const fmtSec = (s) => {
  const n = Math.max(0, Math.floor(s));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

/**
 * Primary Advertising Video block — plays ONLY the user's original uploaded MP4.
 */
export function adVideoBlock() {
  return `<div class="card">
    <h2 style="margin:0 0 6px">Bweretsa Express — Advertising Video</h2>
    <p class="small muted" style="margin:0 0 10px">Official advertising video (ready for your Chichewa voiceover).</p>
    <div class="video-box" style="background:#0B2545">
      <video controls playsinline preload="metadata" poster="icons/bweretsa-logo-full.jpg" src="videos/bweretsa-ad.mp4" style="width:100%;height:100%;object-fit:contain"></video>
    </div>
    <p class="small muted" style="margin:8px 0 0">Contact: <b>0897470024</b> &middot; WhatsApp: <b>0988609202</b> &middot; Service area: <b>Bunda campus</b></p>
  </div>`;
}

/**
 * Returns HTML markup for the step-by-step How It Works animated guide player.
 */
export function stickmanBlock(videoId, { heading = true } = {}) {
  const v = VIDEOS[videoId];
  if (!v) return '';
  return `<div class="card stickman-card" data-stickman-id="${videoId}" ${heading ? '' : 'style="border:0;padding:0"'}>
    ${heading ? `<div class="row between" style="margin-bottom:6px"><h2 style="margin:0">${v.title}</h2><span class="pill">Step-by-Step Guide</span></div>` : ''}
    <p class="small muted" style="margin:0 0 10px">${v.subtitle}</p>
    <div class="stickman-stage">
      <canvas width="860" height="430" aria-label="${v.title}"></canvas>
      <button type="button" class="play stickman-play-overlay" aria-label="Play ${v.title}">&#9654;</button>
    </div>
    <div class="stickman-controls">
      <button type="button" class="btn sm" data-sm-toggle>Play</button>
      <button type="button" class="btn sm ghost" data-sm-restart>Restart</button>
      <input type="range" min="0" max="${v.duration}" step="0.1" value="0" aria-label="Video timeline" data-sm-seek>
      <span class="small muted" data-sm-time>0:00 / ${fmtSec(v.duration)}</span>
      <button type="button" class="btn sm ghost" data-sm-voice aria-pressed="false" title="Keep off when recording Chichewa voiceover">🔇 Silent (Chichewa VO)</button>
    </div>
    <div class="chips" style="margin-top:8px">
      ${v.scenes.map((s, i) => `<button type="button" class="chip" data-sm-jump="${s.start}" data-sm-idx="${i}">${s.label}</button>`).join('')}
    </div>
    <details class="transcript"><summary>Read all 7 steps</summary><ol class="small" style="padding-left:18px">${v.scenes.map((s) => `<li><b>${s.label}:</b> ${s.caption}</li>`).join('')}</ol></details>
  </div>`;
}

export function bindStickmanPlayers(root) {
  const cleanups = [];

  root.querySelectorAll('.stickman-card').forEach((card) => {
    const id = card.dataset.stickmanId;
    const v = VIDEOS[id];
    if (!v) return;

    const canvas = card.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const overlayBtn = card.querySelector('.stickman-play-overlay');
    const toggleBtn = card.querySelector('[data-sm-toggle]');
    const restartBtn = card.querySelector('[data-sm-restart]');
    const seek = card.querySelector('[data-sm-seek]');
    const timeEl = card.querySelector('[data-sm-time]');
    const voiceBtn = card.querySelector('[data-sm-voice]');
    const chapterBtns = [...card.querySelectorAll('[data-sm-jump]')];

    const W = 860;
    const H = 430;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let playing = false;
    let voiceOn = false;
    let t = 0;
    let lastTs = null;
    let raf = 0;
    let lastSceneIdx = -1;
    let speakingNow = false;
    let speechStartedAt = 0;

    function stopSpeech() {
      speakingNow = false;
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    function speakScene(idx) {
      if (!voiceOn || !('speechSynthesis' in window)) {
        speakingNow = false;
        return;
      }
      const sc = v.scenes[idx];
      if (!sc) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(sc.voice);
        u.rate = 0.94;
        u.lang = 'en-GB';
        speakingNow = true;
        speechStartedAt = performance.now();
        u.onend = () => { speakingNow = false; };
        u.onerror = () => { speakingNow = false; };
        window.speechSynthesis.speak(u);
      } catch {
        speakingNow = false;
      }
    }

    function currentSceneIndex() {
      const idx = v.scenes.findIndex((s) => t >= s.start && t < s.end);
      return idx === -1 ? v.scenes.length - 1 : idx;
    }

    function renderFrame() {
      ctx.clearRect(0, 0, W, H);
      v.draw(ctx, W, H, Math.min(t, v.duration - 0.01));
      const idx = currentSceneIndex();
      const sc = v.scenes[idx];
      if (sc) drawSubtitleBar(ctx, W, H, sc.caption, sc.label, id === 'intro' ? 'REMASTER' : 'GUIDE');
      seek.value = t.toFixed(1);
      timeEl.textContent = `${fmtSec(t)} / ${fmtSec(v.duration)}`;
      chapterBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
      if (playing && idx !== lastSceneIdx) {
        lastSceneIdx = idx;
        speakScene(idx);
      }
    }

    function loop(ts) {
      if (!playing) return;
      if (lastTs == null) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const idx = currentSceneIndex();
      const sc = v.scenes[idx];
      const nextT = t + dt;

      // Never cut off the narrator mid-sentence: wait cleanly at the end of a scene until speech finishes.
      const speechWaitTimedOut = (performance.now() - speechStartedAt) > 15000;
      const stillSpeaking = voiceOn && speakingNow && !speechWaitTimedOut;
      if (sc && stillSpeaking && nextT >= sc.end - 0.08) {
        t = Math.min(sc.end - 0.08, t + dt * 0.02);
      } else {
        t = nextT;
      }

      if (t >= v.duration && !stillSpeaking) {
        t = v.duration;
        playing = false;
        overlayBtn.hidden = false;
        toggleBtn.textContent = 'Replay';
        stopSpeech();
      }
      renderFrame();
      if (playing) raf = requestAnimationFrame(loop);
    }

    function setPlaying(next) {
      if (next && t >= v.duration - 0.05) { t = 0; lastSceneIdx = -1; }
      playing = next;
      lastTs = null;
      overlayBtn.hidden = playing;
      toggleBtn.textContent = playing ? 'Pause' : 'Play';
      if (playing) {
        lastSceneIdx = currentSceneIndex();
        speakScene(lastSceneIdx);
        raf = requestAnimationFrame(loop);
      } else {
        cancelAnimationFrame(raf);
        stopSpeech();
        renderFrame();
      }
    }

    overlayBtn.addEventListener('click', () => setPlaying(true));
    toggleBtn.addEventListener('click', () => setPlaying(!playing));
    restartBtn.addEventListener('click', () => { t = 0; lastSceneIdx = -1; setPlaying(true); });
    seek.addEventListener('input', () => {
      t = Number(seek.value) || 0;
      lastSceneIdx = currentSceneIndex();
      renderFrame();
      if (playing) speakScene(lastSceneIdx);
    });
    chapterBtns.forEach((b) => b.addEventListener('click', () => {
      t = Number(b.dataset.smJump) || 0;
      lastSceneIdx = -1;
      setPlaying(true);
    }));
    voiceBtn.addEventListener('click', () => {
      voiceOn = !voiceOn;
      voiceBtn.setAttribute('aria-pressed', String(voiceOn));
      voiceBtn.textContent = voiceOn ? '🔊 English preview' : '🔇 Silent (Chichewa VO)';
      if (voiceOn && playing) speakScene(currentSceneIndex());
      else stopSpeech();
    });

    t = 0.01;
    renderFrame();
    ['icons/bweretsa-icon.jpg', 'products/cat-agri.jpg', 'products/cat-food.jpg', 'products/cat-house.jpg', 'products/cat-audio.jpg', 'products/bonya-fish.jpg', 'products/tomatoes-real.jpg', 'products/cooking-oil.jpg', 'products/irish-potatoes-real.jpg'].forEach((src) => {
      const img = new Image();
      img.onload = () => { if (!playing) renderFrame(); };
      img.src = src;
    });
    cleanups.push(() => { cancelAnimationFrame(raf); stopSpeech(); });
  });

  return () => cleanups.forEach((fn) => fn());
}
