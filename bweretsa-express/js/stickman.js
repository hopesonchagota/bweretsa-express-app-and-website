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

function drawSubtitleBar(ctx, w, h, text, label, badge) {
  ctx.save();
  ctx.fillStyle = 'rgba(11,37,69,0.88)';
  ctx.beginPath();
  ctx.roundRect(18, 14, 240, 30, 15);
  ctx.fill();
  ctx.fillStyle = C.orange;
  ctx.font = '700 11.5px Montserrat, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, 32, 29);
  ctx.fillStyle = C.white;
  ctx.font = '600 12.5px Montserrat, sans-serif';
  ctx.fillText(label, 32 + ctx.measureText(badge).width + 10, 29);

  ctx.fillStyle = 'rgba(11,37,69,0.9)';
  ctx.beginPath();
  ctx.roundRect(22, h - 54, w - 44, 42, 12);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = '600 14px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h - 33, w - 72);
  ctx.restore();
}

// =========================================================================
// TWO ARTICULATED MASCOT ANIMATIONS (with realistic walk & lip-sync)
// =========================================================================

export const VIDEOS = {
  // Remastered animated version of the user's advertising story
  // (shown as an optional toggle tab alongside their uploaded MP4!)
  intro: {
    id: 'intro',
    title: 'Advertising Video — Animated Remaster (Moving Limbs & Lips)',
    subtitle: 'Silent for Chichewa voiceover — smooth walking gait & animated lip movement',
    duration: 42,
    scenes: [
      {
        start: 0, end: 8, label: '1. Greeting',
        caption: 'Moni! Mumafuna kukagula zinthu koma mulibe nthawi?',
        voice: 'Hello there! Do you want to go shopping, but you do not have the time?',
      },
      {
        start: 8, end: 16, label: '2. Too busy',
        caption: 'Ndili ndi zinthu zambiri... ndipo transport zadula!',
        voice: 'Maybe you are busy with work, and transport costs make shopping expensive.',
      },
      {
        start: 16, end: 25, label: '3. Market trip',
        caption: 'Osadanda! Timayenda ku Mitundu Market ndi Lilongwe Town.',
        voice: 'Do not worry! At Bweretsa Express, we go to Mitundu Market and Lilongwe Town for you.',
      },
      {
        start: 25, end: 34, label: '4. Delivery',
        caption: 'Order yanu ili munjira — mumlipira pokalandira stuff!',
        voice: 'Your order is on the way! You check your goods first, then pay directly on delivery.',
      },
      {
        start: 34, end: 42, label: '5. Halfway fee',
        caption: 'Basic pricing: halfway transport, negotiable on goods! (0988609202)',
        voice: 'Our basic pricing is halfway transport, negotiable based on the amount of goods. Bweretsa Express!',
      },
    ],
    draw(ctx, w, h, t) {
      const floorY = h * 0.82;
      if (t < 8) {
        const lt = t / 8;
        drawBackground(ctx, w, h, 'studio', 0);
        const walkIn = clamp(lt / 0.32);
        const rx = lerp(60, 290, easeOut(walkIn));
        drawMascot(ctx, {
          x: rx, y: floorY, scale: 1.24, facing: 1, time: t,
          walkSpeed: walkIn < 0.98 ? 0.95 : 0,
          walkPhase: t * 6.8,
          mood: 'happy', role: 'runner',
          speaking: walkIn >= 0.8, speechSeed: 0.4,
          waveRight: walkIn >= 0.85 ? 1 : 0,
        });
        if (walkIn >= 0.75) {
          drawBubble(ctx, 560, 155, 290, 68, 'Moni! Bweretsa Express\n"Zanobi!"', C.white, C.navy);
        }
      } else if (t < 16) {
        const lt = (t - 8) / 8;
        drawBackground(ctx, w, h, 'studio', 0);
        const walkIn = clamp(lt / 0.3);
        // Worried customer walks in realistically & talks!
        drawMascot(ctx, {
          x: lerp(w - 60, 560, easeOut(walkIn)), y: floorY, scale: 1.2, facing: -1, time: t,
          walkSpeed: walkIn < 0.98 ? 0.85 : 0,
          walkPhase: t * 6.2,
          mood: 'worried', role: 'customer',
          speaking: walkIn >= 0.8, speechSeed: 1.5,
          lean: walkIn >= 0.95 ? -0.06 : 0,
        });
        drawYellowBus(ctx, 210, floorY - 4, t * 2.5, 0.95);
        drawBubble(ctx, 540, 128, 300, 62, 'Eeh ndili ndi stuff zambiri!\nTransport zadulaso...', C.yellow, C.navy);
      } else if (t < 25) {
        const lt = (t - 16) / 9;
        drawBackground(ctx, w, h, 'road', t * 140);
        drawYellowBus(ctx, lerp(-140, w * 0.56, easeOut(clamp(lt / 0.45))), floorY + 12, t * 8.5, 1.25);
        // Runner walking briskly beside market sign
        drawMascot(ctx, {
          x: lerp(120, 260, easeOut(clamp(lt / 0.5))), y: floorY + 4, scale: 1.12, facing: 1, time: t,
          walkSpeed: lt < 0.65 ? 1.0 : 0, walkPhase: t * 7.6,
          mood: 'happy', role: 'runner', speaking: true, speechSeed: 2.3,
          carryRight: 'basket',
        });
        drawBubble(ctx, w - 180, 118, 250, 56, 'Mitundu & Town:\nOrder yanu ili munjira!', C.white, C.navy);
      } else if (t < 34) {
        const lt = (t - 25) / 9;
        drawBackground(ctx, w, h, 'studio', 0);
        const approach = clamp(lt / 0.35);
        drawMascot(ctx, {
          x: lerp(100, 320, easeOut(approach)), y: floorY, scale: 1.2, facing: 1, time: t,
          walkSpeed: approach < 0.98 ? 0.95 : 0, walkPhase: t * 7.0,
          mood: 'happy', role: 'runner', speaking: approach >= 0.75, speechSeed: 0.7,
          carryRight: 'basket', thumbsUp: approach >= 0.95,
        });
        drawMascot(ctx, {
          x: 560, y: floorY, scale: 1.2, facing: -1, time: t,
          mood: lt > 0.55 ? 'excited' : 'happy', role: 'customer',
          speaking: lt > 0.55, speechSeed: 3.1,
          carryLeft: lt > 0.55 ? 'basket' : null,
          waveRight: lt > 0.65 ? 1 : 0,
        });
        drawBubble(ctx, w / 2, 118, 350, 60, '1. Goods delivered first\n2. Check items  3. Then pay!', C.green, C.white);
      } else {
        drawBackground(ctx, w, h, 'navy', 0);
        drawMascot(ctx, {
          x: 220, y: floorY, scale: 1.24, facing: 1, time: t,
          mood: 'excited', role: 'runner', speaking: true, speechSeed: 1.1,
          waveRight: 1, carryLeft: 'bag',
        });
        drawBubble(ctx, 565, 165, 380, 128, 'BWERETSA EXPRESS\nHalfway transport — negotiable!\nSmall = less · Lots = higher\nWhatsApp: 0988609202', C.white, C.navy);
      }
    },
  },

  // How to Use the App — matches the white-suit mascot, realistic walk & lips!
  tutorial: {
    id: 'tutorial',
    title: 'How to Use the App (Mascot Guide)',
    subtitle: 'White-suit mascot with smooth walking & moving lips — ready for your Chichewa script',
    duration: 48,
    scenes: [
      {
        start: 0, end: 8, label: '1. Icons',
        caption: 'Learn the icons: Home, Search, Shop Cart, Bell alerts, Orders, and Profile.',
        voice: 'Welcome! Here are the main icons in Bweretsa Express: Home, Search, Cart, Bell notifications, Orders, and Profile.',
      },
      {
        start: 8, end: 16, label: '2. Browse',
        caption: 'Tap Search or Shop, choose what you need, and tap Add to order.',
        voice: 'Step one: tap the Search or Shop icon to browse items, then tap Add to order.',
      },
      {
        start: 16, end: 24, label: '3. Cart',
        caption: 'Tap Cart, adjust quantities (+ or -). Basic fee: halfway transport, negotiable on goods.',
        voice: 'Step two: tap the Cart icon and adjust quantities. Our basic fee is halfway transport, negotiable based on the amount of goods.',
      },
      {
        start: 24, end: 33, label: '4. Order',
        caption: 'Tap Place Order in App. We get an email alert and chat with you inside the app to agree on the fee.',
        voice: 'Step three: tap Place Order in the App. We get notified by email and reply in your order chat to confirm and negotiate the fee. No online payment!',
      },
      {
        start: 33, end: 41, label: '5. Track',
        caption: 'Open Orders to follow live steps: Pending, Bought, In Transit, Delivered!',
        voice: 'Step four: open the Orders icon to track your delivery live: Pending, Bought, In Transit, and Delivered.',
      },
      {
        start: 41, end: 48, label: '6. Help',
        caption: 'Tap Bell for alerts, Chat for help, and Profile for loyalty discounts!',
        voice: 'Finally, tap the Bell for updates, Chat for questions, and Profile for loyalty discounts.',
      },
    ],
    draw(ctx, w, h, t) {
      const floorY = h * 0.82;
      drawBackground(ctx, w, h, 'studio', 0);

      const phoneX = 540;
      const phoneY = 210;
      const scr = drawPhoneFrame(ctx, phoneX, phoneY, 304, 336);

      ctx.fillStyle = C.navy;
      ctx.fillRect(scr.sx, scr.sy, scr.sw, 38);
      ctx.fillStyle = C.white;
      ctx.font = '700 13px Montserrat, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Bweretsa Express', scr.sx + 14, scr.sy + 23);

      // Mascot walks realistically into frame on the opening seconds
      const enter = clamp(t / 2.2);
      const mascotX = lerp(90, 235, easeOut(enter));
      let pointTarget = null;
      let mood = 'happy';

      if (t < 8) {
        const idx = Math.min(5, Math.floor((t / 8) * 6));
        [['⌂', 'Home'], ['🔍', 'Search'], ['🛒', 'Cart'], ['🔔', 'Alerts'], ['📦', 'Orders'], ['👤', 'Profile']].forEach(([ic, lbl], i) => {
          const ix = scr.sx + 52 + (i % 3) * 90;
          const iy = scr.sy + 102 + Math.floor(i / 3) * 96;
          drawAppIconTile(ctx, ix, iy, 56, ic, lbl, i === idx, t);
          if (i === idx && enter >= 0.9) pointTarget = { x: (ix - mascotX) / 1.15, y: (iy - floorY) / 1.15 };
        });
      } else if (t < 16) {
        const lt = (t - 8) / 8;
        ctx.fillStyle = C.white;
        ctx.strokeStyle = C.orange;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 14, scr.sy + 52, scr.sw - 28, 32, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '600 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('🔍  Tomatoes, Oil, Rice...', scr.sx + 24, scr.sy + 72);
        [['Tomatoes', 'Mitundu Market', lt > 0.25], ['Cooking oil', 'Lilongwe Town', lt > 0.55], ['Sugar', 'Mitundu Market', lt > 0.8]].forEach(([n, m, added], i) => {
          const iy = scr.sy + 98 + i * 60;
          ctx.fillStyle = C.white;
          ctx.strokeStyle = added ? C.green : '#CBD5E1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(scr.sx + 14, iy, scr.sw - 28, 50, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.navy;
          ctx.font = '700 12px Montserrat, sans-serif';
          ctx.fillText(n, scr.sx + 24, iy + 22);
          ctx.fillStyle = C.muted;
          ctx.font = '400 10px Montserrat, sans-serif';
          ctx.fillText(m, scr.sx + 24, iy + 38);
          ctx.fillStyle = added ? C.green : C.orange;
          ctx.beginPath();
          ctx.roundRect(scr.sx + scr.sw - 90, iy + 13, 66, 24, 7);
          ctx.fill();
          ctx.fillStyle = added ? C.white : C.navy;
          ctx.font = '700 10px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(added ? 'Added ✓' : '+ Add', scr.sx + scr.sw - 57, iy + 28);
          ctx.textAlign = 'left';
          if (i === Math.min(2, Math.floor(lt * 3))) pointTarget = { x: (scr.sx + scr.sw - 75 - mascotX) / 1.15, y: (iy + 25 - floorY) / 1.15 };
        });
      } else if (t < 24) {
        const qty = 1 + Math.floor(((t - 16) / 8) * 3);
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 14, scr.sy + 56, scr.sw - 28, 82, 12);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 13px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`🛒 Tomatoes  [-]  ${qty}  [+]`, scr.sx + 26, scr.sy + 100);
        ctx.fillStyle = C.yellow;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 14, scr.sy + 154, scr.sw - 28, 68, 12);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.fillText('Basic: Halfway transport', scr.sx + 24, scr.sy + 180);
        ctx.font = '400 10px Montserrat, sans-serif';
        ctx.fillStyle = C.muted;
        ctx.fillText('Negotiable: small = less, lots = higher.', scr.sx + 24, scr.sy + 202);
        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 14, scr.sy + 238, scr.sw - 28, 38, 10);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 12.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Review order →', phoneX, scr.sy + 261);
        pointTarget = { x: (scr.sx + 185 - mascotX) / 1.15, y: (scr.sy + 258 - floorY) / 1.15 };
      } else if (t < 33) {
        const lt = (t - 24) / 9;
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 14, scr.sy + 52, scr.sw - 28, 130, 12);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 12.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Delivery: Bunda Hostel', scr.sx + 26, scr.sy + 80);
        ctx.fillText('Day: Saturday trip', scr.sx + 26, scr.sy + 105);
        ctx.fillStyle = C.green;
        ctx.fillText('Email alert & in-app chat', scr.sx + 26, scr.sy + 132);
        ctx.fillStyle = C.muted;
        ctx.font = '400 10px Montserrat, sans-serif';
        ctx.fillText('Negotiate fee & confirm in app', scr.sx + 26, scr.sy + 158);
        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 22, scr.sy + 202, scr.sw - 44, 42, 12);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 12.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lt > 0.55 ? '✓ Sent! Chat in App!' : 'Place Order in App', phoneX, scr.sy + 227);
        pointTarget = { x: (phoneX - 40 - mascotX) / 1.15, y: (scr.sy + 223 - floorY) / 1.15 };
        if (lt > 0.55) mood = 'excited';
      } else if (t < 41) {
        const lt = (t - 33) / 8;
        const step = Math.min(3, Math.floor(lt * 4));
        ['Pending', 'Bought', 'In Transit', 'Delivered'].forEach((n, i) => {
          const sy = scr.sy + 100 + i * 48;
          ctx.fillStyle = i < step ? C.green : i === step ? C.orange : '#D5DAE3';
          ctx.beginPath();
          ctx.arc(scr.sx + 46, sy, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = i < step ? C.white : C.navy;
          ctx.font = '700 12px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(i < step ? '✓' : String(i + 1), scr.sx + 46, sy + 4);
          ctx.textAlign = 'left';
          ctx.fillStyle = i <= step ? C.navy : C.muted;
          ctx.font = i === step ? '700 13.5px Montserrat, sans-serif' : '600 12.5px Montserrat, sans-serif';
          ctx.fillText(n, scr.sx + 74, sy + 5);
        });
        pointTarget = { x: (scr.sx + 66 - mascotX) / 1.15, y: (scr.sy + 100 + step * 48 - floorY) / 1.15 };
        if (step === 3) mood = 'excited';
      } else {
        const lt = (t - 41) / 7;
        drawAppIconTile(ctx, phoneX - 72, scr.sy + 108, 60, '🔔', 'Alerts', lt < 0.35, t);
        drawAppIconTile(ctx, phoneX + 72, scr.sy + 108, 60, '💬', 'Chat', lt >= 0.35 && lt < 0.7, t);
        drawAppIconTile(ctx, phoneX, scr.sy + 210, 60, '👤', 'Loyalty', lt >= 0.7, t);
        mood = 'excited';
      }

      drawMascot(ctx, {
        x: mascotX,
        y: floorY,
        scale: 1.15,
        facing: 1,
        time: t,
        walkSpeed: enter < 0.98 ? 0.9 : 0,
        walkPhase: t * 6.8,
        mood,
        role: 'runner',
        speaking: true,
        speechSeed: 0.9,
        rightHandTarget: t > 41 && (t - 41) > 3.5 ? null : pointTarget,
        waveRight: t > 41 && (t - 41) > 3.5 ? 1 : 0,
        waveLeft: t > 41 && (t - 41) > 3.5 ? 0.6 : 0,
      });
    },
  },
};

const fmtSec = (s) => {
  const n = Math.max(0, Math.floor(s));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

/**
 * Primary Advertising Video block:
 * - Plays the user's uploaded MP4 (videos/bweretsa-ad.mp4) by default
 * - Offers a toggle tab to preview the live articulated remaster with moving limbs & lips
 */
export function adVideoBlock() {
  return `<div class="card" data-ad-switcher>
    <div class="row between" style="margin-bottom:8px">
      <h2 style="margin:0">Bweretsa Express — Advertising Video</h2>
      <div class="chips" style="padding:0">
        <button type="button" class="chip active" data-ad-tab="uploaded">Your Uploaded Video</button>
        <button type="button" class="chip" data-ad-tab="remaster">Animated Remaster (Moving Limbs & Lips)</button>
      </div>
    </div>
    <div data-ad-panel="uploaded">
      <p class="small muted" style="margin:0 0 10px">Official advertising video (ready for your Chichewa voiceover).</p>
      <div class="video-box" style="background:#0B2545">
        <video controls playsinline preload="metadata" poster="icons/bweretsa-logo-full.jpg" src="videos/bweretsa-ad.mp4" style="width:100%;height:100%;object-fit:contain"></video>
      </div>
      <p class="small muted" style="margin:8px 0 0">Contact: <b>0897470024</b> &middot; WhatsApp: <b>0988609202</b> &middot; Service area: <b>Bunda campus</b></p>
    </div>
    <div data-ad-panel="remaster" hidden>
      ${stickmanBlock('intro', { heading: false })}
    </div>
  </div>`;
}

/**
 * Returns HTML markup for an articulated mascot animation player.
 */
export function stickmanBlock(videoId, { heading = true } = {}) {
  const v = VIDEOS[videoId];
  if (!v) return '';
  return `<div class="card stickman-card" data-stickman-id="${videoId}" ${heading ? '' : 'style="border:0;padding:0"'}>
    ${heading ? `<div class="row between" style="margin-bottom:6px"><h2 style="margin:0">${v.title}</h2><span class="pill">Moving Limbs &amp; Lips</span></div>` : ''}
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
    <details class="transcript"><summary>Read the words / script cues</summary><ol class="small" style="padding-left:18px">${v.scenes.map((s) => `<li><b>${s.label}:</b> ${s.caption}</li>`).join('')}</ol></details>
  </div>`;
}

export function bindStickmanPlayers(root) {
  const cleanups = [];

  // Bind uploaded-vs-remaster tab switcher
  root.querySelectorAll('[data-ad-switcher]').forEach((wrap) => {
    const tabs = [...wrap.querySelectorAll('[data-ad-tab]')];
    const panels = [...wrap.querySelectorAll('[data-ad-panel]')];
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.adTab;
        tabs.forEach((x) => x.classList.toggle('active', x === tab));
        panels.forEach((p) => {
          const show = p.dataset.adPanel === target;
          p.hidden = !show;
          if (!show) {
            const vid = p.querySelector('video');
            if (vid) vid.pause();
          }
        });
      });
    });
  });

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

    function stopSpeech() {
      try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    function speakScene(idx) {
      if (!voiceOn || !('speechSynthesis' in window)) return;
      const sc = v.scenes[idx];
      if (!sc) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(sc.voice);
        u.rate = 0.96;
        u.lang = 'en-GB';
        window.speechSynthesis.speak(u);
      } catch { /* ignore */ }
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
      t += dt;
      if (t >= v.duration) {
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
    cleanups.push(() => { cancelAnimationFrame(raf); stopSpeech(); });
  });

  return () => cleanups.forEach((fn) => fn());
}
