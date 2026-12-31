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

  ctx.fillStyle = 'rgba(11,37,69,0.94)';
  ctx.beginPath();
  ctx.roundRect(18, h - 52, w - 36, 42, 12);
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.font = '600 13.5px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h - 31, w - 64);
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

function drawRealBottomTabs(ctx, scr, activeTab = 'home') {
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
    ['search', '🔍', 'Search'],
    ['orders', '📦', 'Orders'],
    ['profile', '👤', 'Profile'],
  ];
  const tw = scr.sw / 4;
  tabs.forEach(([k, ic, lbl], i) => {
    const tx = scr.sx + tw * i + tw / 2;
    const isAct = activeTab === k;
    ctx.fillStyle = isAct ? C.orange : C.muted;
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ic, tx, by + 11);
    ctx.font = isAct ? '700 8.5px Montserrat, sans-serif' : '600 8px Montserrat, sans-serif';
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
    subtitle: 'Step-by-step walkthrough using the real app screens — from browsing to custom orders, chat, and email updates.',
    duration: 63,
    scenes: [
      {
        start: 0, end: 9, label: 'Step 1: Open & Find',
        caption: 'Open the app, then tap "Shop" or "Search" at the bottom to find items you need.',
        voice: 'Step one. Open Bweretsa Express, then tap Shop or Search at the bottom of the screen to find what you need.',
      },
      {
        start: 9, end: 18, label: 'Step 2: Add Items',
        caption: 'Tap "Add to order" on each item. Watch the orange count go up on the Cart icon.',
        voice: 'Step two. Tap Add to order on every item you want. Watch the Cart badge count up at the top.',
      },
      {
        start: 18, end: 27, label: 'Step 3: Custom Order',
        caption: 'Need something not listed? Open Cart, tap "Request an item", type it & tap "Add to my order".',
        voice: 'Step three, custom order. If an item is not on display, open Cart, tap Request an item that is not in the catalogue, type the name and quantity, and tap Add to my order.',
      },
      {
        start: 27, end: 36, label: 'Step 4: Review Cart',
        caption: 'In Cart, change quantity with - or +, add a note if needed, then tap "Review order".',
        voice: 'Step four. Inside Cart, adjust quantities using minus or plus, add a note if needed, and tap Review order.',
      },
      {
        start: 36, end: 45, label: 'Step 5: Place Order',
        caption: 'Enter your delivery place & date, pick how you will pay, and tap "Place order in the app".',
        voice: 'Step five. Enter your delivery place and preferred date, choose cash or mobile money, and tap Place order in the app.',
      },
      {
        start: 45, end: 54, label: 'Step 6: Chat with Us',
        caption: 'Open your order chat, type a message, and tap "Send" — we confirm details & pricing here.',
        voice: 'Step six. Open your order chat, type your message, and tap Send. We confirm everything and discuss pricing directly in chat.',
      },
      {
        start: 54, end: 63, label: 'Step 7: Track & Email',
        caption: 'Check "Orders" for live steps — you also get email alerts even when the app is closed!',
        voice: 'Step seven. Open Orders to follow Pending, Bought, In Transit, and Delivered. You also receive email updates even when the app is closed.',
      },
    ],
    draw(ctx, w, h, t) {
      const floorY = h * 0.83;
      drawBackground(ctx, w, h, 'studio', 0);

      // Large, clear real-app phone mockup on the right side
      const phoneX = 560;
      const phoneY = 206;
      const scr = drawPhoneFrame(ctx, phoneX, phoneY, 318, 306);

      // Left-side step title card (floating clean above mascot)
      const sceneIdx = Math.min(6, Math.floor(t / 9));
      const sceneColors = [C.navy, C.orange, '#0F766E', C.navy, C.orange, '#1D4ED8', C.green];
      ctx.save();
      ctx.fillStyle = '#F4F7FB';
      ctx.strokeStyle = sceneColors[sceneIdx];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(28, 56, 336, 92, 14);
      ctx.fill();
      ctx.stroke();

      const titles = [
        ['1. Find your items', 'Tap Shop or Search below'],
        ['2. Add to your order', 'Tap the orange button'],
        ['3. Custom order', 'Item not on display? Request it'],
        ['4. Check your Cart', 'Adjust - / + then Review order'],
        ['5. Place your order', 'Fill details & tap Place order'],
        ['6. Message us in chat', 'We confirm everything in chat'],
        ['7. Track & Email updates', 'Alerts arrive even if app is closed'],
      ];
      ctx.fillStyle = C.navy;
      ctx.font = '700 18px Montserrat, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(titles[sceneIdx][0], 46, 86);
      ctx.fillStyle = C.muted;
      ctx.font = '600 13px Montserrat, sans-serif';
      ctx.fillText(titles[sceneIdx][1], 46, 114);
      // Step progress dots
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i < sceneIdx ? C.green : i === sceneIdx ? C.orange : '#CBD5E1';
        ctx.beginPath();
        ctx.arc(52 + i * 20, 136, i === sceneIdx ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Mascot walks in and guides cleanly beside the real phone screen
      const enter = clamp(t / 1.8);
      const mascotX = lerp(95, 215, easeOut(enter));
      let pointTarget = null;
      let mood = 'happy';

      if (t < 9) {
        // STEP 1: Real Home/Search entry screen showing Shop categories & Search bar
        const lt = t / 9;
        drawRealAppHeader(ctx, scr, 0);
        ctx.fillStyle = C.navy;
        ctx.font = '700 13px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Shop', scr.sx + 12, scr.sy + 50);

        // Search input
        ctx.fillStyle = C.white;
        ctx.strokeStyle = lt > 0.35 ? C.orange : '#CBD5E1';
        ctx.lineWidth = lt > 0.35 ? 2 : 1.5;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 62, scr.sw - 80, 26, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.font = '600 9.5px Montserrat, sans-serif';
        ctx.fillText(lt > 0.5 ? 'Tomatoes|' : 'Search for a product', scr.sx + 20, scr.sy + 75);
        ctx.fillStyle = C.navy;
        ctx.beginPath();
        ctx.roundRect(scr.sx + scr.sw - 62, scr.sy + 62, 50, 26, 7);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.textAlign = 'center';
        ctx.fillText('Search', scr.sx + scr.sw - 37, scr.sy + 75);

        // Real 2x2 category mini-cards
        const cats = [
          ['products/cat-agri.jpg', 'Agricultural'],
          ['products/cat-food.jpg', 'Food items'],
          ['products/cat-house.jpg', 'House products'],
          ['products/cat-audio.jpg', 'Electronics'],
        ];
        cats.forEach(([src, name], i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = scr.sx + 12 + col * 140;
          const cy = scr.sy + 98 + row * 64;
          ctx.fillStyle = C.white;
          ctx.strokeStyle = '#DCE4EE';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(cx, cy, 132, 56, 8);
          ctx.fill();
          ctx.stroke();
          drawMockImg(ctx, src, cx + 6, cy + 6, 44, 44, '#E2E8F0', name[0]);
          ctx.fillStyle = C.navy;
          ctx.font = '700 9.5px Montserrat, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(name, cx + 56, cy + 29);
        });

        drawRealBottomTabs(ctx, scr, 'search');
        const tapX = lt < 0.45 ? scr.sx + scr.sw * 0.375 : scr.sx + scr.sw - 37;
        const tapY = lt < 0.45 ? scr.sy + scr.sh - 17 : scr.sy + 75;
        drawTapRing(ctx, tapX, tapY, t);
        pointTarget = { x: (tapX - mascotX) / 1.05, y: (tapY - floorY) / 1.05 };

      } else if (t < 18) {
        // STEP 2: Real product cards with owner's actual photos & Add to order button
        const lt = (t - 9) / 9;
        const count = lt < 0.28 ? 0 : lt < 0.58 ? 1 : lt < 0.85 ? 2 : 3;
        drawRealAppHeader(ctx, scr, count);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Tap "Add to order" on items', scr.sx + 12, scr.sy + 48);

        const prods = [
          ['products/tomatoes-real.jpg', 'Fresh tomatoes', 'kg · Mitundu', count >= 1],
          ['products/cooking-oil.jpg', 'Cooking oil (2L)', 'bottle · Town', count >= 2],
          ['products/irish-potatoes-real.jpg', 'Irish potatoes', 'kg · Mitundu', count >= 3],
        ];
        prods.forEach(([src, name, meta, added], i) => {
          const iy = scr.sy + 60 + i * 56;
          ctx.fillStyle = C.white;
          ctx.strokeStyle = added ? C.green : '#DCE4EE';
          ctx.lineWidth = added ? 2 : 1;
          ctx.beginPath();
          ctx.roundRect(scr.sx + 12, iy, scr.sw - 24, 49, 9);
          ctx.fill();
          ctx.stroke();
          drawMockImg(ctx, src, scr.sx + 18, iy + 6, 37, 37, '#FEF3C7', name[0]);
          ctx.fillStyle = C.navy;
          ctx.font = '700 10.5px Montserrat, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(name, scr.sx + 62, iy + 18);
          ctx.fillStyle = C.muted;
          ctx.font = '600 8.5px Montserrat, sans-serif';
          ctx.fillText(meta, scr.sx + 62, iy + 33);

          const bx = scr.sx + scr.sw - 96;
          const by = iy + 13;
          ctx.fillStyle = added ? C.green : C.orange;
          ctx.beginPath();
          ctx.roundRect(bx, by, 76, 23, 6);
          ctx.fill();
          ctx.fillStyle = added ? C.white : C.navy;
          ctx.font = '700 8.5px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(added ? 'Added ✓' : 'Add to order', bx + 38, by + 11.5);
        });
        drawRealBottomTabs(ctx, scr, 'home');
        const activeIdx = Math.min(2, Math.floor(lt * 3));
        const tx = scr.sx + scr.sw - 58;
        const ty = scr.sy + 85 + activeIdx * 56;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };
        if (count === 3) mood = 'excited';

      } else if (t < 27) {
        // STEP 3: Custom order — Request an item that is NOT on display!
        const lt = (t - 18) / 9;
        drawRealAppHeader(ctx, scr, lt > 0.72 ? 4 : 3);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('My order · Custom request', scr.sx + 12, scr.sy + 48);

        // Expandable custom item card (mirrors real app Cart screen)
        ctx.fillStyle = C.white;
        ctx.strokeStyle = C.orange;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 24, 134, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.fillText('▾ Request an item not in the catalogue', scr.sx + 20, scr.sy + 74);

        const typedName = 'Green maize'.slice(0, Math.floor(clamp((lt - 0.1) / 0.35) * 11));
        const fields = [
          ['Item name', typedName || 'Type any item...', scr.sx + 20, scr.sy + 88, 178],
          ['Qty', lt > 0.45 ? '2 kg' : '1', scr.sx + 206, scr.sy + 88, 66],
        ];
        fields.forEach(([lbl, val, fx, fy, fw]) => {
          ctx.fillStyle = C.muted;
          ctx.font = '600 8px Montserrat, sans-serif';
          ctx.fillText(lbl, fx, fy + 4);
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(fx, fy + 10, fw, 23, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.navy;
          ctx.font = '600 9.5px Montserrat, sans-serif';
          ctx.fillText(val, fx + 7, fy + 22);
        });

        // Where to buy
        ctx.fillStyle = C.muted;
        ctx.font = '600 8px Montserrat, sans-serif';
        ctx.fillText('Where to buy', scr.sx + 20, scr.sy + 128);
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 20, scr.sy + 134, scr.sw - 40, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '600 9px Montserrat, sans-serif';
        ctx.fillText(lt > 0.55 ? 'Mitundu Market' : 'Not sure', scr.sx + 27, scr.sy + 145);

        // Add custom item button
        ctx.fillStyle = lt > 0.72 ? C.green : C.navy;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 20, scr.sy + 162, scr.sw - 40, 23, 6);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(lt > 0.72 ? '✓ Added to your order!' : 'Add to my order', phoneX, scr.sy + 173.5);

        if (lt > 0.72) {
          ctx.fillStyle = '#ECFDF5';
          ctx.strokeStyle = C.green;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(scr.sx + 12, scr.sy + 199, scr.sw - 24, 28, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.navy;
          ctx.textAlign = 'left';
          ctx.font = '700 9.5px Montserrat, sans-serif';
          ctx.fillText('Green maize · 2 kg (Custom request)', scr.sx + 22, scr.sy + 213);
          mood = 'excited';
        }
        drawRealBottomTabs(ctx, scr, 'home');
        const tx = phoneX;
        const ty = scr.sy + 173;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };

      } else if (t < 36) {
        // STEP 4: Review Cart — adjust quantities (- / +), add note, tap Review order
        const lt = (t - 27) / 9;
        const qty = lt < 0.35 ? 1 : lt < 0.6 ? 2 : 3;
        drawRealAppHeader(ctx, scr, 4);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('My order (Cart)', scr.sx + 12, scr.sy + 48);

        // Cart row with - / + and note
        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#DCE4EE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 60, scr.sw - 24, 72, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 10.5px Montserrat, sans-serif';
        ctx.fillText('Fresh tomatoes', scr.sx + 22, scr.sy + 76);
        ctx.fillStyle = C.muted;
        ctx.font = '600 8.5px Montserrat, sans-serif';
        ctx.fillText('kg · Mitundu Market', scr.sx + 22, scr.sy + 90);
        // Note input
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 22, scr.sy + 100, 165, 22, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '600 8.5px Montserrat, sans-serif';
        ctx.fillText('Note: Firm ripe ones', scr.sx + 28, scr.sy + 111);

        // Qty buttons
        const qx = scr.sx + scr.sw - 96;
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.roundRect(qx, scr.sy + 72, 22, 22, 5);
        ctx.roundRect(qx + 52, scr.sy + 72, 22, 22, 5);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('-', qx + 11, scr.sy + 83.5);
        ctx.fillText(String(qty), qx + 37, scr.sy + 83.5);
        ctx.fillText('+', qx + 63, scr.sy + 83.5);

        // Second item preview
        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#DCE4EE';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 139, scr.sw - 24, 34, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Green maize (Custom request) · 2 kg', scr.sx + 22, scr.sy + 156);

        // Buttons: Add more items + Review order
        ctx.fillStyle = C.white;
        ctx.strokeStyle = C.navy;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 184, 126, 30, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Add more items', scr.sx + 75, scr.sy + 199);

        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 148, scr.sy + 184, 138, 30, 8);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.fillText('Review order →', scr.sx + 217, scr.sy + 199);

        drawRealBottomTabs(ctx, scr, 'home');
        const tx = lt < 0.6 ? qx + 63 : scr.sx + 217;
        const ty = lt < 0.6 ? scr.sy + 83 : scr.sy + 199;
        drawTapRing(ctx, tx, ty, t);
        pointTarget = { x: (tx - mascotX) / 1.05, y: (ty - floorY) / 1.05 };

      } else if (t < 45) {
        // STEP 5: Review & Place Order (NO costs/fees shown!)
        const lt = (t - 36) / 9;
        drawRealAppHeader(ctx, scr, 4);
        ctx.fillStyle = C.navy;
        ctx.font = '700 12px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Review your order', scr.sx + 12, scr.sy + 48);

        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#DCE4EE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 24, 118, 9);
        ctx.fill();
        ctx.stroke();

        const lines = [
          ['Delivery place', 'Bunda Hostel Block C'],
          ['Preferred date', 'Saturday'],
          ['How you pay', 'Cash / Airtel Money / Mpamba'],
          ['Prices & fees', 'Discussed in chat (no online pay)'],
        ];
        lines.forEach(([k, v], i) => {
          const ly = scr.sy + 76 + i * 26;
          ctx.fillStyle = C.muted;
          ctx.font = '600 8.5px Montserrat, sans-serif';
          ctx.fillText(k, scr.sx + 22, ly);
          ctx.fillStyle = i === 3 ? C.green : C.navy;
          ctx.font = '700 9.5px Montserrat, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(v, scr.sx + scr.sw - 22, ly);
          ctx.textAlign = 'left';
        });

        // Big orange Place Order button
        const sent = lt > 0.58;
        ctx.fillStyle = sent ? C.green : C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 186, scr.sw - 24, 34, 9);
        ctx.fill();
        ctx.fillStyle = sent ? C.white : C.navy;
        ctx.font = '700 11px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(sent ? '✓ Order sent in the app!' : 'Place order in the app', phoneX, scr.sy + 203);

        drawRealBottomTabs(ctx, scr, 'orders');
        drawTapRing(ctx, phoneX, scr.sy + 203, t);
        pointTarget = { x: (phoneX - mascotX) / 1.05, y: (scr.sy + 203 - floorY) / 1.05 };
        if (sent) mood = 'excited';

      } else if (t < 54) {
        // STEP 6: Send a message in Order Chat (no fees/MWK)
        const lt = (t - 45) / 9;
        drawRealAppHeader(ctx, scr, 0);
        ctx.fillStyle = C.navy;
        ctx.font = '700 11.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Chat about this order', scr.sx + 12, scr.sy + 48);

        // Chat box
        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 58, scr.sw - 24, 126, 9);
        ctx.fill();

        // Customer bubble
        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + 92, scr.sy + 68, 186, 36, 10);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '600 9.2px Montserrat, sans-serif';
        ctx.fillText('Hi! Please confirm my order', scr.sx + 102, scr.sy + 82);
        ctx.fillText('and the green maize request.', scr.sx + 102, scr.sy + 95);

        // Business reply bubble
        if (lt > 0.35) {
          ctx.fillStyle = C.white;
          ctx.strokeStyle = '#DCE4EE';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(scr.sx + 20, scr.sy + 114, 198, 42, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = C.navy;
          ctx.font = '700 8.5px Montserrat, sans-serif';
          ctx.fillText('Bweretsa Express', scr.sx + 30, scr.sy + 126);
          ctx.font = '600 9px Montserrat, sans-serif';
          ctx.fillText('Received! Everything is available.', scr.sx + 30, scr.sy + 139);
          ctx.fillText('Delivery confirmed for Saturday!', scr.sx + 30, scr.sy + 150);
          mood = 'excited';
        }

        // Chat input bar + Send button
        ctx.fillStyle = C.white;
        ctx.strokeStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, scr.sy + 191, scr.sw - 78, 28, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.font = '600 9px Montserrat, sans-serif';
        ctx.fillText('📷  Type a message...', scr.sx + 20, scr.sy + 205);

        ctx.fillStyle = C.orange;
        ctx.beginPath();
        ctx.roundRect(scr.sx + scr.sw - 60, scr.sy + 191, 48, 28, 7);
        ctx.fill();
        ctx.fillStyle = C.navy;
        ctx.font = '700 9.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Send', scr.sx + scr.sw - 36, scr.sy + 205);

        drawRealBottomTabs(ctx, scr, 'orders');
        drawTapRing(ctx, scr.sx + scr.sw - 36, scr.sy + 205, t);
        pointTarget = { x: (scr.sx + scr.sw - 36 - mascotX) / 1.05, y: (scr.sy + 205 - floorY) / 1.05 };

      } else {
        // STEP 7: Track Order + Email notification pop-down (works even when app is closed!)
        const lt = (t - 54) / 9;
        const step = Math.min(3, Math.floor(lt * 4));
        drawRealAppHeader(ctx, scr, 0, true);
        ctx.fillStyle = C.navy;
        ctx.font = '700 11.5px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('My orders · Live status', scr.sx + 12, scr.sy + 48);

        // Progress steps
        ['Pending', 'Bought', 'In Transit', 'Delivered'].forEach((n, i) => {
          const sx = scr.sx + 44 + i * 70;
          const sy = scr.sy + 82;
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
          ctx.arc(sx, sy, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = i < step ? C.white : C.navy;
          ctx.font = '700 9.5px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(i < step ? '✓' : String(i + 1), sx, sy + 1);
          ctx.fillStyle = i <= step ? C.navy : C.muted;
          ctx.font = i === step ? '700 8.5px Montserrat, sans-serif' : '600 8px Montserrat, sans-serif';
          ctx.fillText(n, sx, sy + 22);
        });

        // Incoming Email Notification card!
        const mailMsgs = [
          'Order received! We will chat soon.',
          'Items bought at Mitundu Market!',
          'In Transit: your order is on the way!',
          'Delivered! Thank you for ordering.',
        ];
        const cardSlide = easeOut(clamp((lt - 0.1) / 0.25));
        const ey = lerp(scr.sy + 138, scr.sy + 126, cardSlide);
        ctx.fillStyle = '#0B2545';
        ctx.beginPath();
        ctx.roundRect(scr.sx + 12, ey, scr.sw - 24, 68, 10);
        ctx.fill();
        ctx.fillStyle = C.orange;
        ctx.font = '700 9px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('✉ EMAIL UPDATE (even when app is closed)', scr.sx + 22, ey + 18);
        ctx.fillStyle = C.white;
        ctx.font = '700 10.5px Montserrat, sans-serif';
        ctx.fillText('Bweretsa Express', scr.sx + 22, ey + 36);
        ctx.font = '600 9.5px Montserrat, sans-serif';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(mailMsgs[step], scr.sx + 22, ey + 53);

        ctx.fillStyle = C.muted;
        ctx.font = '600 8.5px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Check your Inbox or Spam for order emails', phoneX, scr.sy + 212);

        drawRealBottomTabs(ctx, scr, 'orders');
        if (step >= 2) mood = 'excited';
      }

      drawMascot(ctx, {
        x: mascotX,
        y: floorY,
        scale: 1.05,
        facing: 1,
        time: t,
        walkSpeed: enter < 0.98 ? 0.9 : 0,
        walkPhase: t * 6.8,
        mood,
        role: 'runner',
        speaking: true,
        speechSeed: 0.9,
        rightHandTarget: t > 58 ? null : pointTarget,
        waveRight: t > 58 ? 1 : 0,
        waveLeft: t > 58 ? 0.6 : 0,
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
    ['icons/bweretsa-icon.jpg', 'products/cat-agri.jpg', 'products/cat-food.jpg', 'products/cat-house.jpg', 'products/cat-audio.jpg', 'products/tomatoes-real.jpg', 'products/cooking-oil.jpg', 'products/irish-potatoes-real.jpg'].forEach((src) => {
      const img = new Image();
      img.onload = () => { if (!playing) renderFrame(); };
      img.src = src;
    });
    cleanups.push(() => { cancelAnimationFrame(raf); stopSpeech(); });
  });

  return () => cleanups.forEach((fn) => fn());
}
