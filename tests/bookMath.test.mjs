import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEAF_COUNT,
  OPEN_ANGLE,
  TOTAL_STATES,
  clampPageState,
  computePopupFold,
  getLeafTargetAngle,
  getSpreadOpenness,
} from '../src/scene/bookMath.js';
import { DEFAULT_CONFIG, resolveBookConfig } from '../src/config.js';
import { createCurvedLeafGeometry, sampleLeafSurfaceY } from '../src/scene/paperGeometry.js';
import { BEST_PART_SCORE } from '../src/audio/soundEngine.js';

test('book configuration defines all 9 states (cover + 7 spreads + confession)', () => {
  assert.equal(DEFAULT_CONFIG.spreads.length, TOTAL_STATES);
  assert.equal(TOTAL_STATES, 9);
  assert.equal(LEAF_COUNT, 8);
  assert.equal(DEFAULT_CONFIG.callName, 'WIQIE!!');
});

test('resolveBookConfig personalizes cover title, callout name, and confession safely via query params', () => {
  const defaultCfg = resolveBookConfig('');
  assert.equal(defaultCfg.callName, 'WIQIE!!');

  const cfg = resolveBookConfig('?to=Nana&from=Budi&q=Be+mine?');
  assert.equal(cfg.recipientName, 'Nana');
  assert.equal(cfg.callName, 'NANA!!');
  assert.equal(cfg.senderName, 'Budi');
  assert.equal(cfg.coverTitle, 'For Nana');
  assert.equal(cfg.confessionEnglish, 'Be mine?');

  const longCfg = resolveBookConfig('?to=' + 'A'.repeat(60));
  assert.equal(longCfg.recipientName.length, 28);
});

test('clampPageState bounds indices strictly to [0, TOTAL_STATES - 1]', () => {
  assert.equal(clampPageState(-5), 0);
  assert.equal(clampPageState(0), 0);
  assert.equal(clampPageState(3.4), 3);
  assert.equal(clampPageState(99), TOTAL_STATES - 1);
});

test('closed cover keeps all leaves flat and all pop-ups folded invisible', () => {
  for (let i = 0; i < LEAF_COUNT; i++) {
    assert.equal(getLeafTargetAngle(i, 0), 0);
  }
  const openness = getSpreadOpenness(0, 0);
  assert.equal(openness, 0);
  const fold = computePopupFold(openness);
  assert.equal(fold.visible, false);
  assert.equal(fold.pitch, Math.PI / 2);
});

test('opening spread s lifts leaves 0..s-1 cleanly without overlapping angles', () => {
  for (let state = 1; state < TOTAL_STATES; state++) {
    for (let i = 0; i < state; i++) {
      const a = getLeafTargetAngle(i, state);
      assert.ok(a >= OPEN_ANGLE - 1e-6, `leaf ${i} should be open at state ${state}`);
      if (i > 0) {
        const prev = getLeafTargetAngle(i - 1, state);
        assert.ok(prev > a, `earlier leaf ${i - 1} must lean slightly further back than leaf ${i}`);
      }
    }
    for (let i = state; i < LEAF_COUNT; i++) {
      assert.equal(getLeafTargetAngle(i, state), 0);
    }

    const upper = getLeafTargetAngle(state - 1, state);
    const lower = state < LEAF_COUNT ? getLeafTargetAngle(state, state) : 0;
    const activeOpen = getSpreadOpenness(upper, lower);
    assert.ok(activeOpen > 0.98, `active spread at state ${state} should be fully open`);

    const fold = computePopupFold(activeOpen);
    assert.equal(fold.visible, true);
    assert.ok(Math.abs(fold.pitch - -0.06) < 0.05);
  }
});

test('curved cardstock leaf anchors at spine, preserves 6 face groups, and stays within stack clearance', () => {
  for (let leaf = 0; leaf < LEAF_COUNT; leaf++) {
    const opts = { camber: 0.022, edgeCurl: 0.008, leafSeed: leaf + 1 };
    assert.equal(sampleLeafSurfaceY(0, 0, opts), 0);
    assert.equal(sampleLeafSurfaceY(-1, 0, opts), 0);
    assert.equal(sampleLeafSurfaceY(1, 0, opts), 0);

    for (const u of [-1, -0.5, 0, 0.5, 1]) {
      for (const v of [0.1, 0.5, 0.9, 1.0]) {
        const y = sampleLeafSurfaceY(u, v, opts);
        assert.ok(Math.abs(y) < 0.03, `leaf camber at (${u},${v}) must stay within STEP_Y clearance`);
      }
    }
  }

  const geo = createCurvedLeafGeometry({ width: 2.4, thickness: 0.024, depth: 2.4, leafSeed: 2 });
  assert.equal(geo.groups.length, 6);
  assert.ok(geo.attributes.color, 'curved leaf must include vertex color AO attribute');
  assert.ok(geo.attributes.normal, 'curved leaf must compute smooth vertex normals');
  geo.dispose();
});

test('Best Part movie chorus score uses D-major progression and valid loop timing', () => {
  assert.equal(BEST_PART_SCORE.bpm, 75);
  assert.equal(BEST_PART_SCORE.totalBeats, 32);
  const firstCycle = BEST_PART_SCORE.chords.filter((c) => c.beat % 4 === 0).slice(0, 4).map((c) => c.name);
  assert.deepEqual(firstCycle, ['Gmaj7', 'Bbmaj7', 'Dmaj7', 'Am7']);

  for (const ch of BEST_PART_SCORE.chords) {
    assert.ok(ch.beat >= 0 && ch.beat < BEST_PART_SCORE.totalBeats);
    assert.ok(ch.notes.length >= 3);
  }
  for (const n of BEST_PART_SCORE.melody) {
    assert.ok(n.beat >= 0 && n.beat < BEST_PART_SCORE.totalBeats);
    assert.ok(n.midi >= 48 && n.midi <= 84);
  }

  const defaultCfg = resolveBookConfig('');
  assert.equal(defaultCfg.youtubeId, '75-Com9Bo_s');
  assert.equal(defaultCfg.songStart, 71);
  assert.equal(defaultCfg.songEnd, 91);

  const safeCfg = resolveBookConfig('?song=./audio/best-part.mp3&songStart=78&songEnd=110&yt=dQw4w9WgXcQ');
  assert.equal(safeCfg.songUrl, './audio/best-part.mp3');
  assert.equal(safeCfg.songStart, 78);
  assert.equal(safeCfg.songEnd, 110);
  assert.equal(safeCfg.youtubeId, 'dQw4w9WgXcQ');

  const unsafeCfg = resolveBookConfig('?song=javascript:alert(1)&songStart=-5&yt=<script>');
  assert.equal(unsafeCfg.songUrl, '');
  assert.equal(unsafeCfg.songStart, 71);
  assert.equal(unsafeCfg.youtubeId, '75-Com9Bo_s');
});
